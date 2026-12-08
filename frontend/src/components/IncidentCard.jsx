const ESTILO_SEVERIDADE = {
  Crítica: {
    bordaLateral: "border-l-red-500",
    badge: "bg-red-500/15 text-red-400 border-red-500/40",
  },
  Alta: {
    bordaLateral: "border-l-orange-500",
    badge: "bg-orange-500/15 text-orange-400 border-orange-500/40",
  },
  Média: {
    bordaLateral: "border-l-amber-400",
    badge: "bg-amber-400/15 text-amber-300 border-amber-400/40",
  },
  Baixa: {
    bordaLateral: "border-l-emerald-500",
    badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40",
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

  // Cruza o playbook_id do incidente com a lista de playbooks para mostrar o nome
  const playbookVinculado = playbooks.find(
    (pb) => pb.id === incident.playbook_id
  );

  return (
    <div
      className={`border border-zinc-800 border-l-4 ${estilo.bordaLateral} bg-[#07090d] rounded-xl p-4 transition ${
        resolvido ? "opacity-65" : ""
      }`}
    >
      {/* CABEÇALHO DO CARD */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-400 font-bold">
            INCIDENT #{String(incident.id).padStart(3, "0")} //
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${estilo.badge}`}
          >
            {incident.severity}
          </span>
        </div>

        <span
          className={`text-[11px] font-bold ${
            incident.status === "Em Contenção"
              ? "text-amber-400"
              : resolvido
              ? "text-emerald-400"
              : "text-cyan-400"
          }`}
        >
          [ {incident.status.toUpperCase()} ]
        </span>
      </div>

      {/* TÍTULO E DESCRIÇÃO */}
      <h3 className="text-sm font-bold text-white mb-1">{incident.title}</h3>
      <p className="text-xs text-zinc-400 leading-relaxed mb-4">
        {incident.description}
      </p>

      {/* BARRA DE AÇÕES */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => onAnalyze(incident.id)}
          className="bg-cyan-400 hover:bg-cyan-300 disabled:bg-cyan-900 disabled:text-cyan-300 text-black font-bold text-[11px] px-3.5 py-2 rounded-lg tracking-wider transition cursor-pointer"
        >
          {isAnalyzing
            ? "ANALYZING // GROQ_AI..."
            : incident.ai_recommendation
            ? "RE-ANALYZE WITH GROQ_AI"
            : "ANALYZE WITH GROQ_AI // DISPATCH"}
        </button>

        {!resolvido && (
          <button
            type="button"
            onClick={() => onResolve(incident.id)}
            className="border border-zinc-700 hover:border-emerald-500/60 hover:text-emerald-300 text-zinc-300 font-bold text-[11px] px-3.5 py-2 rounded-lg transition cursor-pointer"
          >
            MARK AS RESOLVED
          </button>
        )}

        <button
          type="button"
          onClick={() => onDelete(incident.id)}
          className="border border-zinc-800 hover:border-red-500/60 hover:text-red-400 text-zinc-500 font-bold text-[11px] px-3 py-2 rounded-lg transition cursor-pointer ml-auto"
        >
          DELETE
        </button>
      </div>

      {/* BLOCO DE RELATÓRIO DA IA (SÓ APARECE QUANDO HOUVER RECOMENDAÇÃO) */}
      {incident.ai_recommendation && (
        <div className="mt-4 border border-cyan-500/30 bg-cyan-950/15 rounded-lg p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-2 mb-2.5 text-[11px]">
            <span className="text-cyan-400 font-bold">
              ◈ AI TRIAGE REPORT // GPT-OSS-120B DISPATCH
            </span>
            <span className="text-zinc-300">
              PLAYBOOK:{" "}
              <strong className="text-white">
                {playbookVinculado
                  ? `#${String(playbookVinculado.id).padStart(2, "0")} (${
                      playbookVinculado.title
                    })`
                  : incident.playbook_id
                  ? `#${String(incident.playbook_id).padStart(2, "0")}`
                  : "CUSTOM CONTAINMENT"}
              </strong>
            </span>
          </div>

          <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">
            RECOMMENDED CONTAINMENT ACTION:
          </p>
          <p className="text-xs text-zinc-200 whitespace-pre-line leading-relaxed">
            {incident.ai_recommendation}
          </p>
        </div>
      )}
    </div>
  );
}