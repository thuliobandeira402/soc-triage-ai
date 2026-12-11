import httpx
from sqlalchemy.orm import Session
from backend.database import SessionLocal, Playbook

MITRE_STIX_URL = (
    "https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack.json"
)

TACTIC_LABELS = {
    "initial-access": "Initial Access",
    "execution": "Execution",
    "persistence": "Persistence",
    "privilege-escalation": "Privilege Escalation",
    "defense-evasion": "Defense Evasion",
    "credential-access": "Credential Access",
    "discovery": "Discovery",
    "lateral-movement": "Lateral Movement",
    "collection": "Collection",
    "command-and-control": "Command & Control",
    "exfiltration": "Exfiltration",
    "impact": "Impact",
    "reconnaissance": "Reconnaissance",
    "resource-development": "Resource Development",
}


def fetch_and_seed_mitre_playbooks(db: Session, include_subtechniques: bool = False) -> int:
    print("Baixando catálogo oficial MITRE ATT&CK Enterprise (STIX 2.1)...")
    with httpx.Client(timeout=30.0) as client:
        resp = client.get(MITRE_STIX_URL)
        resp.raise_for_status()
        bundle = resp.json()

    objects = bundle.get("objects", [])

    techniques = {}
    mitigations = {}
    mitigates_rels = []

    for obj in objects:
        if obj.get("revoked") or obj.get("x_mitre_deprecated"):
            continue

        obj_type = obj.get("type")
        if obj_type == "attack-pattern":
            techniques[obj["id"]] = obj
        elif obj_type == "course-of-action":
            mitigations[obj["id"]] = obj
        elif obj_type == "relationship" and obj.get("relationship_type") == "mitigates":
            mitigates_rels.append(obj)

    # Mapeia technique_stix_id -> lista de mitigações oficiais
    tech_to_mitigations: dict[str, list[str]] = {}
    for rel in mitigates_rels:
        source_id = rel.get("source_ref")  # course-of-action
        target_id = rel.get("target_ref")  # attack-pattern
        if source_id in mitigations and target_id in techniques:
            mit_obj = mitigations[source_id]
            rel_desc = (rel.get("description") or mit_obj.get("description") or "").strip()
            # Limpa citações markdown [Nome](https://...) para deixar o SOP limpo
            first_sentence = rel_desc.split("\n")[0][:280]
            entry = f"{mit_obj.get('name')}: {first_sentence}"
            tech_to_mitigations.setdefault(target_id, []).append(entry)

    existentes_mitre = {pb.mitre_id for pb in db.query(Playbook).all() if pb.mitre_id}
    novos_playbooks = []

    for stix_id, tech in techniques.items():
        if not include_subtechniques and tech.get("x_mitre_is_subtechnique"):
            continue

        ext_refs = tech.get("external_references", [])
        mitre_ref = next((r for r in ext_refs if r.get("source_name") == "mitre-attack"), None)
        if not mitre_ref:
            continue

        mitre_id = mitre_ref.get("external_id")
        if not mitre_id or mitre_id in existentes_mitre:
            continue

        kill_chains = tech.get("kill_chain_phases", [])
        raw_tactic = kill_chains[0].get("phase_name") if kill_chains else "enterprise"
        category = TACTIC_LABELS.get(raw_tactic, raw_tactic.title())

        mit_list = tech_to_mitigations.get(stix_id, [])
        if mit_list:
            steps = "\n".join(f"{idx}. {step}" for idx, step in enumerate(mit_list[:5], start=1))
        else:
            summary = (tech.get("description") or "").split("\n")[0][:300]
            steps = (
                f"1. Identificar e isolar ativos afetados pela técnica {mitre_id} ({tech.get('name')}).\n"
                f"2. Coletar evidências forenses e bloquear IOCs associados na borda/EDR.\n"
                f"3. Contexto MITRE: {summary}"
            )

        novos_playbooks.append(
            Playbook(
                title=f"{tech.get('name')}",
                category=category,
                mitre_id=mitre_id,
                steps=steps,
            )
        )
        existentes_mitre.add(mitre_id)

    if novos_playbooks:
        db.add_all(novos_playbooks)
        db.commit()

    return len(novos_playbooks)


if __name__ == "__main__":
    db = SessionLocal()
    try:
        inseridos = fetch_and_seed_mitre_playbooks(db, include_subtechniques=False)
        total = db.query(Playbook).count()
        print(f"Sucesso! {inseridos} novas técnicas MITRE ATT&CK importadas. Total no banco: {total} playbooks.")
    finally:
        db.close()