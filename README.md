# 🛡️ ChamSec (Security Chamber)

### Autonomous Security Operations Center Console, Threat Intel Pipeline & Agentic RAG Tutor

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![FAISS](https://img.shields.io/badge/FAISS-Vector%20Store-0467DF?style=for-the-badge)](https://github.com/facebookresearch/faiss)
[![Hugging Face](https://img.shields.io/badge/Hugging%20Face-Embeddings-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black)](https://huggingface.co/)
[![React](https://img.shields.io/badge/React-Frontend-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20v4-Styling-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-AI%20Inference-F55036?style=for-the-badge)](https://groq.com/)

**ChamSec** is a full-stack Security Operations Center (SOC) incident response and threat intelligence platform. It combines deterministic AppSec guardrails, automated IOC reputation enrichment (**AbuseIPDB** & **AlienVault OTX**), an official **MITRE ATT&CK Enterprise (STIX 2.1)** knowledge base indexed in **FAISS**, and high-speed LLM reasoning via **Groq** to triage security alerts and train L1/L2 analysts.

> **Language & Localization Note:** While this documentation is in English, the **ChamSec** user interface, default incident alerts, AI triage reports, and the **Agentic RAG Tutor** operate primarily in **Brazilian Portuguese (PT-BR)** (with English STIX 2.1 descriptions preserved in the ingested MITRE ATT&CK catalog).

> **Transparency Note on UI Development:** The core backend architecture, ETL pipelines, vector retrieval (FAISS), AppSec guardrails, Threat Intel integrations, and agentic workflows were engineered and implemented manually. The **React + Tailwind CSS v4 frontend interface** was built and iteratively refined with AI assistance to accelerate UI/UX prototyping, responsive grid layouts, Markdown rendering, and light/dark theme switching.

---

## 📸 Visual Tour & Interface Gallery

| **1. Security Overview & Telemetry** | **2. Alerts Queue & AI Triage Console** |
| :---: | :---: |
| ![Security Overview](./docs/screenshots/dashboard.jpg) | ![AI Triage Report](./docs/screenshots/ai_triage.jpg) |
| *Consolidated KPI metrics, severity distribution donut chart, and real-time MITRE ATT&CK technique coverage across triaged alerts.* | *Priority-sorted alert queue (pushing resolved cases to the bottom), deterministic IOC enrichment, and LLM-generated containment SOPs.* |

| **3. Official MITRE ATT&CK Catalog** | **4. Agentic RAG Cybersecurity Tutor** |
| :---: | :---: |
| ![MITRE Playbooks](./docs/screenshots/playbooks_mitre.jpg) | ![RAG Study Tutor](./docs/screenshots/tutor_rag.jpg) |
| *Responsive auto-fill grid displaying 220+ official MITRE ATT&CK Enterprise techniques and mitigations ingested via STIX 2.1.* | *Interactive study module (in PT-BR) powered by FAISS semantic retrieval and Markdown rendering with cited MITRE ATT&CK sources.* |

---

## 🏗️ System Architecture & Stack

- **Backend & API:** **Python 3.12** + **FastAPI** with asynchronous lifespan management and **SQLite / SQLAlchemy** persistence.
- **RAG & Vector Retrieval:** **LangChain**, **FAISS** (local disk-cached vector index), and **Hugging Face SentenceTransformers** (`sentence-transformers/all-MiniLM-L6-v2` running offline from local cache).
- **Threat Knowledge Base:** Automated ETL pipeline (`sync_mitre.py`) ingesting official **MITRE ATT&CK Enterprise STIX 2.1** JSON bundles and mapping `attack-pattern` techniques to `course-of-action` mitigations.
- **Threat Intelligence & AppSec Guardrails:**
  - Heuristic **Prompt Injection firewall** (`security.py`) blocking adversarial log payloads before LLM execution.
  - Deterministic regex extraction of public IPv4s and MD5/SHA256 hashes enriched via **AbuseIPDB** and **AlienVault OTX** APIs (`threat_intel.py`).
- **AI Inference:** **Groq API** powering both autonomous incident triage (`run_triage_agent`) and the interactive PT-BR cybersecurity study tutor (`run_study_agent`).
- **Frontend (UI/UX):** **React**, **Vite**, **Tailwind CSS v4** (`@tailwindcss/vite` + `@tailwindcss/typography`), `react-markdown`, `remark-gfm`, and `lucide-react`, featuring independent scroll containers and dynamic Light/Dark mode.

---

## ⚖️ Architectural Evolution & Trade-offs (v1 $\rightarrow$ v2)

### 1. From Context Stuffing to Semantic RAG (FAISS)
In **v1**, the database contained only 10 handcrafted playbooks, making *Context Stuffing* (injecting all playbooks into the prompt) optimal. In **v2**, after ingesting **220+ official MITRE ATT&CK Enterprise techniques** via STIX 2.1, stuffing the entire catalog would bloat token usage, increase latency, and dilute LLM attention.
- **Solution:** Implemented a persistent **FAISS** vector store (`retriever.py`). Embeddings are computed once during ingestion/startup and cached on disk (`faiss_mitre_index/`). During triage, only the query is embedded and the **Top-5** semantically closest playbooks are passed to the Groq agent.

### 2. Deterministic Guardrails Before Probabilistic Reasoning
LLMs should never be trusted blindly with raw SIEM logs:
- **Anti-Prompt Injection:** Logs containing adversarial override patterns (e.g., *"ignore previous instructions"*, *"system prompt"*) are intercepted before reaching the LLM, flagged as `Bloqueado (tentativa de manipulação)`, and escalated to `Crítica`.
- **Deterministic IOC Enrichment:** IPs and file hashes are extracted via regex and verified against external Threat Intel APIs *before* triage, grounding the LLM's severity decision in real-world reputation scores rather than guesswork.

### 3. Dual-Purpose Knowledge Base (Triage + Analyst Training)
The same FAISS vector index powers both autonomous incident containment (`/incidents/{id}/analyze`) and an interactive **Agentic RAG Tutor** (`/study`), allowing L1 analysts to query attack mechanics and mitigations in **PT-BR** grounded in official MITRE ATT&CK documentation.

---

## 📂 Project Structure

```text
Projetofullstack/
├── backend/
│   ├── __init__.py
│   ├── agent.py             # Groq triage agent & PT-BR Agentic RAG study tutor
│   ├── api.py               # FastAPI REST endpoints, lifespan index loader & CORS
│   ├── database.py          # SQLAlchemy models (Incident, Playbook) & SQLite session
│   ├── default_playbooks.py # Core curated SOC response SOPs (PT-BR)
│   ├── retriever.py         # Offline HuggingFace embeddings & FAISS Top-K retrieval
│   ├── schemas.py           # Strict Pydantic I/O validation schemas
│   ├── security.py          # IOC regex extractors & Prompt Injection detector
│   ├── sync_mitre.py        # ETL pipeline for MITRE ATT&CK STIX 2.1 catalog
│   ├── threat_intel.py      # AbuseIPDB & AlienVault OTX reputation clients
│   ├── tools.py             # Database query helpers
│   └── testes/              # Pytest automated test suite
│       ├── __init__.py
│       └── test_api.py
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   └── IncidentCard.jsx # Detailed incident inspection & AI triage report card
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx              # Main console layout, Overview, Triage, MITRE & Tutor views
│   │   ├── index.css            # Tailwind v4 directives, typography plugin & theme variants
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docs/
│   └── screenshots/         # UI gallery screenshots (.jpg)
├── requirements.txt
└── README.md
```

---

## ⚡ Quick Start (Local Execution)

### Prerequisites
- **Python 3.12+**
- **Node.js 18+**
- API Keys: [Groq](https://console.groq.com/) (required), [AbuseIPDB](https://www.abuseipdb.com/) & [AlienVault OTX](https://otx.alienvault.com/) (optional for live IOC reputation)

### 1. Configure and Run the Backend
Open a terminal in the root directory (`Projetofullstack`):

```powershell
# Create and activate virtual environment
python -m venv venv

# Windows (PowerShell):
.\venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt
```

Create a `.env` file in the root directory:
```env
GROQ_API_KEY=gsk_your_api_key_here
ABUSEIPDB_API_KEY=your_abuseipdb_key_optional
OTX_API_KEY=your_otx_key_optional
```

*(Optional)* Sync the full official MITRE ATT&CK Enterprise catalog into SQLite:
```powershell
python -m backend.sync_mitre
```

Start the FastAPI server (automatically builds/loads the `faiss_mitre_index/` on startup):
```powershell
uvicorn backend.api:app --reload
```
*API & Swagger docs available at `http://127.0.0.1:8000/docs`.*

### 2. Configure and Run the Frontend
Open a **second terminal** inside the `frontend` folder:

```powershell
cd frontend
npm install
npm run dev
```
*Access the ChamSec Console at `http://localhost:5173`.*

### 3. Run Automated Tests
```powershell
pytest backend/testes/
```

---

## 📡 API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/playbooks` | Lists all curated and MITRE ATT&CK playbooks in the database. |
| `POST` | `/playbooks` | Registers a custom playbook and updates the vector index. |
| `GET` | `/incidents` | Lists all security incidents. |
| `GET` | `/incidents/{id}` | Retrieves details, enriched IOCs, and triage results for a specific incident. |
| `POST` | `/incidents` | Ingests a new SIEM alert into the triage queue. |
| `PATCH` | `/incidents/{id}` | Updates incident status (e.g., `Em Contenção`, `Escalado L2`, `Resolvido`). |
| `DELETE` | `/incidents/{id}` | Deletes an incident from the database. |
| `POST` | `/incidents/{id}/analyze` | Runs Prompt Injection checks, extracts/enriches IOCs, retrieves Top-5 MITRE playbooks via FAISS, and generates a containment plan in PT-BR via Groq. |
| `POST` | `/study` | Queries the **Agentic RAG Tutor** (responds in PT-BR) with FAISS semantic retrieval over MITRE ATT&CK techniques and returns a structured Markdown explanation with references. |

---
*Built as an AI Engineering, Threat Intelligence, and Application Security lab project.*