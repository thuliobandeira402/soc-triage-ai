from sqlalchemy.orm import Session
from backend.database import Playbook


def buscar_playbooks(db: Session) -> list[dict]:
    playbooks = db.query(Playbook).all()
    return [
        {
            "id": p.id,
            "title": p.title,
            "category": p.category,
            "steps": p.steps,
            "mitre_id": p.mitre_id
        }
        for p in playbooks
    ]