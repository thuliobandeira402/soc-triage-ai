import { useEffect, useState } from "react";
import IncidentCard from "./components/IncidentCard";
import {
  listarIncidentes,
  criarIncidente,
  analisarIncidente,
  atualizarStatusIncidente,
  deletarIncidente,
  listarPlaybooks,
  criarPlaybook,
} from "./services/api";

const SEVERIDADES = ["Baixa", "Média", "Alta", "Crítica"];

export default function App() {
  const [incidents, setIncidents] = useState([]);
  const [playbooks, setPlaybooks] = useState([]);
  const [apiOnline, setApiOnline] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("Média");
  const [submitting, setSubmitting] = useState(false);

  const [showPlaybookModal, setShowPlaybookModal] = useState(false);
  const [pbTitle, setPbTitle] = useState("");
  const [pbCategory, setPbCategory] = useState("");
  const [pbSteps, setPbSteps] = useState("");

  const [filtroStatus, setFiltroStatus] = useState("Todos");
  const [analyzingId, setAnalyzingId] = useState(null);
  const [erroGlobal, setErroGlobal] = useState("");

  async function carregarDados() {
    try {
      const [listaInc, listaPb] = await Promise.all([
        listarIncidentes(),
        listarPlaybooks(),
      ]);
      setIncidents(listaInc);
      setPlaybooks(listaPb);
      setApiOnline(true);
      setErroGlobal("");
    } catch (err) {
      setApiOnline(false);
      setErroGlobal("Falha ao conectar com a API FastAPI em :8000");
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  async function handleCriarIncidente(e) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    setSubmitting(true);
    setErroGlobal("");
    try {
      const novo = await criarIncidente({ title, description, severity });
      setIncidents((prev) => [novo, ...prev]);
      setTitle("");
      setDescription("");
      setSeverity("Média");
    } catch (err) {
      setErroGlobal(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCriarPlaybook(e) {
    e.preventDefault();
    if (!pbTitle.trim() || !pbCategory.trim() || !pbSteps.trim()) return;

    try {
      const novoPb = await criarPlaybook({
        title: pbTitle,
        category: pbCategory,
        steps: pbSteps,
      });
      setPlaybooks((prev) => [...prev, novoPb]);
      setPbTitle("");
      setPbCategory("");
      setPbSteps("");
      setShowPlaybookModal(false);
    } catch (err) {
      setErroGlobal(err.message);
    }
  }

  async function handleAnalisar(incidentId) {
    setAnalyzingId(incidentId);
    setErroGlobal("");
    try {
      const atualizado = await analisarIncidente(incidentId);
      setIncidents((prev) =>
        prev.map((item) => (item.id === incidentId ? atualizado : item))
      );
    } catch (err) {
      setErroGlobal(err.message);
    } finally {
      setAnalyzingId(null);
    }
  }

  async function handleResolver(incidentId) {
    setErroGlobal("");
    try {
      const atualizado = await atualizarStatusIncidente(
        incidentId,
        "Resolvido"
      );
      setIncidents((prev) =>
        prev.map((item) => (item.id === incidentId ? atualizado : item))
      );
    } catch (err) {
      setErroGlobal(err.message);
    }
  }

  async function handleDeletar(incidentId) {
    setErroGlobal("");
    try {
      await deletarIncidente(incidentId);
      setIncidents((prev) => prev.filter((item) => item.id !== incidentId));
    } catch (err) {
      setErroGlobal(err.message);
    }
  }

  const totalAtivos = incidents.filter((i) => i.status !== "Resolvido").length;
  const totalCriticos = incidents.filter(
    (i) => i.severity === "Crítica" && i.status !== "Resolvido"
  ).length;
  const totalContencao = incidents.filter(
    (i) => i.status === "Em Contenção"
  ).length;

  const incidentesFiltrados = incidents.filter((inc) => {
    if (filtroStatus === "Todos") return true;
    return inc.status === filtroStatus;
  });

  return (
    <div className="min-h-screen bg-[#07090d] text-zinc-200 p-4 md:p-6">
      <header className="max-w-7xl mx-auto border border-zinc-800 bg-[#0b0e14] rounded-xl px-5 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg border border-zinc-700 bg-zinc-900 flex items-center justify-center text-cyan-400 font-bold text-lg">
            [◈]
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-white">
              SOC TRIAGE // ZERO-DAY
            </h1>
            <div className="flex items-center gap-2 text-xs mt-1">
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  apiOnline ? "bg-emerald-400 animate-pulse" : "bg-red-500"
                }`}
              />
              <span
                className={apiOnline ? "text-emerald-400" : "text-red-400"}
              >
                {apiOnline
                  ? "LIVE FEED // API STATUS: ACTIVE LINK"
                  : "OFFLINE // SEM CONEXÃO COM :8000"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border border-zinc-800 bg-[#07090d] rounded-lg px-4 py-2.5 text-xs">
          <div>
            <span className="text-zinc-500">ACTIVE INCIDENTS: </span>
            <span className="text-white font-bold">
              {String(totalAtivos).padStart(2, "0")}
            </span>
          </div>
          <span className="text-zinc-800">|</span>
          <div>
            <span className="text-zinc-500">CRITICAL THREATS: </span>
            <span className="text-red-400 font-bold">
              {String(totalCriticos).padStart(2, "0")}
            </span>
          </div>
          <span className="text-zinc-800">|</span>
          <div>
            <span className="text-zinc-500">CONTAINED: </span>
            <span className="text-amber-400 font-bold">
              {String(totalContencao).padStart(2, "0")}
            </span>
          </div>
          <span className="text-zinc-800">|</span>
          <div>
            <span className="text-zinc-500">PLAYBOOKS LOADED: </span>
            <span className="text-cyan-400 font-bold">
              {String(playbooks.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </header>

      {erroGlobal && (
        <div className="max-w-7xl mx-auto mb-4 border border-red-500/50 bg-red-950/30 text-red-300 px-4 py-3 rounded-lg text-xs flex justify-between items-center">
          <span>[ERRO]: {erroGlobal}</span>
          <button
            onClick={() => setErroGlobal("")}
            className="text-red-400 hover:text-white"
          >
            [FECHAR]
          </button>
        </div>
      )}

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-4 border border-zinc-800 bg-[#0b0e14] rounded-xl p-5 flex flex-col gap-6 h-fit">
          <div>
            <h2 className="text-xs font-bold tracking-widest text-zinc-400 border-b border-zinc-800 pb-3 mb-4">
              TACTICAL INTAKE & PLAYBOOK REGISTRY
            </h2>

            <form onSubmit={handleCriarIncidente} className="space-y-4">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1.5">
                  INCIDENT TITLE
                </label>
                <input
                  type="text"
                  placeholder="ex: Brute Force no /admin"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#07090d] border border-zinc-800 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1.5">
                  SEVERITY LEVEL
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {SEVERIDADES.map((sev) => {
                    const ativo = severity === sev;
                    return (
                      <button
                        type="button"
                        key={sev}
                        onClick={() => setSeverity(sev)}
                        className={`py-2 px-1 rounded-lg border text-[11px] font-bold transition ${
                          ativo
                            ? "border-cyan-400 bg-cyan-950/40 text-cyan-300"
                            : "border-zinc-800 bg-[#07090d] text-zinc-500 hover:border-zinc-700"
                        }`}
                      >
                        {sev.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1.5">
                  INCIDENT DETAILS / LOGS
                </label>
                <textarea
                  rows={4}
                  placeholder="Cole IPs, endpoints, payloads ou alertas do SIEM..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#07090d] border border-zinc-800 focus:border-cyan-500 rounded-lg p-3 text-xs text-white outline-none resize-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-bold text-xs py-3 rounded-lg tracking-wider transition cursor-pointer"
              >
                {submitting
                  ? "TRANSMITTING..."
                  : "REGISTER INCIDENT // EXECUTE INTAKE"}
              </button>
            </form>
          </div>

          <div className="border-t border-zinc-800 pt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold tracking-wider text-zinc-400">
                PLAYBOOK REPOSITORY [LOCAL_DB]
              </h3>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {playbooks.length === 0 ? (
                <p className="text-xs text-zinc-600">
                  Nenhum playbook cadastrado no banco.
                </p>
              ) : (
                playbooks.map((pb) => (
                  <div
                    key={pb.id}
                    className="border border-zinc-800 bg-[#07090d] rounded-lg p-3 flex items-start gap-3"
                  >
                    <span className="text-xs font-bold text-cyan-400 border border-zinc-700 px-2 py-0.5 rounded">
                      {String(pb.id).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-zinc-200">
                        // {pb.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        [{pb.category.toUpperCase()}]
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowPlaybookModal(true)}
              className="mt-4 w-full border border-zinc-700 hover:border-zinc-500 text-zinc-300 text-xs font-bold py-2.5 rounded-lg transition cursor-pointer"
            >
              + NEW PLAYBOOK
            </button>
          </div>
        </section>

        <section className="lg:col-span-8 border border-zinc-800 bg-[#0b0e14] rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-800 pb-4 mb-5">
            <h2 className="text-xs font-bold tracking-widest text-zinc-400">
              INCIDENT TRIAGE QUEUE & AI DISPATCH
            </h2>

            <div className="flex flex-wrap gap-2 text-[11px]">
              {["Todos", "Aberta", "Em Contenção", "Resolvido"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFiltroStatus(tab)}
                  className={`px-2.5 py-1 rounded border transition cursor-pointer ${
                    filtroStatus === tab
                      ? "border-cyan-400 text-cyan-300 bg-cyan-950/30"
                      : "border-zinc-800 text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  [ {tab.toUpperCase()} ]
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {incidentesFiltrados.length === 0 ? (
              <div className="border border-dashed border-zinc-800 rounded-xl p-10 text-center text-xs text-zinc-500">
                NENHUM INCIDENTE NESTA FILA // USE O FORMULÁRIO AO LADO PARA INJETAR UM ALERTA.
              </div>
            ) : (
              incidentesFiltrados.map((inc) => (
                <IncidentCard
                  key={inc.id}
                  incident={inc}
                  playbooks={playbooks}
                  isAnalyzing={analyzingId === inc.id}
                  onAnalyze={handleAnalisar}
                  onResolve={handleResolver}
                  onDelete={handleDeletar}
                />
              ))
            )}
          </div>
        </section>
      </main>

      {showPlaybookModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b0e14] border border-zinc-700 rounded-xl max-w-md w-full p-5">
            <h3 className="text-sm font-bold text-white mb-4">
              NEW RESPONSE PLAYBOOK // REGISTER
            </h3>
            <form onSubmit={handleCriarPlaybook} className="space-y-3 text-xs">
              <input
                type="text"
                placeholder="Título (ex: Contenção de Ransomware)"
                value={pbTitle}
                onChange={(e) => setPbTitle(e.target.value)}
                className="w-full bg-[#07090d] border border-zinc-800 rounded-lg px-3 py-2 text-white outline-none"
                required
              />
              <input
                type="text"
                placeholder="Categoria (ex: Malware / Endpoint)"
                value={pbCategory}
                onChange={(e) => setPbCategory(e.target.value)}
                className="w-full bg-[#07090d] border border-zinc-800 rounded-lg px-3 py-2 text-white outline-none"
                required
              />
              <textarea
                rows={4}
                placeholder="Passos de contenção numerados..."
                value={pbSteps}
                onChange={(e) => setPbSteps(e.target.value)}
                className="w-full bg-[#07090d] border border-zinc-800 rounded-lg p-3 text-white outline-none resize-none"
                required
              />
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowPlaybookModal(false)}
                  className="px-4 py-2 border border-zinc-700 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-400 text-black font-bold rounded-lg hover:bg-cyan-300 cursor-pointer"
                >
                  SALVAR PLAYBOOK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}