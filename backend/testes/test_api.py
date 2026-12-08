import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Garante uma chave dummy antes de importar o agent.py caso não haja .env no CI
os.environ.setdefault("GROQ_API_KEY", "gsk_test_dummy_key")

from backend.api import app
from backend.database import Base, get_db
from backend.agent import TriageDecision
import backend.api as api_module

SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///./test_soc.db"
engine_test = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL, connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(autouse=True)
def setup_and_teardown_db():
    Base.metadata.create_all(bind=engine_test)
    yield
    Base.metadata.drop_all(bind=engine_test)


def test_create_and_list_playbooks():
    payload = {
        "title": "Contenção de Brute Force",
        "category": "Autenticação",
        "steps": "1. Bloquear IP no WAF. 2. Revogar sessões ativas.",
    }
    res_post = client.post("/playbooks", json=payload)
    assert res_post.status_code == 201
    data = res_post.json()
    assert data["id"] == 1
    assert data["title"] == payload["title"]

    res_get = client.get("/playbooks")
    assert res_get.status_code == 200
    assert len(res_get.json()) == 1


def test_create_incident_201_and_validation_422():
    # Payload válido -> 201 Created
    valid_payload = {
        "title": "Tentativa de SQL Injection",
        "description": "Payload ' OR 1=1-- detectado no endpoint /login",
        "severity": "Alta",
    }
    res = client.post("/incidents", json=valid_payload)
    assert res.status_code == 201
    created = res.json()
    assert created["status"] == "Aberta"
    assert created["playbook_id"] is None

    # Payload inválido (título curto demais < 3 chars) -> 422 Unprocessable Entity
    invalid_payload = {
        "title": "ab",
        "description": "Descrição válida",
        "severity": "Alta",
    }
    res_invalid = client.post("/incidents", json=invalid_payload)
    assert res_invalid.status_code == 422


def test_get_incident_not_found_404():
    res = client.get("/incidents/9999")
    assert res.status_code == 404
    assert res.json()["detail"] == "Incidente não encontrado"


def test_patch_and_delete_incident():
    # Cria o incidente
    res_create = client.post(
        "/incidents",
        json={
            "title": "Phishing Financeiro",
            "description": "E-mail suspeito com anexo .zip",
            "severity": "Média",
        },
    )
    incident_id = res_create.json()["id"]

    # Atualiza status via PATCH
    res_patch = client.patch(
        f"/incidents/{incident_id}",
        json={"status": "Resolvido", "severity": "Baixa"},
    )
    assert res_patch.status_code == 200
    assert res_patch.json()["status"] == "Resolvido"
    assert res_patch.json()["severity"] == "Baixa"

    # Deleta via DELETE -> 204 No Content
    res_delete = client.delete(f"/incidents/{incident_id}")
    assert res_delete.status_code == 204

    # Confirma que sumiu -> 404
    res_check = client.get(f"/incidents/{incident_id}")
    assert res_check.status_code == 404


def test_analyze_incident_with_mocked_agent(monkeypatch):
    # 1. Cadastra um playbook no banco de teste
    pb_res = client.post(
        "/playbooks",
        json={
            "title": "Bloqueio de Brute Force",
            "category": "Acesso",
            "steps": "Bloquear IP na borda e exigir MFA.",
        },
    )
    pb_id = pb_res.json()["id"]

    # 2. Cadastra um incidente
    inc_res = client.post(
        "/incidents",
        json={
            "title": "Múltiplas falhas de SSH",
            "description": "500 tentativas de login root do IP 185.220.101.4",
            "severity": "Média",
        },
    )
    inc_id = inc_res.json()["id"]

    # 3. Simula a resposta estruturada da Groq (sem chamada externa)
    def fake_triage_agent(incident_title, incident_description, current_severity, playbooks):
        return TriageDecision(
            playbook_id=pb_id,
            severity="Crítica",
            ai_recommendation="1. Bloquear o IP 185.220.101.4 na borda.\n2. Exigir MFA.",
        )

    monkeypatch.setattr(api_module, "run_triage_agent", fake_triage_agent)

    # 4. Chama a rota /analyze e valida a chave estrangeira e o novo status
    analyze_res = client.post(f"/incidents/{inc_id}/analyze")
    assert analyze_res.status_code == 200
    body = analyze_res.json()
    assert body["playbook_id"] == pb_id
    assert body["severity"] == "Crítica"
    assert body["status"] == "Em Contenção"
    assert "185.220.101.4" in body["ai_recommendation"]