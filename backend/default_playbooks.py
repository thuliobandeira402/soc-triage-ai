from sqlalchemy.orm import Session
from backend.database import Playbook

DEFAULT_PLAYBOOKS = [
    {
        "title": "Contenção de Brute Force SSH/Web",
        "category": "Autenticação",
        "steps": (
            "1. Bloquear imediatamente o IP ou bloco de origem no firewall/WAF. "
            "2. Forçar reset de senha das contas administrativas alvo e revogar sessões ativas. "
            "3. Habilitar bloqueio temporário após múltiplas falhas (rate limiting/lockout) e exigir MFA. "
            "4. Auditar logs de autenticação bem-sucedida nas últimas 24h."
        ),
        "mitre_id": "T1110"
    },
    {
        "title": "Resposta a SQL Injection",
        "category": "WebSec",
        "steps": (
            "1. Ativar regra de bloqueio de SQLi no WAF para o endpoint afetado. "
            "2. Bloquear o IP atacante na borda e desabilitar mensagens detalhadas de erro/stack trace em produção. "
            "3. Auditar queries executadas no banco de dados durante a janela do ataque para identificar possível exfiltração. "
            "4. Escalar o endpoint vulnerável para refatoração com queries parametrizadas (Prepared Statements)."
        ),
        "mitre_id": "T1190"
    },
    {
        "title": "Contenção de Ransomware e Isolamento de Host",
        "category": "Malware / Endpoint",
        "steps": (
            "1. Isolar imediatamente o host comprometido da rede corporativa via EDR ou porta do switch. "
            "2. Bloquear hashes maliciosos e domínios C2 observados no firewall/proxy. "
            "3. Preservar memória RAM e imagem forense do disco antes de desligar a máquina. "
            "4. Validar integridade dos backups offline e revogar tokens de sessão do usuário afetado."
        ),
        "mitre_id": "T1486"
    },
    {
        "title": "Mitigação de Phishing e Comprometimento de Credenciais",
        "category": "Engenharia Social",
        "steps": (
            "1. Colocar em quarentena e remover o e-mail malicioso de todas as caixas de entrada via gateway. "
            "2. Bloquear o remetente, domínio e URLs de destino no proxy e DNS corporativo. "
            "3. Revogar tokens OAuth/sessões ativas e redefinir credenciais dos usuários que interagiram com o link ou anexo. "
            "4. Varrer endpoints que baixaram anexos em busca de persistência."
        ),
        "mitre_id": "T1566"
    },
]


def seed_default_playbooks(db: Session) -> None:
    if db.query(Playbook).count() == 0:
        for pb in DEFAULT_PLAYBOOKS:
            db.add(Playbook(**pb))
        db.commit()