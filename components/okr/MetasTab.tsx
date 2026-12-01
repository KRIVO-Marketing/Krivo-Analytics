"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { opsCall } from "@/lib/api";
import { currentMonth, monthLong, shiftMonth } from "@/lib/finance";
import { ddmm } from "@/lib/format";
import {
  doneOf, FREQS, freqLabel, pctOf, perLine, targetOf,
  type OkrCheckin, type OkrFreq, type OkrIndicator, type OkrMonth, type OkrObjective,
} from "@/lib/okr";
import { nameOf, todayISO } from "@/lib/ops";
import { useMe } from "../AuthGate";
import { EmptyState, FormError, useTeam } from "../opsui";
import { ErrorBox, Modal } from "../ui";
import ProgressView from "./ProgressView";

type View = "painel" | "progresso" | "metas";

// Medidor em semicírculo (0 a 100%; acima disso o desenho fica cheio e o número mostra o valor real).
function Gauge({ pct }: { pct: number }) {
  const fill = Math.max(0, Math.min(100, pct));
  const done = pct >= 100;
  return (
    <svg viewBox="0 0 140 84" className="mx-auto w-full max-w-[160px] sm:max-w-[190px]" role="img" aria-label={`${pct}% da meta`}>
      <path d="M12 72 A58 58 0 0 1 128 72" fill="none" stroke="var(--line)" strokeWidth="13" strokeLinecap="round" pathLength="100" />
      {fill > 0 && (
        <path d="M12 72 A58 58 0 0 1 128 72" fill="none" stroke={done ? "var(--pos)" : "var(--accent)"} strokeWidth="13" strokeLinecap="round"
          pathLength="100" strokeDasharray={`${fill} 100`} />
      )}
      <text x="70" y="62" textAnchor="middle" style={{ fontSize: 24, fontWeight: 600, fill: "var(--ink)" }}>{pct}%</text>
    </svg>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-mute">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-mute">{sub}</p>}
    </div>
  );
}

function CheckinForm({ indicators, initialId, onClose, onSaved }: {
  indicators: OkrIndicator[]; initialId?: string; onClose: () => void; onSaved: (month: string) => void;
}) {
  const { me } = useMe();
  const team = useTeam();
  const [v, setV] = useState({ indicator_id: initialId ?? indicators[0]?.id ?? "", done_on: todayISO(), quantity: "1", company: "", owner_id: me.id, note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await opsCall({ action: "okr_checkin_create", ...v, quantity: Number(v.quantity) });
      onSaved(v.done_on.slice(0, 7));
    } catch (e2) {
      setErr((e2 as Error).message);
      setBusy(false);
    }
  };
  const groups = [...new Set(indicators.map((i) => i.group_name))];

  return (
    <Modal title="Registrar conquista" onClose={() => !busy && onClose()} z={60}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="ck-ind">Indicador</label>
          <select id="ck-ind" className="field" value={v.indicator_id} onChange={set("indicator_id")} required>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {indicators.filter((i) => i.group_name === g).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <div>
            <label className="label" htmlFor="ck-date">Data</label>
            <input id="ck-date" type="date" className="field" value={v.done_on} onChange={set("done_on")} required />
          </div>
          <div>
            <label className="label" htmlFor="ck-qty">Quantidade</label>
            <input id="ck-qty" type="number" min={1} max={1000} step={1} inputMode="numeric" className="field" value={v.quantity} onChange={set("quantity")} required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ck-co">Empresa ou contato <span className="font-normal">(se aplicável)</span></label>
          <input id="ck-co" className="field" maxLength={80} value={v.company} onChange={set("company")} />
        </div>
        <div>
          <label className="label" htmlFor="ck-owner">Responsável</label>
          <select id="ck-owner" className="field" value={v.owner_id} onChange={set("owner_id")}>
            {team.length === 0 && <option value={me.id}>{me.name || me.email}</option>}
            {team.map((m) => <option key={m.id} value={m.id}>{nameOf(m)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ck-note">O que foi realizado?</label>
          <textarea id="ck-note" className="field" rows={4} maxLength={500} value={v.note} onChange={set("note")} />
        </div>
        <FormError message={err} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !v.indicator_id}>{busy ? "Salvando…" : "Registrar"}</button>
        </div>
      </form>
    </Modal>
  );
}

function RecordsModal({ ind, checkins, onClose, onChanged }: {
  ind: OkrIndicator; checkins: OkrCheckin[]; onClose: () => void; onChanged: () => void;
}) {
  const { me } = useMe();
  const team = useTeam();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const rows = checkins.filter((c) => c.indicator_id === ind.id);
  const who = (id: string | null) => nameOf(team.find((m) => m.id === id)) || "—";
  const remove = async (c: OkrCheckin) => {
    setBusyId(c.id);
    setErr(null);
    try { await opsCall({ action: "okr_checkin_delete", id: c.id }); onChanged(); } catch (e) { setErr((e as Error).message); } finally { setBusyId(null); }
  };
  return (
    <Modal title={`Registros · ${ind.name}`} onClose={onClose} z={60}>
      <FormError message={err} />
      {rows.length === 0 ? <EmptyState title="Nenhum registro neste mês" hint="Use o + do indicador para registrar uma conquista." /> : (
        <ul className="divide-y divide-[var(--line)]">
          {rows.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{ddmm(c.done_on)} · {c.quantity}× · {who(c.owner_id)}{c.company ? ` · ${c.company}` : ""}</p>
                {c.note && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-mute">{c.note}</p>}
              </div>
              {(me.role === "admin" || c.created_by === me.id) && (
                <button type="button" className="btn btn-danger shrink-0 px-3" disabled={busyId === c.id} onClick={() => remove(c)} aria-label="Apagar registro">Apagar</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function IndicatorForm({ initial, objectives, defaultObjectiveId, onClose, onSaved }: {
  initial?: OkrIndicator; objectives: OkrObjective[]; defaultObjectiveId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [v, setV] = useState({ name: initial?.name ?? "", objective_id: initial?.objective_id ?? defaultObjectiveId ?? objectives[0]?.id ?? "", frequency: (initial?.frequency ?? "semanal") as OkrFreq, per_period: String(initial?.per_period ?? 1) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const per = Number(v.per_period);
  const target = Number.isInteger(per) && per > 0 ? targetOf(v.frequency, per) : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await opsCall({ action: initial ? "okr_indicator_update" : "okr_indicator_create", ...(initial ? { id: initial.id } : {}), ...v, per_period: per });
      onSaved();
    } catch (e2) { setErr((e2 as Error).message); setBusy(false); }
  };
  return (
    <Modal title={initial ? "Editar indicador" : "Novo indicador"} onClose={() => !busy && onClose()} z={60}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="in-name">Nome</label>
          <input id="in-name" className="field" maxLength={80} value={v.name} onChange={set("name")} required placeholder="Ex.: Vídeo Instagram" />
        </div>
        <div>
          <label className="label" htmlFor="in-obj">Objetivo</label>
          <select id="in-obj" className="field" value={v.objective_id} onChange={set("objective_id")} required>
            {objectives.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="in-freq">Frequência</label>
            <select id="in-freq" className="field" value={v.frequency} onChange={set("frequency")}>
              {FREQS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="in-per">Quantidade {FREQS.find((f) => f.id === v.frequency)?.unit}</label>
            <input id="in-per" type="number" min={1} max={1000} step={1} inputMode="numeric" className="field" value={v.per_period} onChange={set("per_period")} required />
          </div>
        </div>
        <p className="hint">{target ? `Meta do mês: ${target} (base de 20 dias úteis e 4 semanas).` : "Informe uma quantidade inteira."}</p>
        <FormError message={err} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !v.objective_id}>{busy ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ObjectiveForm({ initial, onClose, onSaved }: { initial?: OkrObjective; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: initial?.name ?? "", description: initial?.description ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await opsCall({ action: initial ? "okr_objective_update" : "okr_objective_create", ...(initial ? { id: initial.id } : {}), ...v });
      onSaved();
    } catch (e2) { setErr((e2 as Error).message); setBusy(false); }
  };
  return (
    <Modal title={initial ? "Editar objetivo" : "Novo objetivo"} onClose={() => !busy && onClose()} z={60}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="ob-name">Objetivo</label>
          <input id="ob-name" className="field" maxLength={60} value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} required placeholder="Ex.: O1 · Ter receita recorrente previsível" />
        </div>
        <div>
          <label className="label" htmlFor="ob-desc">Descrição <span className="font-normal">(opcional)</span></label>
          <textarea id="ob-desc" className="field" rows={3} maxLength={300} value={v.description} onChange={(e) => setV((s) => ({ ...s, description: e.target.value }))} />
        </div>
        <FormError message={err} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function MetasTab() {
  const { me } = useMe();
  const isAdmin = me.role === "admin";
  const [view, setView] = useState<View>("painel");
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<OkrMonth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkin, setCheckin] = useState<{ id?: string } | null>(null);
  const [records, setRecords] = useState<OkrIndicator | null>(null);
  const [editing, setEditing] = useState<{ ind?: OkrIndicator; objectiveId?: string } | null>(null);
  const [editObj, setEditObj] = useState<{ obj?: OkrObjective } | null>(null);
  const [delObj, setDelObj] = useState<OkrObjective | null>(null);
  const [delInd, setDelInd] = useState<OkrIndicator | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0); // muda a cada gravação: recarrega o Progresso

  // Só a resposta do pedido mais recente vale (evita mostrar o mês errado ao navegar rápido).
  const reqId = useRef(0);
  const load = useCallback(async (m: string, silent = false) => {
    const id = ++reqId.current;
    try {
      const r = await opsCall<OkrMonth>({ action: "okr_list", month: m });
      if (id !== reqId.current) return;
      setData(r);
      setError(null);
    } catch (e) {
      if (id === reqId.current && !silent) setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  // Atualiza sozinho para a equipe ver os registros uns dos outros (só com a aba do navegador à vista).
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") void load(month, true); }, 30_000);
    return () => clearInterval(t);
  }, [month, load]);
  const ready = data?.month === month;

  const inds = ready ? data!.indicators : [];
  const checks = ready ? data!.checkins : [];
  const objectives = ready ? data!.objectives : [];
  // progresso de cada objetivo = média do atingimento (limitado a 100%) dos seus indicadores
  const objStats = (o: OkrObjective) => {
    const list = inds.filter((i) => i.objective_id === o.id);
    const pcts = list.map((i) => Math.min(100, pctOf(doneOf(checks, i.id), i.monthly_target)));
    return { list, avg: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0, hit: list.filter((i) => doneOf(checks, i.id) >= i.monthly_target).length };
  };
  const stats = useMemo(() => {
    const pcts = inds.map((i) => Math.min(100, pctOf(doneOf(checks, i.id), i.monthly_target)));
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    const hit = inds.filter((i) => doneOf(checks, i.id) >= i.monthly_target).length;
    return { avg, hit, total: inds.length, activities: checks.length };
  }, [inds, checks]);

  const removeInd = async () => {
    if (!delInd) return;
    setBusy(true);
    try { await opsCall({ action: "okr_indicator_delete", id: delInd.id }); setDelInd(null); setVersion((n) => n + 1); await load(month); } catch (e) { setError((e as Error).message); setDelInd(null); } finally { setBusy(false); }
  };

  const reload = () => { setVersion((n) => n + 1); void load(month); };
  const removeObj = async () => {
    if (!delObj) return;
    setBusy(true);
    try { await opsCall({ action: "okr_objective_delete", id: delObj.id }); setDelObj(null); reload(); } catch (e) { setError((e as Error).message); setDelObj(null); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBox message={error} onRetry={() => load(month)} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className={`${view === "progresso" ? "hidden sm:flex sm:invisible" : "flex"} items-center justify-between gap-2 sm:justify-start`} aria-hidden={view === "progresso"}>
          <button type="button" className="btn w-11 px-0 sm:w-auto sm:px-3" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">←</button>
          <h2 className="min-w-0 flex-1 text-center text-base font-semibold text-ink sm:min-w-44 sm:flex-none">{monthLong(month)}</h2>
          <button type="button" className="btn w-11 px-0 sm:w-auto sm:px-3" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">→</button>
          {month !== currentMonth() && <button type="button" className="btn" onClick={() => setMonth(currentMonth())}>Hoje</button>}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div role="tablist" aria-label="Visão" className="grid grid-cols-3 rounded-xl border border-line p-0.5 sm:flex">
            {([["painel", "Painel"], ["progresso", "Progresso"], ["metas", "Metas"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
                className={`min-h-11 rounded-lg px-4 text-sm sm:min-h-9 ${view === id ? "bg-[var(--btn)] text-[var(--btn-ink)]" : "text-mute hover:bg-[var(--accent-soft)]"}`}>{label}</button>
            ))}
          </div>
          <button type="button" className="btn btn-primary" disabled={!ready || !inds.length} onClick={() => setCheckin({})}>+ Fazer check-in</button>
        </div>
      </div>

      {view === "progresso" && <ProgressView refreshKey={version} />}

      {view !== "progresso" && !ready && !error && <div className="skeleton h-64" aria-busy="true" aria-label="Carregando metas" />}

      {ready && view === "painel" && (
        <>
          <section aria-label="Resumo do mês" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Evolução do mês" value={`${stats.avg}%`} sub={`Média de atingimento · ${stats.hit} de ${stats.total} metas atingidas`} />
            <Stat label="Atividades registradas" value={String(stats.activities)} sub="check-ins no mês" />
            <Stat label="Metas em andamento" value={`${stats.total - stats.hit} / ${stats.total}`} sub="Base: 20 dias úteis · 4 semanas" />
          </section>

          {objectives.length === 0 ? (
            <EmptyState title="Nenhum objetivo cadastrado ainda" hint={isAdmin ? "Abra a visão \"Metas\" e crie o primeiro objetivo." : "Peça a um administrador para cadastrar os objetivos e indicadores."} />
          ) : objectives.map((o) => {
            const st = objStats(o);
            return (
              <section key={o.id} aria-label={o.name} className="space-y-3">
                <div className="card p-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wider text-mute">Objetivo</p>
                      <h3 className="text-lg font-semibold text-ink">{o.name}</h3>
                      {o.description && <p className="mt-0.5 text-sm text-mute">{o.description}</p>}
                    </div>
                    <div className="sm:text-right">
                      <p className="text-2xl font-semibold tabular-nums text-ink">{st.list.length ? `${st.avg}%` : "—"}</p>
                      <p className="text-xs text-mute">{st.list.length ? `${st.hit} de ${st.list.length} resultados-chave atingidos` : "sem indicadores"}</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--line)]" role="progressbar" aria-valuenow={st.avg} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${o.name}`}>
                    <div className="h-full rounded-full" style={{ width: `${st.avg}%`, background: st.avg >= 100 ? "var(--pos)" : "var(--accent)" }} />
                  </div>
                </div>
                {st.list.length === 0 ? (
                  <p className="px-1 text-sm text-mute">{isAdmin ? "Use a visão \"Metas\" para adicionar indicadores a este objetivo." : "Ainda sem indicadores."}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {st.list.map((i) => {
                      const done = doneOf(checks, i.id);
                      const pct = pctOf(done, i.monthly_target);
                      return (
                        <div key={i.id} className="card flex flex-col p-4">
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-mute">{freqLabel(i.frequency)}</span>
                            <button type="button" className="btn h-11 w-11 shrink-0 !p-0 text-xl sm:h-9 sm:w-9 sm:text-lg" onClick={() => setCheckin({ id: i.id })} aria-label={`Registrar conquista em ${i.name}`}>+</button>
                          </div>
                          <h4 className="mt-2 text-base sm:min-h-[2.75rem] font-semibold leading-snug text-ink">{i.name}</h4>
                          <Gauge pct={pct} />
                          <div className="mt-2 flex items-baseline justify-between">
                            <p className="text-xl font-semibold tabular-nums text-ink">{done}<span className="text-sm font-normal text-mute"> / {i.monthly_target}</span></p>
                            <p className="text-xs text-mute">{done >= i.monthly_target ? "Meta atingida" : `Faltam ${i.monthly_target - done}`}</p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-mute">
                            <span>{perLine(i)}</span>
                            <button type="button" className="-my-2 -mr-2 min-h-11 px-2 text-sm font-medium text-ink hover:underline sm:min-h-0 sm:text-xs" onClick={() => setRecords(i)}>Ver registros</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}

      {ready && view === "metas" && (
        <section aria-label="Cadastro de objetivos e indicadores" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-mute">Cada objetivo reúne seus indicadores (resultados-chave). Meta do mês: diária × 20 dias úteis, semanal × 4 semanas, mensal × 1.</p>
            {isAdmin && <button type="button" className="btn" onClick={() => setEditObj({})}>+ Novo objetivo</button>}
          </div>
          {objectives.length === 0 ? <EmptyState title="Nenhum objetivo cadastrado" hint={isAdmin ? "Crie o primeiro objetivo e depois adicione os indicadores dele." : undefined} /> : objectives.map((o) => {
            const st = objStats(o);
            return (
              <div key={o.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-[var(--surface-2)] p-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{o.name}</p>
                    {o.description && <p className="text-sm text-mute">{o.description}</p>}
                  </div>
                  {isAdmin && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn" onClick={() => setEditing({ objectiveId: o.id })}>+ Indicador</button>
                      <button type="button" className="btn" onClick={() => setEditObj({ obj: o })}>Editar</button>
                      <button type="button" className="btn btn-danger" onClick={() => setDelObj(o)}>Apagar</button>
                    </div>
                  )}
                </div>
                {st.list.length === 0 ? <p className="p-4 text-sm text-mute">Nenhum indicador neste objetivo.</p> : (
                  <ul className="divide-y divide-[var(--line)]">
                    {st.list.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{i.name}</p>
                          <p className="text-sm text-mute">{freqLabel(i.frequency)} · {perLine(i)} · meta do mês {i.monthly_target}</p>
                        </div>
                        {isAdmin && (
                          <div className="flex gap-2">
                            <button type="button" className="btn" onClick={() => setEditing({ ind: i })}>Editar</button>
                            <button type="button" className="btn btn-danger" onClick={() => setDelInd(i)}>Apagar</button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {checkin && inds.length > 0 && (
        <CheckinForm indicators={inds} initialId={checkin.id} onClose={() => setCheckin(null)}
          onSaved={(m) => { setCheckin(null); setVersion((n) => n + 1); if (m !== month) setMonth(m); else void load(month); }} />
      )}
      {records && <RecordsModal ind={records} checkins={checks} onClose={() => setRecords(null)} onChanged={() => { setVersion((n) => n + 1); void load(month); }} />}
      {editing && <IndicatorForm initial={editing.ind} objectives={objectives} defaultObjectiveId={editing.objectiveId} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {editObj && <ObjectiveForm initial={editObj.obj} onClose={() => setEditObj(null)} onSaved={() => { setEditObj(null); reload(); }} />}
      {delObj && (
        <Modal title="Apagar objetivo" onClose={() => !busy && setDelObj(null)} z={60}>
          <p>Apagar o objetivo <strong>{delObj.name}</strong>? Só é possível se ele não tiver mais indicadores.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setDelObj(null)} disabled={busy}>Cancelar</button>
            <button type="button" className="btn btn-danger" onClick={removeObj} disabled={busy}>{busy ? "Apagando…" : "Apagar"}</button>
          </div>
        </Modal>
      )}
      {delInd && (
        <Modal title="Apagar indicador" onClose={() => !busy && setDelInd(null)} z={60}>
          <p>Apagar <strong>{delInd.name}</strong> e todos os registros dele (em todos os meses)? Não dá para desfazer.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setDelInd(null)} disabled={busy}>Cancelar</button>
            <button type="button" className="btn btn-danger" onClick={removeInd} disabled={busy}>{busy ? "Apagando…" : "Apagar"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
