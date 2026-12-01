// Tipos e cálculos de Metas e indicadores (OKRs). Regras de validação ficam na função ops-api; aqui só apresentação.
export type OkrFreq = "diaria" | "semanal" | "mensal";
export type OkrIndicator = {
  id: string; name: string; group_name: string; frequency: OkrFreq; per_period: number;
  monthly_target: number; position: number; active: boolean; created_at: string; updated_at: string;
};
export type OkrCheckin = {
  id: string; indicator_id: string; done_on: string; quantity: number; company: string | null;
  owner_id: string | null; note: string | null; created_by: string | null; created_at: string;
};
export type OkrMonth = { month: string; indicators: OkrIndicator[]; checkins: OkrCheckin[] };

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
