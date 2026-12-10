from sqlalchemy import create_engine, Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import sessionmaker, DeclarativeBase
SQLALCHEMY_DATABASE_URL = "sqlite:///./soc.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

class Playbook(Base):
    __tablename__ = "playbooks"  # Nome real da tabela no SQLite

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)
    steps = Column(Text, nullable=False)
    mitre_id = Column(String, nullable=True)  # Campo opcional para armazenar o ID do MITRE ATT&CK


class Incident(Base):
    __tablename__ = "incidents"  # Nome real da tabela no SQLite

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, unique=True)
    description = Column(Text, nullable=False)
    severity = Column(String, nullable=False, default="Média")
    status = Column(String, nullable=False, default="Aberta")
    ai_recommendation = Column(Text, nullable=True)
    iocs = Column(Text, nullable=True)
    playbook_id = Column(Integer, ForeignKey("playbooks.id"), nullable=True)

Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()