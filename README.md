# 🛡️ SOC Triage AI // Zero-Day

### Intelligent Security Operations Center Dashboard & Triage Agent

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![React](https://img.shields.io/badge/React-Frontend-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-Styling-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-AI%20Inference-F55036?style=for-the-badge)](https://groq.com/)

**SOC Triage AI // Zero-Day** is a full-stack Security Operations Center (SOC) incident response platform. It streamlines the tactical intake of security alerts and leverages a high-parameter reasoning model (`openai/gpt-oss-120b` via Groq) to autonomously analyze threats, correlate them with a local database of mitigation playbooks, and generate immediate containment plans.

---

## 📸 Visual Tour & Interface Gallery

| **1. Tactical Intake & KPI Dashboard** | **2. AI Triage & Containment Report** |
| :---: | :---: |
| ![Dashboard Overview](./docs/screenshots/dashboard.png) | ![AI Triage Report](./docs/screenshots/ai_triage.png) |
| *Real-time telemetry, live API status, and tactical incident registration form featuring a cyber-tactical UI.* | *Automated incident analysis correlating the threat with local playbooks (e.g., SQL Injection, Ransomware) and generating actionable containment steps.* |

---

## 🎯 The Problem & The Solution

**The Problem:** 
When a cyberattack occurs, SOC L1 analysts face a massive bottleneck. They receive raw alerts and logs from an active attack and waste critical minutes manually cross-referencing those logs with internal company manuals to figure out what to do. There is a severe lack of systems that facilitate the immediate triage of incidents right as they happen.

**The Solution:** 
SOC Triage AI solves this by providing a tactical dashboard where an AI Agent acts as the first responder. It instantly correlates the live attack logs with the correct internal playbook (the "First Aid" protocol) and generates an immediate, context-aware containment plan to stop the bleeding.

---

## 🏗️ System Architecture & Stack

The application is built on a modern, decoupled architecture ensuring high performance and clear separation of concerns:

*   **Frontend (UI/UX):** Built with **React** and **Vite**. The interface uses **Tailwind CSS** to implement a high-contrast, dark-mode tactical aesthetic tailored for SOC analysts.
*   **Backend (API):** Powered by **Python** and **FastAPI**, providing asynchronous, high-throughput RESTful endpoints.
*   **Database:** **SQLite** with **SQLAlchemy** ORM for local, zero-config persistence of incidents and playbooks.
*   **Data Validation & Security:** **Pydantic** schemas ensure strict input validation and protect against injection at the API boundary.
*   **AI Engine:** **Groq API** running `openai/gpt-oss-120b`. The model acts as an L1 SOC Analyst, interpreting raw logs and mapping them to predefined playbooks.
*   **Quality Assurance:** Automated test suite using **Pytest** and FastAPI `TestClient` to validate CRUD operations, schema integrity, and agent fallbacks.

---

## ⚖️ Architectural Decisions & Trade-offs

During the design phase, several architectural paradigms were evaluated to solve the incident triage problem.

### 1. Why not RAG (Retrieval-Augmented Generation)?
RAG architectures (using Vector DBs like FAISS or Pinecone) are excellent for querying massive, unstructured knowledge bases (e.g., thousands of PDF manuals). However, for this project:
*   **Deterministic Scope:** SOC playbooks are discrete, highly structured, and finite. 
*   **Context Stuffing over Retrieval:** Because the total token count of the active playbook repository easily fits within the context window of modern LLMs, it is vastly more efficient and accurate to inject the entire playbook catalog directly into the system prompt. This guarantees 100% recall and avoids the complexity, latency, and tuning required for semantic search chunking and embedding generation.

### 2. Why not BERT / NLP Token Classification?
In previous labs that I did (like clinical NER extraction), BERT was chosen for strict, deterministic entity extraction.
*   **Reasoning vs. Extraction:** Triage is not merely extracting IPs or payload strings; it requires *reasoning*. The system must understand that an event described as "svchost_upd.exe renaming files to .locked" maps to the "Ransomware" playbook, even if the word "ransomware" is never explicitly mentioned in the logs.
*   **Zero-Shot Capability:** The `gpt-oss-120b` reasoning model excels at this zero-shot correlation, providing both the playbook mapping and adapting the containment steps to the specific context (e.g., automatically inserting the attacker's IP into the firewall block recommendation).

### 3. Fallback & Safe Degradation
To prevent hallucinations, the API implements strict structural fallbacks. If the AI returns an invalid playbook ID or an empty recommendation (e.g., due to ambiguous logs like `"edwadwadwad"`), the backend intercepts the response and returns an `HTTP 400 Bad Request`, preventing database corruption and alerting the analyst immediately.

---

## 📂 Project Structure

```text
Projetofullstack/
├── backend/
│   ├── __init__.py
│   ├── agent.py         # Groq API integration and prompt engineering (TriageDecision)
│   ├── api.py           # FastAPI REST endpoints and CORS configuration
│   ├── database.py      # SQLAlchemy setup (Incident, Playbook models)
│   ├── schemas.py       # Pydantic models for strict I/O validation
│   ├── tools.py         # Database helper functions
│   └── testes/          # Pytest automated test suite
│       ├── __init__.py
│       └── test_api.py  # End-to-end API testing (CRUD, 422 validations, mocked agent)
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   └── IncidentCard.jsx # Modular component for incident display and AI reports
│   │   ├── services/
│   │   │   └── api.js           # HTTP fetch layer connecting React to FastAPI
│   │   ├── App.jsx              # Main dashboard layout and state management
│   │   ├── main.jsx
│   │   └── index.css            # Tailwind directives and custom fonts (Inter/JetBrains Mono)
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── requirements.txt     # Python dependencies
└── README.md
```

---

## ⚡ Quick Start (Local Execution)

### Prerequisites
*   Python **3.10+**
*   Node.js **18+**
*   API Key from [Groq](https://console.groq.com/)

### 1. Configure and Run the Backend
Open a terminal in the root directory (`Projetofullstack`):

```bash
# Create and activate virtual environment
python -m venv venv

# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Linux/macOS:
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Create a `.env` file in the root directory and add your Groq API key:
```env
GROQ_API_KEY=gsk_your_api_key_here
```

Start the FastAPI server:
```bash
uvicorn backend.api:app --reload
```
*The API and interactive Swagger documentation will be available at `http://127.0.0.1:8000/docs`.*

### 2. Configure and Run the Frontend
Open a **second terminal**, navigate to the `frontend` directory:

```bash
cd frontend

# Install Node dependencies (including Tailwind CSS)
npm install

# Start the Vite development server
npm run dev
```
*Access the SOC Dashboard at `http://localhost:5173`.*

### 3. Run Automated Tests
With the virtual environment active in the root directory:
```bash
pytest backend/testes/
```

---

## 📡 API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/playbooks` | Lists all registered response playbooks. |
| `POST` | `/playbooks` | Registers a new playbook (Returns `409` if title already exists). |
| `GET` | `/incidents` | Lists all security incidents. |
| `GET` | `/incidents/{id}` | Retrieves a specific incident by ID. |
| `POST` | `/incidents` | Registers a new incoming security incident. |
| `PATCH` | `/incidents/{id}` | Updates the status of an incident (e.g., to "Resolvido"). |
| `DELETE`| `/incidents/{id}` | Removes an incident from the database. |
| `POST` | `/incidents/{id}/analyze`| Triggers the Groq AI agent to analyze the incident, link a playbook, and generate a containment plan. Returns `400 Bad Request` if the input is nonsensical or no playbook matches. |

---
## 🤖 AI Usage Disclosure

In compliance with the project requirements, Artificial Intelligence was utilized in two distinct ways, both as a core feature of the product and as a learning tool during the development lifecycle:

### 1. As a Core Application Feature (Production)
* **Reasoning Engine:** The platform integrates the **Groq API (`openai/gpt-oss-120b`)** to act as an autonomous SOC L1 Analyst. AI is strictly used as a deterministic classification engine: it ingests raw incident data and outputs structured JSON (`TriageDecision`) to map alerts to predefined local playbooks.

### 2. As a Development Assistant (Mentorship)
* **AI as a Private Tutor:** During development, generative AI was utilized as an interactive mentor and pair-programming partner. Instead of blindly delegating tasks and copy-pasting code ("100% vibecoding"), I used AI to explain complex architectural concepts, discuss trade-offs (e.g., Context Stuffing vs. RAG), and validate FastAPI/Pydantic best practices.
* **Component Structuring & Testing:** AI assisted in brainstorming the tactical UI aesthetic for Tailwind CSS and reviewing the `pytest` suite, specifically helping to understand how to properly mock external API calls to keep the test environment isolated.

---

*Built as an AI Engineering and Application Security lab project.*
