import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield, AlertTriangle, Activity, CheckCircle2,
  Copy, Check, Plus, Flame, Lock, Play, Send,
  Terminal, Globe, Hash, LayoutDashboard, BookOpen,
  X, RefreshCw, ChevronRight, ShieldAlert, Radio,
  Sun, Moon, GraduationCap, Search
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import IncidentCard from './components/IncidentCard';

const API_URL = 'http://127.0.0.1:8000';

const SEVERITY_META = {
  'Crítica': { badge: 'bg-rose-500/10 text-rose-500 border-rose-500/25', dot: 'bg-rose-500', hex: '#f43f5e' },
  'Alta': { badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25', dot: 'bg-amber-500', hex: '#f59e0b' },
  'Média': { badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25', dot: 'bg-sky-400', hex: '#38bdf8' },
  'Baixa': { badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25', dot: 'bg-emerald-500', hex: '#10b981' },
};

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('alerts');
  const [incidents, setIncidents] = useState([]);
  const [playbooks, setPlaybooks] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [focusMode, setFocusMode] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newAlert, setNewAlert] = useState({ title: '', description: '', severity: 'Média' });
  const [toastError, setToastError] = useState(null);

  const [studyQuery, setStudyQuery] = useState('');
  const [studyResult, setStudyResult] = useState(null);
  const [studyLoading, setStudyLoading] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [incRes, pbRes] = await Promise.all([
        fetch(`${API_URL}/incidents`),
        fetch(`${API_URL}/playbooks`),
      ]);
      const incData = await incRes.json();
      const pbData = await pbRes.json();
      setIncidents(incData);
      setPlaybooks(pbData);
      if (!selectedId && incData.length > 0) {
        setSelectedId(incData[0].id);
      }
    } catch {
      setToastError('Não foi possível conectar ao servidor FastAPI em 127.0.0.1:8000.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const playbookMap = useMemo(() => {
    const map = {};
    playbooks.forEach((pb) => { map[pb.id] = pb; });
    return map;
  }, [playbooks]);

  const stats = useMemo(() => {
    const total = incidents.length;
    const critical = incidents.filter((i) => i.severity === 'Crítica').length;
    const high = incidents.filter((i) => i.severity === 'Alta').length;
    const medium = incidents.filter((i) => i.severity === 'Média').length;
    const low = incidents.filter((i) => i.severity === 'Baixa').length;
    const blocked = incidents.filter((i) => i.status?.toLowerCase().includes('bloqueado')).length;
    const active = incidents.filter((i) => i.status !== 'Resolvido').length;
    const resolved = incidents.filter((i) => i.status === 'Resolvido').length;

    const mitreCounts = {};
    incidents.forEach((inc) => {
      const pb = playbookMap[inc.playbook_id];
      if (pb?.mitre_id) {
        const label = `${pb.mitre_id} — ${pb.title}`;
        mitreCounts[label] = (mitreCounts[label] || 0) + 1;
      }
    });

    return {
      total, critical, high, medium, low, blocked, active, resolved,
      threatLevel: critical > 0 ? 'CRITICAL' : high > 0 ? 'ELEVATED' : 'NORMAL',
      mitreCounts,
    };
  }, [incidents, playbookMap]);

  const donutSegments = useMemo(() => {
    const total = stats.total || 1;
    const items = [
      { label: 'Crítica', count: stats.critical, color: SEVERITY_META['Crítica'].hex },
      { label: 'Alta', count: stats.high, color: SEVERITY_META['Alta'].hex },
      { label: 'Média', count: stats.medium, color: SEVERITY_META['Média'].hex },
      { label: 'Baixa', count: stats.low, color: SEVERITY_META['Baixa'].hex },
    ];
    let cumulative = 0;
    return items.map((item) => {
      const pct = stats.total === 0 ? 0 : (item.count / total) * 100;
      const offset = 100 - cumulative;
      cumulative += pct;
      return { ...item, pct, offset };
    });
  }, [stats]);

  const filteredIncidents = useMemo(() => {
    const filtered = incidents.filter((inc) => {
      if (focusMode && !['Crítica', 'Alta'].includes(inc.severity)) return false;
      if (statusFilter === 'BLOCKED' && !inc.status?.toLowerCase().includes('bloqueado')) return false;
      if (statusFilter === 'OPEN' && inc.status !== 'Aberta') return false;
      if (statusFilter === 'CONTAINMENT' && inc.status !== 'Em Contenção') return false;
      return true;
    });

    // Joga os 'Resolvidos' pro final da fila e ordena o resto dos mais novos pros mais antigos
    return filtered.sort((a, b) => {
      const aRes = a.status === 'Resolvido';
      const bRes = b.status === 'Resolvido';
      if (aRes && !bRes) return 1;
      if (!aRes && bRes) return -1;
      return b.id - a.id; 
    });
  }, [incidents, focusMode, statusFilter]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null,
    [incidents, selectedId, filteredIncidents]
  );

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    setToastError(null);
    try {
      const res = await fetch(`${API_URL}/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAlert),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Erro ao registrar incidente');
      }
      const created = await res.json();
      setIsNewModalOpen(false);
      setNewAlert({ title: '', description: '', severity: 'Média' });
      await fetchData();
      setSelectedId(created.id);
      setActiveTab('alerts');
    } catch (err) {
      setToastError(err.message);
    }
  };

  const handleRunTriage = async (incidentId) => {
    setAnalyzingId(incidentId);
    setToastError(null);
    try {
      const res = await fetch(`${API_URL}/incidents/${incidentId}/analyze`, { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        await fetchData();
        throw new Error(errData.detail || 'Análise bloqueada pelo guardrail');
      }
      await fetchData();
    } catch (err) {
      setToastError(err.message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleUpdateStatus = async (incidentId, newStatus) => {
    try {
      await fetch(`${API_URL}/incidents/${incidentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchData();
    } catch {
      setToastError('Erro ao atualizar status do incidente.');
    }
  };

  const handleDeleteIncident = async (incidentId) => {
    try {
      await fetch(`${API_URL}/incidents/${incidentId}`, { method: 'DELETE' });
      await fetchData();
      if (selectedId === incidentId) setSelectedId(null);
    } catch {
      setToastError('Erro ao excluir incidente.');
    }
  };

  const handleStudy = async (e) => {
    e.preventDefault();
    if (!studyQuery.trim()) return;
    setStudyLoading(true);
    setToastError(null);
    try {
      const res = await fetch(`${API_URL}/study`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: studyQuery })
      });
      if (!res.ok) throw new Error("Erro na busca do tutor");
      const data = await res.json();
      setStudyResult(data);
    } catch (err) {
      setToastError("Falha ao consultar o agente RAG.");
    } finally {
      setStudyLoading(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-zinc-100 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex transition-colors duration-200">
      
      {/* Sidebar - Fixa na esquerda */}
      <aside className="w-64 h-screen shrink-0 bg-white dark:bg-[#111114] border-r border-zinc-200 dark:border-zinc-800/80 flex flex-col justify-between p-4 select-none transition-colors duration-200 z-30">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 shadow-inner flex items-center justify-center text-sky-600 dark:text-sky-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight block">ChamSec</span>
              <span className="text-[11px] text-zinc-500 font-medium">L1 Security Console</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            <button onClick={() => setActiveTab('overview')} className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === 'overview' ? 'bg-zinc-100 dark:bg-zinc-800/90 shadow-sm border border-zinc-200 dark:border-zinc-700/60 text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 border border-transparent'}`}>
              <span className="flex items-center gap-3"><LayoutDashboard className="w-4 h-4 text-sky-500 dark:text-sky-400" /> Overview</span>
            </button>
            <button onClick={() => setActiveTab('alerts')} className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === 'alerts' ? 'bg-zinc-100 dark:bg-zinc-800/90 shadow-sm border border-zinc-200 dark:border-zinc-700/60 text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 border border-transparent'}`}>
              <span className="flex items-center gap-3"><AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" /> Alerts & Triage</span>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-zinc-200 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-800">{stats.active}</span>
            </button>
            <button onClick={() => setActiveTab('playbooks')} className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === 'playbooks' ? 'bg-zinc-100 dark:bg-zinc-800/90 shadow-sm border border-zinc-200 dark:border-zinc-700/60 text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 border border-transparent'}`}>
              <span className="flex items-center gap-3"><BookOpen className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> Playbooks MITRE</span>
              <span className="text-xs font-mono text-zinc-500">{playbooks.length}</span>
            </button>
            <button onClick={() => setActiveTab('study')} className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === 'study' ? 'bg-zinc-100 dark:bg-zinc-800/90 shadow-sm border border-zinc-200 dark:border-zinc-700/60 text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 border border-transparent'}`}>
              <span className="flex items-center gap-3"><GraduationCap className="w-4 h-4 text-indigo-500 dark:text-indigo-400" /> Tutor IA (RAG)</span>
            </button>
          </nav>
        </div>
      </aside>

      {/* Main Content Area - Rola independentemente */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto relative">
        
        {/* Header - Fixo no topo */}
        <header className="h-16 shrink-0 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/90 dark:bg-[#0d0d10]/90 backdrop-blur px-8 flex items-center justify-between sticky top-0 z-20 transition-colors duration-200">
          <div className="flex items-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span className="text-zinc-500">System Health:</span>
              <span className="font-semibold tracking-wide">OPERATIONAL</span>
            </div>
            <span className="text-zinc-300 dark:text-zinc-800">|</span>
            <div className="flex items-center gap-2">
              <Radio className={`w-3.5 h-3.5 ${stats.threatLevel === 'CRITICAL' ? 'text-rose-500' : 'text-amber-500'}`} />
              <span className="text-zinc-500">Threat Level:</span>
              <span className={`font-semibold tracking-wide ${stats.threatLevel === 'CRITICAL' ? 'text-rose-500' : 'text-amber-500'}`}>
                {stats.threatLevel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition cursor-pointer" title="Alternar Tema">
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button onClick={fetchData} className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition cursor-pointer">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-sky-500' : ''}`} />
            </button>
            <button onClick={() => setIsNewModalOpen(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-950 font-semibold text-xs transition shadow-sm cursor-pointer">
              <Plus className="w-4 h-4" /> Novo Alerta
            </button>
          </div>
        </header>

        {/* Global Toast Error */}
        {toastError && (
          <div className="mx-8 mt-5 px-4 py-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between shadow-lg shrink-0">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{toastError}</span>
            </div>
            <button onClick={() => setToastError(null)} className="hover:opacity-70 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* ABA OVERVIEW */}
        {activeTab === 'overview' && (
          <main className="p-8 space-y-6 w-full min-h-full flex-1 flex flex-col">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Security Overview</h1>
              <p className="text-xs text-zinc-500 mt-1">Panorama consolidado de incidentes, severidade e técnicas MITRE ATT&CK detectadas.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/5 dark:shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Total Threats</span>
                <div className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 mt-2">{stats.total}</div>
                <p className="text-xs text-zinc-500 mt-2">Eventos registrados na fila</p>
              </div>

              <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/5 dark:shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Active Alerts</span>
                <div className="text-3xl font-bold text-amber-600 dark:text-amber-400 mt-2">{stats.active}</div>
                <p className="text-xs text-zinc-500 mt-2">Abertos ou em contenção</p>
              </div>

              <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/5 dark:shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Injections Blocked</span>
                <div className="text-3xl font-bold text-rose-600 dark:text-rose-400 mt-2">{stats.blocked}</div>
                <p className="text-xs text-zinc-500 mt-2">Barrados pelo guardrail AppSec</p>
              </div>

              <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/5 dark:shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Resolved Cases</span>
                <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">{stats.resolved}</div>
                <p className="text-xs text-zinc-500 mt-2">Incidentes mitigados pelo SOC</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
              <div className="lg:col-span-5 min-h-[400px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/5 dark:shadow-black/20 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Severity Distribution</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">Proporção por criticidade classificada</p>
                </div>

                <div className="my-6 flex items-center justify-center relative">
                  <svg viewBox="0 0 36 36" className="w-40 h-40 -rotate-90">
                    <circle cx="18" cy="18" r="15.915" fill="transparent" stroke={isDarkMode ? "#27272a" : "#e4e4e7"} strokeWidth="3.2" />
                    {donutSegments.map((seg) =>
                      seg.pct > 0 ? (
                        <circle
                          key={seg.label}
                          cx="18"
                          cy="18"
                          r="15.915"
                          fill="transparent"
                          stroke={seg.color}
                          strokeWidth="3.2"
                          strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
                          strokeDashoffset={seg.offset}
                        />
                      ) : null
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{stats.total}</span>
                    <span className="text-[11px] text-zinc-500">Total</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {donutSegments.map((seg) => (
                    <div key={seg.label} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800/60">
                      <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                        {seg.label}
                      </span>
                      <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{seg.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 min-h-[400px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/5 dark:shadow-black/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">MITRE ATT&CK Coverage</h2>
                      <p className="text-xs text-zinc-500 mt-0.5">Técnicas correlacionadas nos incidentes triados</p>
                    </div>
                    <button onClick={() => setActiveTab('alerts')} className="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 flex items-center gap-1 font-medium cursor-pointer">
                      Ir para fila <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3 mt-4">
                    {Object.keys(stats.mitreCounts).length > 0 ? (
                      Object.entries(stats.mitreCounts).map(([label, count]) => (
                        <div key={label} className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800/70">
                          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">{label}</span>
                          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sky-600 dark:text-sky-400 font-semibold">
                            {count} {count === 1 ? 'ocorrência' : 'ocorrências'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl">
                        Execute a triagem IA em um alerta para visualizar a distribuição MITRE ATT&CK.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* ======================================================== */}
        {/* ABA ALERTS & TRIAGE (Completa, sem placeholders) */}
        {/* ======================================================== */}
        {activeTab === 'alerts' && (
          <main className="flex-1 p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start shrink-0 pb-16">
            
            {/* Fila Esquerda (Lista de Incidentes) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl shadow-xl shadow-black/5 dark:shadow-black/25 overflow-hidden flex flex-col max-h-[80vh]">
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800/80 space-y-3 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Active Alerts</h2>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      {filteredIncidents.length}
                    </span>
                  </div>
                  <button onClick={() => setFocusMode(!focusMode)} className={`text-xs px-3 py-1.5 rounded-xl border font-medium flex items-center gap-1.5 transition cursor-pointer ${focusMode ? 'bg-rose-100 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 shadow-sm' : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'}`}>
                    <Flame className="w-3.5 h-3.5" /> Focus Mode
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  {[{ id: 'ALL', label: 'Todos' }, { id: 'OPEN', label: 'Abertos' }, { id: 'CONTAINMENT', label: 'Em Contenção' }, { id: 'BLOCKED', label: 'Bloqueados' }].map((tab) => (
                    <button key={tab.id} onClick={() => setStatusFilter(tab.id)} className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${statusFilter === tab.id ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium shadow-sm' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}>
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                {filteredIncidents.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500">Nenhum alerta corresponde aos filtros.</div>
                ) : (
                  filteredIncidents.map((inc) => {
                    const sev = SEVERITY_META[inc.severity] || SEVERITY_META['Média'];
                    const pb = playbookMap[inc.playbook_id];
                    const blockedItem = inc.status?.toLowerCase().includes('bloqueado');
                    const resolvedItem = inc.status === 'Resolvido';
                    const isSelected = selectedIncident?.id === inc.id;

                    return (
                      <div
                        key={inc.id}
                        onClick={() => setSelectedId(inc.id)}
                        className={`p-4 rounded-xl cursor-pointer transition-all border ${
                          isSelected
                            ? 'bg-zinc-100 dark:bg-zinc-800/80 border-zinc-300 dark:border-zinc-600/80 shadow-md shadow-black/5 dark:shadow-black/30'
                            : blockedItem
                            ? 'bg-rose-50 dark:bg-rose-950/15 border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-950/25'
                            : 'bg-white dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800/70 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                        } ${resolvedItem ? 'opacity-60 dark:opacity-70' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${sev.badge}`}>{inc.severity.toUpperCase()}</span>
                          <span className="text-[11px] font-mono text-zinc-500">#{inc.id}</span>
                        </div>
                        <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 line-clamp-1 mb-2.5">{inc.title}</h3>
                        <div className="flex items-center justify-between text-xs">
                          <span className={blockedItem ? 'text-rose-600 dark:text-rose-400 font-medium' : resolvedItem ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-zinc-500 dark:text-zinc-400'}>{inc.status}</span>
                          {pb?.mitre_id && (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sky-600 dark:text-sky-400">
                              {pb.mitre_id}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Painel Direito (Console de Inspeção renderizando o Card) */}
            <div className="lg:col-span-7">
              {!selectedIncident ? (
                <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-6 shadow-xl shadow-black/5 dark:shadow-black/25 min-h-[72vh] flex flex-col items-center justify-center text-zinc-500">
                  <Shield className="w-12 h-12 mb-3 text-zinc-300 dark:text-zinc-800" />
                  <p className="text-sm">Selecione um alerta à esquerda para iniciar a triagem.</p>
                </div>
              ) : (
                <IncidentCard 
                  incident={selectedIncident} 
                  playbooks={playbooks} 
                  isAnalyzing={analyzingId === selectedIncident.id} 
                  onAnalyze={handleRunTriage} 
                  onResolve={(id) => handleUpdateStatus(id, 'Resolvido')} 
                  onDelete={handleDeleteIncident} 
                />
              )}
            </div>
          </main>
        )}

        {/* ======================================================== */}
        {/* ABA PLAYBOOKS MITRE */}
        {/* ======================================================== */}
        {activeTab === 'playbooks' && (
          <main className="p-8 space-y-6 max-w-7xl mx-auto w-full shrink-0 pb-16">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Playbooks Oficiais (MITRE ATT&CK)</h1>
              <p className="text-xs text-zinc-500 mt-1">Procedimentos padrão de resposta utilizados como base determinística pelo agente de triagem.</p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-5">
              {playbooks.map((pb) => (
                <div key={pb.id} className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/5 dark:shadow-black/20 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{pb.category}</span>
                    {pb.mitre_id && (
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 text-sky-600 dark:text-sky-400">
                        {pb.mitre_id}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{pb.title}</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line flex-1">{pb.steps}</p>
                </div>
              ))}
            </div>
          </main>
        )}

        {/* ======================================================== */}
        {/* ABA TUTOR IA (RAG DE ESTUDOS) */}
        {/* ======================================================== */}
        {activeTab === 'study' && (
          <main className="p-8 space-y-6 max-w-4xl mx-auto w-full shrink-0 pb-16">
            <div>
              <h1 className="text-xl font-semibold flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
                <GraduationCap className="w-6 h-6 text-indigo-600 dark:text-indigo-500" />
                Tutor de Cibersegurança (Agentic RAG)
              </h1>
              <p className="text-xs text-zinc-500 mt-1">
                Tire dúvidas sobre vulnerabilidades e táticas. O Agente consultará o banco oficial do MITRE ATT&CK via FAISS para te responder.
              </p>
            </div>

            <form onSubmit={handleStudy} className="relative">
              <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-4" />
              <input
                type="text"
                value={studyQuery}
                onChange={(e) => setStudyQuery(e.target.value)}
                placeholder="Ex: Como funciona um ataque de Injeção de Prompt e como mitigar?"
                className="w-full pl-12 pr-32 py-4 rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-indigo-500 shadow-sm text-zinc-900 dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={studyLoading || !studyQuery.trim()}
                className="absolute right-2 top-2 bottom-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                {studyLoading ? 'Pesquisando...' : 'Consultar'}
              </button>
            </form>

            {studyResult && (
              <div className="mt-6 bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-lg">
                <div className="p-6">
                  <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                    <CheckCircle2 className="w-4 h-4" /> Resposta do Tutor
                  </h3>
                  
                  {/* Container React Markdown */}
                  <div className="prose prose-sm dark:prose-invert max-w-none prose-indigo prose-tables:border-zinc-200 dark:prose-tables:border-zinc-800 prose-td:border-zinc-200 dark:prose-td:border-zinc-800 prose-th:border-zinc-200 dark:prose-th:border-zinc-800">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {studyResult.answer}
                    </ReactMarkdown>
                  </div>
                  
                </div>
                
                {studyResult.references?.length > 0 && (
                  <div className="bg-zinc-50 dark:bg-[#0b0b0e] p-6 border-t border-zinc-200 dark:border-zinc-800/80">
                    <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-3">
                      Fontes Consultadas (MITRE ATT&CK)
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {studyResult.references.map(ref => (
                        <div key={ref.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 text-xs">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{ref.mitre_id}</span>
                          <span className="text-zinc-600 dark:text-zinc-400">{ref.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        )}
      </div>

      {/* Modal Novo Alerta */}
      {isNewModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
             <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Ingerir Novo Alerta / Log SIEM</h3>
              <button onClick={() => setIsNewModalOpen(false)} className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateIncident} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">Título do Alerta</label>
                <input type="text" required value={newAlert.title} onChange={(e) => setNewAlert({ ...newAlert, title: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500" />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">Severidade Inicial</label>
                <select value={newAlert.severity} onChange={(e) => setNewAlert({ ...newAlert, severity: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500">
                  <option value="Baixa">Baixa</option>
                  <option value="Média">Média</option>
                  <option value="Alta">Alta</option>
                  <option value="Crítica">Crítica</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">Log Bruto</label>
                <textarea required rows={4} value={newAlert.description} onChange={(e) => setNewAlert({ ...newAlert, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="submit" className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-xs cursor-pointer transition">
                  <Send className="w-3.5 h-3.5" /> Registrar na Fila
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}