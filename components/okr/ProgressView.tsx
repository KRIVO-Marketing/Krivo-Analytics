"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { opsCall } from "@/lib/api";
import { currentMonth, monthLong, monthShort } from "@/lib/finance";
import { buildProgress, ppText, TRENDS, type OkrHistory, type Trend } from "@/lib/okr";
import { EmptyState } from "../opsui";
import { ErrorBox } from "../ui";

const TREND_STYLE: Record<Trend, { color: string; icon: string }> = {
  evolucao: { color: "var(--pos)", icon: "↗" },
  queda: { color: "var(--neg)", icon: "↘" },
  estavel: { color: "#b7791f", icon: "—" },
  sem: { color: "var(--mute)", icon: "·" },
};

// CSV com ; e BOM para abrir direto no Excel em português.
function downloadCsv(name: string, rows: string[][]) {
  const esc = (c: string) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
  const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProgressView({ refreshKey }: { refreshKey: number }) {
  const nowYm = currentMonth();
  const [year, setYear] = useState(Number(nowYm.slice(0, 4)));
  const [hist, setHist] = useState<OkrHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metaId, setMetaId] = useState("all");
  const [trend, setTrend] = useState<"all" | Trend>("all");
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    opsCall<OkrHistory>({ action: "okr_history", year })
      .then((r) => { if (id === reqId.current) { setHist(r); setError(null); } })
      .catch((e) => { if (id === reqId.current) setError((e as Error).message); });
  }, [year, refreshKey]);

  const ready = hist?.year === year;
  const refYm = year === Number(nowYm.slice(0, 4)) ? nowYm : `${year}-12`;
  const refPartial = refYm === nowYm;
  const rows = useMemo(() => (ready ? buildProgress(hist!, refYm, nowYm) : []), [ready, hist, refYm, nowYm]);
  const counts = useMemo(() => {
    const c: Record<Trend, number> = { evolucao: 0, queda: 0, estavel: 0, sem: 0 };
    for (const r of rows) c[r.trend]++;
    return c;
  }, [rows]);
  const shown = rows.filter((r) => (metaId === "all" || r.ind.id === metaId) && (trend === "all" || r.trend === trend));
  const months = Array.from({ length: 12 }, (_, k) => `${year}-${String(k + 1).padStart(2, "0")}`);
  const prevYm = (() => { const t = Number(refYm.slice(0, 4)) * 12 + Number(refYm.slice(5, 7)) - 2; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; })();

  const exportCsv = () => {
    const head = ["Grupo", "Meta", "Meta do mês", ...months.map((m) => `${monthShort(m)}/${year}`), "Evolução de referência"];
    const body = shown.map((r) => [
      r.ind.group_name, r.ind.name, String(r.ind.monthly_target),
      ...r.cells.map((c) => (c.has ? `${c.pct}% (${c.done}/${r.ind.monthly_target})` : "Sem dados")),
      `${TRENDS.find((t) => t.id === r.trend)!.label}${r.ref.delta !== null ? ` ${ppText(r.ref.delta)}` : ""}`,
    ]);
    downloadCsv(`avaliacao-de-progresso-${year}.csv`, [head, ...body]);
  };

  if (error && !hist) return <ErrorBox message={error} onRetry={() => setYear((y) => y)} />;
  if (!ready) return <div className="skeleton h-64" aria-busy="true" aria-label="Carregando avaliação de progresso" />;

  return (
    <div className="space-y-6">
      {error && <ErrorBox message={error} />}
      <section aria-label="Filtros" className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-[8rem_1fr_14rem_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="pg-year">Ano</label>
          <select id="pg-year" className="field" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {hist!.years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pg-meta">Meta</label>
          <select id="pg-meta" className="field" value={metaId} onChange={(e) => setMetaId(e.target.value)}>
            <option value="all">Todas as metas</option>
            {hist!.indicators.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pg-trend">Evolução</label>
          <select id="pg-trend" className="field" value={trend} onChange={(e) => setTrend(e.target.value as "all" | Trend)}>
            <option value="all">Todas as situações</option>
            {TRENDS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <button type="button" className="btn" onClick={exportCsv} disabled={!shown.length}>Exportar CSV</button>
      </section>

      <p className="text-sm text-mute">
        Comparação de referência: <strong className="text-ink">{monthShort(refYm)}/{year}</strong> frente ao mês anterior
        {refPartial ? " · mês em andamento, resultado parcial." : "."}
      </p>

      <section aria-label="Situação das metas" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TRENDS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTrend(trend === t.id ? "all" : t.id)} aria-pressed={trend === t.id}
            className={`card border-t-4 p-4 text-left transition hover:opacity-90 ${trend === t.id ? "ring-2 ring-[var(--accent)]" : ""}`}
            style={{ borderTopColor: TREND_STYLE[t.id].color }}>
            <div className="flex items-start justify-between">
              <p className="text-sm text-ink">{t.label}</p>
              <span aria-hidden style={{ color: TREND_STYLE[t.id].color }}>{TREND_STYLE[t.id].icon}</span>
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-ink">{counts[t.id]}</p>
            <p className="mt-1 text-xs text-mute">{t.id === "sem" ? `Sem dados em ${monthShort(prevYm)} e ${monthShort(refYm)}` : "metas na comparação de referência"}</p>
          </button>
        ))}
      </section>

      <section aria-label="Comparativo mês a mês" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">Comparativo mês a mês</h3>
            <p className="text-sm text-mute">Atingimento de cada meta e variação frente ao mês anterior.</p>
          </div>
          <span className="rounded-md bg-[var(--surface-2)] px-2 py-1 text-xs text-mute">{shown.length} metas · {year}</span>
        </div>
        {shown.length === 0 ? <EmptyState title={rows.length ? "Nenhuma meta nesse filtro" : "Nenhuma meta cadastrada ainda"} /> : (
          <>
          {/* Celular: um cartão por meta, só com os meses que têm dados (a tabela larga fica para telas maiores) */}
          <ul className="space-y-3 md:hidden">
            {shown.map((r) => (
              <li key={r.ind.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{r.ind.name}</p>
                    <p className="text-xs text-mute">{r.ind.group_name}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs font-medium" style={{ color: TREND_STYLE[r.trend].color }}>
                    {TREND_STYLE[r.trend].icon} {TRENDS.find((t) => t.id === r.trend)!.label}{r.ref.delta !== null ? ` · ${ppText(r.ref.delta)}` : ""}
                  </span>
                </div>
                <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
                  {[...r.cells].reverse().filter((c) => c.has).map((c) => (
                    <li key={c.ym} className={`flex items-center justify-between gap-3 py-2 ${c.ym === refYm ? "font-medium" : ""}`}>
                      <span className="w-20 shrink-0 text-mute">{monthShort(c.ym)}/{String(year).slice(2)}{c.ym === nowYm ? " ·" : ""}</span>
                      <span className="flex-1 tabular-nums text-ink">{c.pct}% <span className="text-xs text-mute">({c.done}/{r.ind.monthly_target})</span></span>
                      <span className="text-xs tabular-nums" style={{ color: c.delta === null || c.delta === 0 ? "var(--mute)" : c.delta > 0 ? "var(--pos)" : "var(--neg)" }}>
                        {c.delta === null ? "sem comparação" : c.delta === 0 ? "— 0 p.p." : `${c.delta > 0 ? "↗" : "↘"} ${ppText(c.delta)}`}
                      </span>
                    </li>
                  ))}
                  {r.cells.every((c) => !c.has) && <li className="py-2 text-mute">Sem dados neste ano</li>}
                </ul>
              </li>
            ))}
          </ul>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="th sticky left-0 z-10 min-w-48 bg-[var(--card)]">Meta / indicador</th>
                  {months.map((m) => (
                    <th key={m} className={`th text-center ${m === refYm ? "bg-[var(--accent-soft)]" : ""}`}>
                      {monthShort(m)}/{year}
                      {m === nowYm && <span className="block text-[10px] font-normal normal-case tracking-normal text-mute">Em andamento</span>}
                    </th>
                  ))}
                  <th className="th min-w-36">Evolução de referência</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.ind.id} className="border-b border-line align-top last:border-0">
                    <td className="sticky left-0 z-10 bg-[var(--card)] p-3">
                      <p className="font-medium text-ink">{r.ind.name}</p>
                      <p className="text-xs text-mute">{r.ind.group_name}</p>
                    </td>
                    {r.cells.map((c) => (
                      <td key={c.ym} className={`p-3 text-center ${c.ym === refYm ? "bg-[var(--accent-soft)]" : ""}`}>
                        {!c.has ? <span className="text-xs text-mute">{c.ym > nowYm ? "—" : "Sem dados"}</span> : (
                          <>
                            <p className="text-base font-semibold tabular-nums text-ink">{c.pct}%</p>
                            <p className="text-xs tabular-nums text-mute">{c.done} / {r.ind.monthly_target}</p>
                            <p className="mt-0.5 text-xs tabular-nums" style={{ color: c.delta === null ? "var(--mute)" : c.delta > 0 ? "var(--pos)" : c.delta < 0 ? "var(--neg)" : "var(--mute)" }}>
                              {c.delta === null ? "— Sem comparação" : c.delta === 0 ? "— 0 p.p." : `${c.delta > 0 ? "↗" : "↘"} ${ppText(c.delta)}`}
                            </p>
                          </>
                        )}
                      </td>
                    ))}
                    <td className="p-3">
                      <p className="font-medium" style={{ color: TREND_STYLE[r.trend].color }}>{TRENDS.find((t) => t.id === r.trend)!.label}</p>
                      {r.ref.delta !== null && <p className="text-xs tabular-nums text-mute">{TREND_STYLE[r.trend].icon} {ppText(r.ref.delta)}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        <p className="hint">A meta usada é a atual do indicador. Se ela for alterada, os meses anteriores são recalculados com a nova meta. {monthLong(refYm)}.</p>
      </section>
    </div>
  );
}
