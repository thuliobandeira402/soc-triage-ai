from sqlalchemy.orm import Session
from backend.database import Playbook

DEFAULT_PLAYBOOKS = [
    {
        "title": "Contenção de Brute Force SSH/Web",
        "category": "Autenticação",
        "mitre_id": "T1110",
        "steps": (
            "1. Bloquear imediatamente o IP ou bloco de origem no firewall/WAF. "
            "2. Forçar reset de senha das contas administrativas alvo e revogar sessões ativas. "
            "3. Habilitar bloqueio temporário após múltiplas falhas (rate limiting/lockout) e exigir MFA. "
            "4. Auditar logs de autenticação bem-sucedida nas últimas 24h."
        ),
    },
    {
        "title": "Resposta a SQL Injection",
        "category": "WebSec",
        "mitre_id": "T1190",
        "steps": (
            "1. Ativar regra de bloqueio de SQLi no WAF para o endpoint afetado. "
            "2. Bloquear o IP atacante na borda e desabilitar mensagens detalhadas de erro/stack trace em produção. "
            "3. Auditar queries executadas no banco de dados durante a janela do ataque para identificar possível exfiltração. "
            "4. Escalar o endpoint vulnerável para refatoração com queries parametrizadas (Prepared Statements)."
        ),
    },
    {
        "title": "Contenção de Ransomware e Isolamento de Host",
        "category": "Malware / Endpoint",
        "mitre_id": "T1486",
        "steps": (
            "1. Isolar imediatamente o host comprometido da rede corporativa via EDR ou porta do switch. "
            "2. Bloquear hashes maliciosos e domínios C2 observados no firewall/proxy. "
            "3. Preservar memória RAM e imagem forense do disco antes de desligar a máquina. "
            "4. Validar integridade dos backups offline e revogar tokens de sessão do usuário afetado."
        ),
    },
    {
        "title": "Mitigação de Phishing e Comprometimento de Credenciais",
        "category": "Engenharia Social",
        "mitre_id": "T1566",
        "steps": (
            "1. Colocar em quarentena e remover o e-mail malicioso de todas as caixas de entrada via gateway. "
            "2. Bloquear o remetente, domínio e URLs de destino no proxy e DNS corporativo. "
            "3. Revogar tokens OAuth/sessões ativas e redefinir credenciais dos usuários que interagiram com o link ou anexo. "
            "4. Varrer endpoints que baixaram anexos em busca de persistência."
        ),
    },
    {
        "title": "Execução Suspeita de PowerShell / LOLBins",
        "category": "Malware / Endpoint",
        "mitre_id": "T1059.001",
        "steps": (
            "1. Encerrar o processo filho malicioso e isolar o endpoint no EDR para contenção preventiva. "
            "2. Coletar o histórico do PowerShell (ScriptBlockLogging) e decodificar payloads Base64 executados. "
            "3. Bloquear hashes de artefatos baixados e conexões externas de comando e controle (C2). "
            "4. Verificar chaves de registro Run/RunOnce e tarefas agendadas em busca de persistência."
        ),
    },
    {
        "title": "Exfiltração de Dados para Destino Externo",
        "category": "Exfiltração",
        "mitre_id": "T1041",
        "steps": (
            "1. Bloquear imediatamente o IP/domínio de destino no firewall de saída e proxy web. "
            "2. Revogar credenciais e tokens da conta de serviço ou usuário originador da transferência. "
            "3. Analisar logs de NetFlow/proxy para mensurar o volume e identificar quais arquivos foram transferidos. "
            "4. Acionar o time jurídico/compliance caso haja indício de vazamento de dados sensíveis ou PII."
        ),
    },
    {
        "title": "Comprometimento de Credenciais Cloud / IAM",
        "category": "Cloud & Identidade",
        "mitre_id": "T1078.004",
        "steps": (
            "1. Revogar imediatamente as Access Keys, tokens temporários e sessões ativas do IAM comprometido. "
            "2. Auditar eventos no CloudTrail/Activity Log em busca de criação de novos usuários, roles ou buckets públicos. "
            "3. Bloquear os IPs de origem maliciosos nas políticas de rede/WAF da nuvem. "
            "4. Rotacionar segredos e chaves de API expostas em repositórios ou variáveis de ambiente."
        ),
    },
    {
        "title": "Mitigação de Ataque DDoS / Flood de Camada 7",
        "category": "Rede & Disponibilidade",
        "mitre_id": "T1498",
        "steps": (
            "1. Ativar modo 'Under Attack' e regras de rate-limiting agressivo no WAF/CDN. "
            "2. Aplicar bloqueio por ASN, geolocalização ou assinatura de User-Agent malicioso na borda. "
            "3. Mitigar conexões HTTP/SYN incompletas ajustando timeouts no load balancer. "
            "4. Monitorar saturação de banda e CPU dos serviços críticos até estabilização do tráfego."
        ),
    },
    {
        "title": "Escalação de Privilégios Local ou em Domínio",
        "category": "Acesso Privilegiado",
        "mitre_id": "T1068",
        "steps": (
            "1. Isolar o host afetado e suspender temporariamente a conta que obteve privilégios elevados. "
            "2. Auditar logs de alteração de grupos administrativos (Domain Admins / sudoers) no Active Directory ou Linux. "
            "3. Bloquear binários ou exploits identificados por hash no EDR. "
            "4. Aplicar patch de segurança na vulnerabilidade explorada antes de reintegrar o ativo à rede."
        ),
    },
    {
        "title": "Reconhecimento e Varredura Ativa de Portas (Port Scan)",
        "category": "Reconhecimento",
        "mitre_id": "T1046",
        "steps": (
            "1. Adicionar o IP de origem à lista de bloqueio temporário no IPS/Firewall de borda. "
            "2. Verificar se algum serviço interno não autorizado ou porta administrativa ficou exposta na internet. "
            "3. Correlacionar o IP varredor com logs de autenticação e WAF para checar tentativas subsequentes de exploração. "
            "4. Registrar o indicador na base interna de monitoramento contínuo."
        ),
    },
]


def seed_default_playbooks(db: Session) -> None:
    existentes = {pb.title for pb in db.query(Playbook).all()}
    novos = [Playbook(**pb) for pb in DEFAULT_PLAYBOOKS if pb["title"] not in existentes]
    if novos:
        db.add_all(novos)
        db.commit()