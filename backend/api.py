from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from backend.database import get_db, Playbook, Incident, SessionLocal
from backend.schemas import PlaybookCreate, PlaybookResponse, IncidentCreate, IncidentUpdate, IncidentResponse, StudyRequest, StudyResponse
from backend.agent import run_triage_agent, run_study_agent
from backend.default_playbooks import seed_default_playbooks
from backend.security import extract_iocs, detect_prompt_injection
import json
from backend.threat_intel import enrich_iocs
from backend.retriever import retrieve_top_playbooks, build_or_load_playbook_index

@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    try:
        seed_default_playbooks(db)
        build_or_load_playbook_index(db)
    finally:
        db.close()
    yield

app = FastAPI(title="SOC Incident triage API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/playbooks", response_model=list[PlaybookResponse])
def get_playbooks(db: Session = Depends(get_db)):
    playbooks = db.query(Playbook).all()
    return playbooks

@app.post("/playbooks", response_model=PlaybookResponse, status_code=status.HTTP_201_CREATED)
def create_playbook(playbook: PlaybookCreate, db: Session = Depends(get_db)):
    existente = db.query(Playbook).filter(Playbook.title == playbook.title).first()
    if existente:
        raise HTTPException(status_code=409, detail="Playbook com este título já existe")
    novo = Playbook(**playbook.model_dump())
    db.add(novo)
    db.commit()
    db.refresh(novo)
    build_or_load_playbook_index(db, force_rebuild=True)  # Rebuild the FAISS index after adding a new playbook
    return novo

@app.get("/incidents", response_model=list[IncidentResponse])
def get_incidents(db: Session = Depends(get_db)):
    incidents = db.query(Incident).all()
    return incidents


@app.get("/incidents/{incident_id}", response_model=IncidentResponse)
def get_incident(incident_id: int, db: Session = Depends(get_db)):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")
    return incident


@app.post("/incidents", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
def create_incident(incident: IncidentCreate, db: Session = Depends(get_db)):
    novo = Incident(**incident.model_dump())
    db.add(novo)
    db.commit()
    db.refresh(novo)
    return novo

@app.patch("/incidents/{incident_id}", response_model=IncidentResponse)
def update_incident(incident_id: int, incident_update: IncidentUpdate, db: Session = Depends(get_db)):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")
    
    dados = incident_update.model_dump(exclude_unset=True)
    for key, value in dados.items():
        setattr(incident, key, value)
    
    db.commit()
    db.refresh(incident)
    return incident

@app.delete("/incidents/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(incident_id: int, db: Session = Depends(get_db)):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")
    
    db.delete(incident)
    db.commit()
    return None


@app.post("/incidents/{incident_id}/analyze", response_model=IncidentResponse)
def analyze_incident(incident_id: int, db: Session = Depends(get_db)):
    # 1. Busca o incidente primeiro no banco
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")

    # 2. Defesa contra Prompt Injection antes de qualquer processamento
    if detect_prompt_injection(incident.description):
        incident.status = "Bloqueado (tentativa de manipulação)"
        incident.severity = "Crítica"
        incident.ai_recommendation = (
            "O log do incidente contém padrões suspeitos de injeção de prompt. "
            "A análise automática foi bloqueada para evitar manipulação do agente."
        )
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="O log do incidente contém padrões suspeitos de injeção de prompt. A análise automática foi bloqueada para evitar manipulação do agente.",
        )

    # 3. Extrai os IOCs e consulta reputação real no AbuseIPDB
    iocs = extract_iocs(incident.description)
    threat_intel = enrich_iocs(iocs)

    # Salva IOCs + reputação do AbuseIPDB no banco para o frontend exibir depois
    enriched_payload = {**iocs, "threat_intel": threat_intel["ip_reputation"], "hash_intel": threat_intel["hash_reputation"]}
    incident.iocs = json.dumps(enriched_payload, ensure_ascii=False)

    # 4. Recupera via RAG (FAISS) apenas os 5 playbooks MITRE ATT&CK mais relevantes
    playbooks = retrieve_top_playbooks(
        db=db,
        incident_title=incident.title,
        incident_description=incident.description,
        k=5,
    )
    if not playbooks:
        raise HTTPException(status_code=400, detail="Cadastre ao menos um playbook antes de analisar")
    
    decisao = run_triage_agent(
        incident_title=incident.title,
        incident_description=incident.description,
        current_severity=incident.severity,
        playbooks=playbooks,
        iocs=iocs,
        threat_intel=threat_intel,
    )

    ids_validos = {p["id"] for p in playbooks}
    incident.playbook_id = decisao.playbook_id if decisao.playbook_id in ids_validos else None
    if incident.playbook_id is None or decisao.ai_recommendation.strip() == "":
        raise HTTPException(
            status_code=400,
            detail="O playbook escolhido pelo agente não é válido para este incidente, verifique a descrição do incidente e os playbooks criados.",
        )

    incident.severity = decisao.severity
    incident.ai_recommendation = decisao.ai_recommendation
    incident.status = "Em Contenção"

    db.commit()
    db.refresh(incident)
    return incident


# --- Study Endpoint ---
@app.post("/study", response_model=StudyResponse)
def study_vulnerability(req: StudyRequest, db: Session = Depends(get_db)):
    playbooks = retrieve_top_playbooks(
        db=db, 
        incident_title=req.query, 
        incident_description="", 
        k=3
    )
    
    answer = run_study_agent(req.query, playbooks)
    
    return StudyResponse(answer=answer, references=playbooks)