import os
from sqlalchemy.orm import Session
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from backend.database import Playbook


INDEX_PATH = "faiss_mitre_index"
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"

_embeddings = None
_vectorstore = None


def _get_embeddings() -> HuggingFaceEmbeddings:
    global _embeddings
    if _embeddings is None:
        _embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL)
    return _embeddings


def build_or_load_playbook_index(db: Session, force_rebuild: bool = False) -> FAISS:
    global _vectorstore
    embeddings = _get_embeddings()

    if not force_rebuild and _vectorstore is not None:
        return _vectorstore

    if not force_rebuild and os.path.exists(INDEX_PATH):
        _vectorstore = FAISS.load_local(
            INDEX_PATH, embeddings, allow_dangerous_deserialization=True
        )
        return _vectorstore

    playbooks = db.query(Playbook).all()
    docs = [
        Document(
            page_content=(
                f"MITRE ID: {pb.mitre_id or 'N/A'} | Categoria: {pb.category} | "
                f"Técnica: {pb.title}\nProcedimentos de Contenção:\n{pb.steps}"
            ),
            metadata={"playbook_id": pb.id},
        )
        for pb in playbooks
    ]

    _vectorstore = FAISS.from_documents(docs, embeddings)
    _vectorstore.save_local(INDEX_PATH)
    return _vectorstore


def retrieve_top_playbooks(db: Session, incident_title: str, incident_description: str, k: int = 5) -> list[dict]:
    """Recupera semanticamente apenas os Top-K playbooks mais relevantes para o incidente."""
    vectorstore = build_or_load_playbook_index(db)
    query = f"{incident_title}\n{incident_description}"
    results = vectorstore.similarity_search(query, k=k)

    candidate_ids = [doc.metadata["playbook_id"] for doc in results]
    playbooks = db.query(Playbook).filter(Playbook.id.in_(candidate_ids)).all()
    pb_by_id = {p.id: p for p in playbooks}

    # Preserva o ranking de relevância do FAISS
    ranked = []
    for pid in candidate_ids:
        p = pb_by_id.get(pid)
        if p:
            ranked.append({
                "id": p.id,
                "title": p.title,
                "category": p.category,
                "mitre_id": p.mitre_id,
                "steps": p.steps,
            })
    return ranked