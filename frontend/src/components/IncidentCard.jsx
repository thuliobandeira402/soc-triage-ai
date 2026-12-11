const ESTILO_SEVERIDADE = {
  Crítica: {
    bordaLateral: "border-l-rose-500",
    badge: "bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-500/40",
  },
  Alta: {
    bordaLateral: "border-l-amber-500",
    badge: "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40",
  },
  Média: {
    bordaLateral: "border-l-sky-400",
    badge: "bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/40",
  },
  Baixa: {
    bordaLateral: "border-l-emerald-500",
    badge: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40",
  },
};

export default function IncidentCard({
  incident,
  playbooks,
  isAnalyzing,
  onAnalyze,
  onResolve,
  onDelete,
}) {
  const estilo = ESTILO_SEVERIDADE[incident.severity] || ESTILO_SEVERIDADE.Média;
  const resolvido = incident.status === "Resolvido";

  const playbookVinculado = playbooks.find(
    (pb) => pb.id === incident.playbook_id
  );

  return (
    <div
      className={`border border-zinc-200 dark:border-slate-800 border-l-4 ${estilo.bordaLateral} bg-white dark:bg-[#111620] rounded-xl p-5 transition ${
        resolvido ? "opacity-60 dark:opacity-70" : ""
      }`}
    >
      {/* CABEÇALHO DO CARD */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs text-zinc-500 dark:text-slate-400 font-semibold">
            INCIDENT #{String(incident.id).padStart(3, "0")}
          </span>
          <span
            className={`font-mono px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${estilo.badge}`}
          >
            {incident.severity}
          </span>
        </div>

        <span
          className={`font-mono text-xs font-semibold ${
            incident.status === "Em Contenção"
              ? "text-amber-500 dark:text-amber-300"
              : resolvido
              ? "text-emerald-500 dark:text-emerald-400"
              : "text-sky-500 dark:text-sky-400"
          }`}
        >
          ● {incident.status}
        </span>
      </div>

      {/* TÍTULO E DESCRIÇÃO EM SANS-SERIF LEGÍVEL */}
      <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1.5">
        {incident.title}
      </h3>
      <p className="text-sm text-zinc-600 dark:text-slate-300 leading-relaxed mb-4">
        {incident.description}
      </p>

      {/* BARRA DE AÇÕES */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => onAnalyze(incident.id)}
          className="bg-sky-500 dark:bg-sky-400 hover:bg-sky-600 dark:hover:bg-sky-300 disabled:bg-sky-200 dark:disabled:bg-sky-900 disabled:text-sky-500 dark:disabled:text-sky-300 text-white dark:text-slate-950 font-semibold text-xs px-4 py-2 rounded-lg transition cursor-pointer"
        >
          {isAnalyzing
            ? "Analisando com Groq AI..."
            : incident.ai_recommendation
            ? "Reanalisar com Groq AI"
            : "Analisar com Groq AI"}
        </button>

        {!resolvido && (
          <button
            type="button"
            onClick={() => onResolve(incident.id)}
            className="border border-zinc-300 dark:border-slate-700 hover:border-emerald-500/60 hover:text-emerald-600 dark:hover:text-emerald-300 text-zinc-700 dark:text-slate-200 font-medium text-xs px-3.5 py-2 rounded-lg transition cursor-pointer"
          >
            Marcar como Resolvido
          </button>
        )}

        <button
          type="button"
          onClick={() => onDelete(incident.id)}
          className="border border-zinc-300 dark:border-slate-800 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 text-zinc-500 dark:text-slate-400 font-medium text-xs px-3 py-2 rounded-lg transition cursor-pointer ml-auto"
        >
          Excluir
        </button>
      </div>

      {/* BLOCO DE RELATÓRIO DA IA */}
      {incident.ai_recommendation && (
        <div className="mt-4 border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-[#0c1420] rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 dark:border-slate-800 pb-2.5 mb-3 text-xs">
            <span className="font-mono text-sky-600 dark:text-sky-400 font-semibold">
              ◈ RELATÓRIO DE TRIAGEM // GPT-OSS-120B
            </span>
            <span className="text-zinc-600 dark:text-slate-300">
              Playbook:{" "}
              <strong className="text-zinc-900 dark:text-white font-semibold">
                {playbookVinculado
                  ? `#${String(playbookVinculado.id).padStart(2, "0")} — ${
                      playbookVinculado.title
                    }`
                  : incident.playbook_id
                  ? `#${String(incident.playbook_id).padStart(2, "0")}`
                  : "Contenção Geral"}
              </strong>
            </span>
          </div>

          <p className="font-mono text-[11px] text-zinc-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Plano de Contenção Recomendado
          </p>
          <p className="text-sm text-zinc-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
            {incident.ai_recommendation}
          </p>
        </div>
      )}
    </div>
  );
}