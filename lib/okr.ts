// Tipos e cálculos de Metas e indicadores (OKRs). Regras de validação ficam na função ops-api; aqui só apresentação.
export type OkrFreq = "diaria" | "semanal" | "mensal";
export type OkrObjective = { id: string; name: string; description: string | null; position: number };
export type OkrIndicator = {
  id: string; name: string; group_name: string; objective_id: string | null; frequency: OkrFreq; per_period: number;
  monthly_target: number; position: number; active: boolean; created_at: string; updated_at: string;
};
export type OkrCheckin = {
  id: string; indicator_id: string; done_on: string; quantity: number; company: string | null;
  owner_id: string | null; note: string | null; created_by: string | null; created_at: string;
};
export type OkrMonth = { month: string; objectives: OkrObjective[]; indicators: OkrIndicator[]; checkins: OkrCheckin[] };

export const FREQS: { id: OkrFreq; label: string; unit: string }[] = [
  { id: "diaria", label: "Diária", unit: "por dia útil" },
  { id: "semanal", label: "Semanal", unit: "por semana" },
  { id: "mensal", label: "Mensal", unit: "por mês" },
];
export const freqLabel = (f: OkrFreq) => FREQS.find((x) => x.id === f)?.label ?? f;
// Base fixa da meta do mês (igual à da função ops-api): 20 dias úteis e 4 semanas.
export const MONTH_MULT: Record<OkrFreq, number> = { diaria: 20, semanal: 4, mensal: 1 };
export const targetOf = (f: OkrFreq, per: number) => per * MONTH_MULT[f];
export const perLine = (i: Pick<OkrIndicator, "frequency" | "per_period">) =>
  `${i.per_period} ${FREQS.find((x) => x.id === i.frequency)?.unit ?? ""}`;

export const doneOf = (checkins: OkrCheckin[], indicatorId: string) =>
  checkins.reduce((a, c) => (c.indicator_id === indicatorId ? a + c.quantity : a), 0);
// % real (pode passar de 100); o desenho do medidor limita a 100.
export const pctOf = (done: number, target: number) => (target > 0 ? Math.round((done / target) * 100) : 0);

// ---------- Avaliação de Progresso (comparativo mês a mês) ----------
export type OkrHistory = {
  year: number; years: number[]; objectives: OkrObjective[]; indicators: OkrIndicator[];
  totals: { indicator_id: string; ym: string; total: number }[];
};
export type Trend = "evolucao" | "queda" | "estavel" | "sem";
export const TRENDS: { id: Trend; label: string }[] = [
  { id: "evolucao", label: "Em evolução" },
  { id: "queda", label: "Em queda" },
  { id: "estavel", label: "Estável" },
  { id: "sem", label: "Sem comparação" },
];
export type MonthCell = { ym: string; has: boolean; done: number; pct: number; delta: number | null };
export type ProgressRow = { ind: OkrIndicator; cells: MonthCell[]; ref: MonthCell; trend: Trend };

// Um mês tem dados se o indicador já existia nele (ou se há registros nele). Meses futuros não têm.
export function buildProgress(h: OkrHistory, refYm: string, nowYm: string): ProgressRow[] {
  const months = Array.from({ length: 12 }, (_, k) => `${h.year}-${String(k + 1).padStart(2, "0")}`);
  const sum = new Map(h.totals.map((t) => [`${t.indicator_id}|${t.ym}`, t.total]));
  return h.indicators.map((ind) => {
    const created = ind.created_at.slice(0, 7);
    const base = months.map((ym) => {
      const done = sum.get(`${ind.id}|${ym}`) ?? 0;
      const has = ym <= nowYm && (ym >= created || done > 0);
      return { ym, has, done, pct: has ? pctOf(done, ind.monthly_target) : 0 };
    });
    const cells: MonthCell[] = base.map((c, k) => ({ ...c, delta: c.has && k > 0 && base[k - 1].has ? c.pct - base[k - 1].pct : null }));
    const ref = cells.find((c) => c.ym === refYm) ?? cells[cells.length - 1];
    const trend: Trend = ref.delta === null ? "sem" : ref.delta > 0 ? "evolucao" : ref.delta < 0 ? "queda" : "estavel";
    return { ind, cells, ref, trend };
  });
}
export const ppText = (d: number) => `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)} p.p.`;
