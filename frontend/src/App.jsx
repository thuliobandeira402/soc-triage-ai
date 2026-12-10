import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield, AlertTriangle, Activity, CheckCircle2,
  Copy, Check, Plus, Flame, Lock, Play, Send,
  Terminal, Globe, Hash, LayoutDashboard, BookOpen,
  X, RefreshCw, ChevronRight, ShieldAlert, Radio
} from 'lucide-react';

const API_URL = 'http://127.0.0.1:8000';

const SEVERITY_META = {
  'Crítica': {
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-500',
    hex: '#f43f5e',
  },
  'Alta': {
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dot: 'bg-amber-500',
    hex: '#f59e0b',
  },
  'Média': {
    badge: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
    dot: 'bg-sky-400',
    hex: '#38bdf8',
  },
  'Baixa': {
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-500',
    hex: '#10b981',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState('alerts'); // 'overview' | 'alerts' | 'playbooks'
  const [incidents, setIncidents] = useState([]);
  const [playbooks, setPlaybooks] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [focusMode, setFocusMode] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [checkedSteps, setCheckedSteps] = useState({});
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newAlert, setNewAlert] = useState({ title: '', description: '', severity: 'Média' });
  const [toastError, setToastError] = useState(null);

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
      total,
      critical,
      high,
      medium,
      low,
      blocked,
      active,
      resolved,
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
    return incidents.filter((inc) => {
      if (focusMode && !['Crítica', 'Alta'].includes(inc.severity)) return false;
      if (statusFilter === 'BLOCKED' && !inc.status?.toLowerCase().includes('bloqueado')) return false;
      if (statusFilter === 'OPEN' && inc.status !== 'Aberta') return false;
      if (statusFilter === 'CONTAINMENT' && inc.status !== 'Em Contenção') return false;
      return true;
    });
  }, [incidents, focusMode, statusFilter]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null,
    [incidents, selectedId, filteredIncidents]
  );

  const handleCopy = (value) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(value);
    setTimeout(() => setCopiedKey(null), 1500);
  };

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
      const res = await fetch(`${API_URL}/incidents/${incidentId}/analyze`, {
        method: 'POST',
      });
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

  const parseSteps = (text) => {
    if (!text) return [];
    const parts = text
      .split(/(?:^|\n|\.\s+)(?=\d+\.\s)/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 1 ? parts : [text];
  };

  const selectedPlaybook = selectedIncident ? playbookMap[selectedIncident.playbook_id] : null;
  const isBlocked = selectedIncident?.status?.toLowerCase().includes('bloqueado');

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 font-sans antialiased flex">
      {/* Sidebar Fixa */}
      <aside className="w-64 shrink-0 bg-[#111114] border-r border-zinc-800/80 flex flex-col justify-between p-4 select-none">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-700/80 shadow-inner flex items-center justify-center text-sky-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight text-zinc-100 block">
                SOC Triage AI
              </span>
              <span className="text-[11px] text-zinc-500 font-medium">L1 Security Console</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'overview'
                  ? 'bg-zinc-800/90 text-zinc-50 shadow-md shadow-black/30 border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <LayoutDashboard className="w-4 h-4 text-sky-400" />
                Overview
              </span>
            </button>

            <button
              onClick={() => setActiveTab('alerts')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'alerts'
                  ? 'bg-zinc-800/90 text-zinc-50 shadow-md shadow-black/30 border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Alerts & Triage
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                {stats.active}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('playbooks')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'playbooks'
                  ? 'bg-zinc-800/90 text-zinc-50 shadow-md shadow-black/30 border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Playbooks MITRE
              </span>
              <span className="text-xs font-mono text-zinc-500">{playbooks.length}</span>
            </button>
          </nav>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-rose-400" /> AppSec Guard
            </span>
            <span className="text-emerald-400 font-medium text-[11px]">Ativo</span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Validação determinística de IOCs (AbuseIPDB + OTX) e bloqueio contra Prompt Injection.
          </p>
        </div>
      </aside>

      {/* Área de Conteúdo */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Minimalista */}
        <header className="h-16 border-b border-zinc-800/80 bg-[#0d0d10]/90 backdrop-blur px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-zinc-500">System Health:</span>
              <span className="font-semibold text-zinc-200 tracking-wide">OPERATIONAL</span>
            </div>

            <span className="text-zinc-800">|</span>

            <div className="flex items-center gap-2">
              <Radio className={`w-3.5 h-3.5 ${stats.threatLevel === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'}`} />
              <span className="text-zinc-500">Threat Level:</span>
              <span className={`font-semibold tracking-wide ${stats.threatLevel === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'}`}>
                {stats.threatLevel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="p-2 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition"
              title="Sincronizar dados"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-sky-400' : ''}`} />
            </button>

            <button
              onClick={() => setIsNewModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition shadow-sm"
            >
              <Plus className="w-4 h-4" /> Novo Alerta
            </button>
          </div>
        </header>

        {/* Notificação de Erro / Bloqueio */}
        {toastError && (
          <div className="mx-8 mt-5 px-4 py-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-200 text-xs flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{toastError}</span>
            </div>
            <button onClick={() => setToastError(null)} className="text-rose-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ================= VISÃO 1: OVERVIEW ================= */}
        {activeTab === 'overview' && (
          <main className="p-8 space-y-6 max-w-6xl">
            <div>
              <h1 className="text-xl font-semibold text-zinc-100">Security Overview</h1>
              <p className="text-xs text-zinc-500 mt-1">Panorama consolidado de incidentes, severidade e técnicas MITRE ATT&CK detectadas.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Total Threats</span>
                <div className="text-3xl font-bold text-zinc-100 mt-2">{stats.total}</div>
                <p className="text-xs text-zinc-500 mt-2">Eventos registrados na fila</p>
              </div>

              <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Active Alerts</span>
                <div className="text-3xl font-bold text-amber-400 mt-2">{stats.active}</div>
                <p className="text-xs text-zinc-500 mt-2">Abertos ou em contenção</p>
              </div>

              <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Injections Blocked</span>
                <div className="text-3xl font-bold text-rose-400 mt-2">{stats.blocked}</div>
                <p className="text-xs text-zinc-500 mt-2">Barrados pelo guardrail AppSec</p>
              </div>

              <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 shadow-lg shadow-black/20">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Resolved Cases</span>
                <div className="text-3xl font-bold text-emerald-400 mt-2">{stats.resolved}</div>
                <p className="text-xs text-zinc-500 mt-2">Incidentes mitigados pelo SOC</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-[#121215] border border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Severity Distribution</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">Proporção por criticidade classificada</p>
                </div>

                <div className="my-6 flex items-center justify-center relative">
                  <svg viewBox="0 0 36 36" className="w-40 h-40 -rotate-90">
                    <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#27272a" strokeWidth="3.2" />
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
                    <span className="text-2xl font-bold text-zinc-100">{stats.total}</span>
                    <span className="text-[11px] text-zinc-500">Total</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {donutSegments.map((seg) => (
                    <div key={seg.label} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/70 border border-zinc-800/60">
                      <span className="flex items-center gap-2 text-zinc-300">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                        {seg.label}
                      </span>
                      <span className="font-mono font-semibold text-zinc-100">{seg.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 bg-[#121215] border border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-100">MITRE ATT&CK Coverage</h2>
                      <p className="text-xs text-zinc-500 mt-0.5">Técnicas correlacionadas nos incidentes triados</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('alerts')}
                      className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                    >
                      Ir para fila <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3 mt-4">
                    {Object.keys(stats.mitreCounts).length > 0 ? (
                      Object.entries(stats.mitreCounts).map(([label, count]) => (
                        <div key={label} className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/70">
                          <span className="text-xs font-medium text-zinc-200">{label}</span>
                          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-sky-400 font-semibold">
                            {count} {count === 1 ? 'ocorrência' : 'ocorrências'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
                        Execute a triagem IA em um alerta para visualizar a distribuição MITRE ATT&CK.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* ================= VISÃO 2: ALERTS & TRIAGE ================= */}
        {activeTab === 'alerts' && (
          <main className="flex-1 p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Painel Esquerdo: Fila de Alertas */}
            <div className="lg:col-span-5 bg-[#121215] border border-zinc-800/80 rounded-2xl shadow-xl shadow-black/25 overflow-hidden flex flex-col">
              <div className="p-4 border-b border-zinc-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-zinc-100">Active Alerts</h2>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">
                      {filteredIncidents.length}
                    </span>
                  </div>

                  <button
                    onClick={() => setFocusMode(!focusMode)}
                    className={`text-xs px-3 py-1.5 rounded-xl border font-medium flex items-center gap-1.5 transition ${
                      focusMode
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-sm'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" /> Focus Mode
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  {[
                    { id: 'ALL', label: 'Todos' },
                    { id: 'OPEN', label: 'Abertos' },
                    { id: 'CONTAINMENT', label: 'Em Contenção' },
                    { id: 'BLOCKED', label: 'Bloqueados' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg transition ${
                        statusFilter === tab.id
                          ? 'bg-zinc-800 text-zinc-100 font-medium shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 space-y-2.5 max-h-[72vh] overflow-y-auto">
                {filteredIncidents.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500">
                    Nenhum alerta corresponde aos filtros selecionados.
                  </div>
                ) : (
                  filteredIncidents.map((inc) => {
                    const sev = SEVERITY_META[inc.severity] || SEVERITY_META['Média'];
                    const pb = playbookMap[inc.playbook_id];
                    const blockedItem = inc.status?.toLowerCase().includes('bloqueado');
                    const isSelected = selectedIncident?.id === inc.id;

                    return (
                      <div
                        key={inc.id}
                        onClick={() => setSelectedId(inc.id)}
                        className={`p-4 rounded-xl cursor-pointer transition-all border ${
                          isSelected
                            ? 'bg-zinc-800/80 border-zinc-600/80 shadow-md shadow-black/30'
                            : blockedItem
                            ? 'bg-rose-950/15 border-rose-500/25 hover:bg-rose-950/25'
                            : 'bg-zinc-900/50 border-zinc-800/70 hover:bg-zinc-900 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${sev.badge}`}>
                            {inc.severity.toUpperCase()}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">#{inc.id}</span>
                        </div>

                        <h3 className="text-sm font-medium text-zinc-100 line-clamp-1 mb-2.5">
                          {inc.title}
                        </h3>

                        <div className="flex items-center justify-between text-xs">
                          <span className={blockedItem ? 'text-rose-400 font-medium' : 'text-zinc-400'}>
                            {inc.status}
                          </span>
                          {pb?.mitre_id && (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-sky-400">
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

            {/* Painel Direito: Console de Inspeção */}
            <div className="lg:col-span-7 bg-[#121215] border border-zinc-800/80 rounded-2xl p-6 shadow-xl shadow-black/25 min-h-[72vh]">
              {!selectedIncident ? (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-24">
                  <Shield className="w-12 h-12 mb-3 text-zinc-800" />
                  <p className="text-sm">Selecione um alerta à esquerda para iniciar a triagem.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Cabeçalho do Alerta */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-800/80">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${(SEVERITY_META[selectedIncident.severity] || SEVERITY_META['Média']).badge}`}>
                          {selectedIncident.severity.toUpperCase()}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {selectedIncident.status}
                        </span>
                        {selectedPlaybook?.mitre_id && (
                          <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-300">
                            {selectedPlaybook.mitre_id} · {selectedPlaybook.title}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-semibold text-zinc-50">{selectedIncident.title}</h2>
                    </div>

                    <button
                      onClick={() => handleRunTriage(selectedIncident.id)}
                      disabled={analyzingId === selectedIncident.id}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-zinc-950 font-semibold text-xs transition shadow-md shadow-sky-950/40"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {analyzingId === selectedIncident.id ? 'Analisando...' : 'Executar Triagem IA'}
                    </button>
                  </div>

                  {/* Log Bruto */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2 flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-zinc-400" /> Evento Bruto / Log SIEM
                    </h3>
                    <pre className="p-4 rounded-xl bg-[#0b0b0e] border border-zinc-800/80 text-xs font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                      {selectedIncident.description}
                    </pre>
                  </div>

                  {/* IOCs Extraídos & Threat Intel (AbuseIPDB + AlienVault OTX) */}
                  {selectedIncident.iocs && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2.5 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-zinc-400" /> Artefatos & Reputação (AbuseIPDB + AlienVault OTX)
                      </h3>

                      <div className="space-y-2.5">
                        {selectedIncident.iocs.ips?.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {selectedIncident.iocs.ips.map((ip) => {
                              const intel = selectedIncident.iocs.threat_intel?.find((t) => t.ip === ip);
                              const score = intel?.abuse_confidence_score;
                              const isMalicious = typeof score === 'number' && score >= 50;

                              return (
                                <div
                                  key={ip}
                                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs font-mono ${
                                    isMalicious
                                      ? 'bg-rose-950/30 border-rose-500/35 text-rose-200'
                                      : 'bg-zinc-900/90 border-zinc-800 text-zinc-200'
                                  }`}
                                >
                                  <span>{ip}</span>
                                  {typeof score === 'number' ? (
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${isMalicious ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/15 text-emerald-300'}`}>
                                      Score {score}% {intel.country ? `· ${intel.country}` : ''} {intel.is_tor ? '· TOR' : ''}
                                    </span>
                                  ) : intel?.status ? (
                                    <span className="text-[10px] text-zinc-500">{intel.status}</span>
                                  ) : null}

                                  <button
                                    onClick={() => handleCopy(ip)}
                                    className="text-zinc-500 hover:text-zinc-200"
                                    title="Copiar IP"
                                  >
                                    {copiedKey === ip ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Chips de Hashes com Reputação AlienVault OTX */}
                        {selectedIncident.iocs.hashes?.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {selectedIncident.iocs.hashes.map((hash) => {
                              const hIntel = selectedIncident.iocs.hash_intel?.find((h) => h.hash === hash);
                              const pulses = hIntel?.pulse_count || 0;
                              const isMaliciousHash = pulses > 0;

                              return (
                                <div
                                  key={hash}
                                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs font-mono ${
                                    isMaliciousHash
                                      ? 'bg-rose-950/30 border-rose-500/35 text-rose-200'
                                      : 'bg-zinc-900/90 border-zinc-800 text-amber-300/90'
                                  }`}
                                >
                                  <Hash className="w-3.5 h-3.5 text-zinc-500" />
                                  <span className="truncate max-w-[220px]" title={hash}>{hash}</span>
                                  {hIntel && (
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                        isMaliciousHash
                                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      {isMaliciousHash ? `OTX: ${pulses} pulses` : hIntel.status}
                                    </span>
                                  )}
                                  <button
                                    onClick={() => handleCopy(hash)}
                                    className="text-zinc-500 hover:text-zinc-200"
                                    title="Copiar Hash"
                                  >
                                    {copiedKey === hash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Plano de Contenção */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2.5">
                      Plano de Contenção & Resposta (SOP)
                    </h3>

                    {isBlocked ? (
                      <div className="p-4 rounded-xl bg-rose-950/35 border border-rose-500/35 text-rose-200 flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                        <div className="text-sm space-y-1">
                          <p className="font-semibold text-rose-300">Execução Bloqueada pelo Guardrail AppSec</p>
                          <p className="text-rose-200/85 text-xs leading-relaxed">{selectedIncident.ai_recommendation}</p>
                        </div>
                      </div>
                    ) : selectedIncident.ai_recommendation ? (
                      <div className="space-y-2">
                        {parseSteps(selectedIncident.ai_recommendation).map((step, idx) => {
                          const stepKey = `${selectedIncident.id}-${idx}`;
                          const checked = !!checkedSteps[stepKey];
                          return (
                            <label
                              key={stepKey}
                              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition text-xs leading-relaxed ${
                                checked
                                  ? 'bg-emerald-950/15 border-emerald-500/25 text-zinc-500 line-through'
                                  : 'bg-[#0b0b0e] border-zinc-800/80 text-zinc-200 hover:border-zinc-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => setCheckedSteps({ ...checkedSteps, [stepKey]: !checked })}
                                className="mt-0.5 accent-sky-500 rounded"
                              />
                              <span>{step}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-5 rounded-xl bg-[#0b0b0e] border border-dashed border-zinc-800 text-xs text-zinc-500 text-center">
                        Clique em <strong>Executar Triagem IA</strong> para correlacionar os artefatos e gerar o plano de contenção.
                      </div>
                    )}
                  </div>

                  {/* Ações do Analista */}
                  {!isBlocked && (
                    <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-end gap-3">
                      <button
                        onClick={() => handleUpdateStatus(selectedIncident.id, 'Escalado L2')}
                        className="px-4 py-2 rounded-xl border border-zinc-700/80 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition"
                      >
                        Escalar para L2
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(selectedIncident.id, 'Resolvido')}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition shadow-sm"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Marcar como Resolvido
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>
        )}

        {/* ================= VISÃO 3: PLAYBOOKS MITRE ================= */}
        {activeTab === 'playbooks' && (
          <main className="p-8 space-y-6 max-w-5xl">
            <div>
              <h1 className="text-xl font-semibold text-zinc-100">Playbooks Oficiais (MITRE ATT&CK)</h1>
              <p className="text-xs text-zinc-500 mt-1">Procedimentos padrão de resposta utilizados como base determinística pelo agente de triagem.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {playbooks.map((pb) => (
                <div key={pb.id} className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-6 shadow-lg shadow-black/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">{pb.category}</span>
                    {pb.mitre_id && (
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-400">
                        {pb.mitre_id}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-100">{pb.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed whitespace-pre-line">{pb.steps}</p>
                </div>
              ))}
            </div>
          </main>
        )}
      </div>

      {/* Modal Novo Alerta */}
      {isNewModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#121215] border border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-100">Ingerir Novo Alerta / Log SIEM</h3>
              <button onClick={() => setIsNewModalOpen(false)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateIncident} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Título do Alerta</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Brute Force SSH em servidor de produção"
                  value={newAlert.title}
                  onChange={(e) => setNewAlert({ ...newAlert, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Severidade Inicial</label>
                <select
                  value={newAlert.severity}
                  onChange={(e) => setNewAlert({ ...newAlert, severity: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
                >
                  <option value="Baixa">Baixa</option>
                  <option value="Média">Média</option>
                  <option value="Alta">Alta</option>
                  <option value="Crítica">Crítica</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Log Bruto / Descrição do Evento</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Cole aqui o evento do SIEM contendo IPs, hashes ou detalhes do ataque..."
                  value={newAlert.description}
                  onChange={(e) => setNewAlert({ ...newAlert, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-800 text-xs text-zinc-400 hover:bg-zinc-900"
                >D
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs"
                >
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