import os
import json
from dotenv import load_dotenv
from groq import Groq
from pydantic import BaseModel
from typing import Optional

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY não encontrada no arquivo .env")

client = Groq(api_key=GROQ_API_KEY)


class TriageDecision(BaseModel):
    playbook_id: Optional[int]
    severity: str
    ai_recommendation: str


def run_triage_agent(incident_title: str, incident_description: str, current_severity: str, playbooks: list[dict], iocs: dict, threat_intel: dict) -> TriageDecision:
    system_prompt = (
        "Você é um analista de segurança SOC L1. Sua tarefa é analisar um incidente de segurança "
        "e escolher o playbook oficial mais adequado da lista fornecida.\n"
        "Regras estritas:\n"
        "1. Escolha o 'playbook_id' ESTRITAMENTE dentre os IDs presentes na lista de playbooks fornecida. "
        "Se nenhum playbook se aplicar ao caso, retorne null em 'playbook_id'.\n"
        "2. Defina 'severity' como: 'Baixa', 'Média', 'Alta' ou 'Crítica'.\n"
        "3. Em 'ai_recommendation', adapte os passos ('steps') do playbook escolhido para o contexto específico deste ataque, "
        "incorporando explicitamente os IOCs extraídos (IPs, hashes) nas ações de contenção, sem inventar procedimentos fora do catálogo.\n"
        "4. Responda EXCLUSIVAMENTE em JSON válido no formato:\n"
        '{"playbook_id": <int ou null>, "severity": "<string>", "ai_recommendation": "<string>"}'
    )

    user_content = (
        f"Incidente:\n"
        f"- Título: {incident_title}\n"
        f"- Descrição: {incident_description}\n"
        f"- Severidade inicial: {current_severity}\n"
        f"- IOCs Extraídos Determinísticamente: {json.dumps(iocs, ensure_ascii=False)}\n"
        f"- Inteligência de Ameaças (AbuseIPDB): {json.dumps(threat_intel, ensure_ascii=False)}\n\n"
        f"Playbooks disponíveis no banco:\n{json.dumps(playbooks, ensure_ascii=False, indent=2)}"
    )

    response = client.chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        temperature=0,
        response_format={"type": "json_object"},
    )

    raw_json = response.choices[0].message.content
    return TriageDecision.model_validate_json(raw_json)