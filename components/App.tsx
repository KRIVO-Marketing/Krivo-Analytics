// Painel KRIVO: App Shell estilo Bento SaaS (Sidebar branca com pill azul ativa + topbar limpa).
"use client";
import { useEffect, useRef, useState } from "react";
import { getCached, subscribeCache } from "@/lib/cache";
import { CACHE_KEYS } from "@/lib/data";
import { onDeliveryTabRequest } from "@/lib/delivery";
import { todayISO, type Contact, type Task } from "@/lib/ops";
import { useTasksRealtime } from "@/lib/tasksSync";
import { useMe } from "./AuthGate";
import CatalogTab from "./catalog/CatalogTab";
import DeliveryTab from "./delivery/DeliveryTab";
import FinanceTab from "./finance/FinanceTab";
import InstaTab from "./insta/InstaTab";
import DiagTab from "./diag/DiagTab";
import HomeTab from "./home/HomeTab";
import ClientsTab from "./ClientsTab";
import CrmTab from "./CrmTab";
import KrivoTab from "./KrivoTab";
import MetasTab from "./okr/MetasTab";
import Logo from "./Logo";
import TasksTab from "./TasksTab";
import TeamTab from "./TeamTab";
import { ThemeToggle } from "./ThemeToggle";

const BASE_GROUPS = [
  {
    title: "Início",
    items: [{ id: "home", label: "Home", sub: "Resumo do dia e assistente de IA" }],
  },
  {
    title: "Operação",
    items: [
      { id: "tarefas", label: "Tarefas", sub: "Fluxo operacional e entregas da equipe" },
      { id: "crm", label: "CRM", sub: "Pipeline comercial e retornos do dia" },
      { id: "entrega", label: "Entrega", sub: "Checklist de entrega e modelos" },
      { id: "metas", label: "Metas", sub: "Indicadores do mês e registro de conquistas" },
    ],
  },
  {
    title: "Análise",
    items: [
      { id: "diagnostico", label: "Diagnóstico", sub: "Relatório KRIVO Diagnóstico: Instagram + Google Meu Negócio, em PDF" },
      { id: "instagram", label: "Análise IA", sub: "Nota, diagnóstico e plano de conteúdo de Instagram" },
      { id: "krivo", label: "KRIVO", sub: "Meta de lucro e performance própria" },
      { id: "clientes", label: "Métricas", sub: "Propriedades GA4 e resultados de clientes" },
    ],
  },
] as const;

const ADMIN_GROUP = {
  title: "Gestão",
  items: [
    { id: "caixa", label: "Caixa", sub: "Entradas, saídas e fluxo de caixa da KRIVO" },
    { id: "catalogo", label: "Catálogo", sub: "Produtos, escopos e preços da KRIVO" },
    { id: "equipe", label: "Equipe", sub: "Sócios, acessos e redefinição de senha" },
  ],
} as const;

type TabId = "home" | "metas" | "tarefas" | "crm" | "entrega" | "krivo" | "clientes" | "caixa" | "instagram" | "diagnostico" | "catalogo" | "equipe";

function TabIcon({ id }: { id: TabId }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  switch (id) {
    case "home":
      return <svg {...props}><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>;
    case "tarefas":
      return <svg {...props}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="m8 12 2.5 2.5L16 9" /></svg>;
    case "crm":
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case "entrega":
      return <svg {...props}><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1Z" /><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" /><path d="m8.5 13.5 2.5 2.5 4.5-5" /></svg>;
    case "metas":
      return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M7.5 15.5a6 6 0 0 1 9 0" /><path d="m12 14 3-4" /><circle cx="12" cy="14" r="1" fill="currentColor" /></svg>;
    case "krivo":
      return <svg {...props}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg>;
    case "clientes":
      return <svg {...props}><path d="M3 3v18h18" /><path d="M8 16v-5M13 16V7M18 16v-8" /></svg>;
    case "caixa":
      return <svg {...props}><rect x="2.5" y="6" width="19" height="13" rx="3" /><path d="M2.5 10h19" /><circle cx="16.5" cy="14.5" r="1.5" /></svg>;
    case "instagram":
      return <svg {...props}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" /></svg>;
    case "diagnostico":
      return <svg {...props}><path d="M6 3h9l4 4v14H6Z" /><path d="M14 3v5h5" /><path d="m9 15 2 2 4-4.5" /></svg>;
    case "catalogo":
      return <svg {...props}><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor" /></svg>;
    case "equipe":
      return <svg {...props}><path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" /><path d="M4 21v-1a6 6 0 0 1 12 0v1" /><path d="M19 8v6M22 11h-6" /></svg>;
  }
}

function useNavCounts() {
  const [counts, setCounts] = useState<{ tarefas: number; crm: number }>({ tarefas: 0, crm: 0 });

  useEffect(() => {
    const compute = () => {
      const tasks = getCached<Task[]>(CACHE_KEYS.tasks) ?? [];
      const contacts = getCached<Contact[]>(CACHE_KEYS.contacts) ?? [];
      const today = todayISO();
      const openTasks = tasks.filter((t) => t.status !== "concluida").length;
      const dueCrm = contacts.filter(
        (c) => !!c.next_contact_at && c.next_contact_at <= today && c.stage !== "fechado" && c.stage !== "perdido",
      ).length;
      setCounts({ tarefas: openTasks, crm: dueCrm });
    };
    compute();
    const u1 = subscribeCache(CACHE_KEYS.tasks, compute);
    const u2 = subscribeCache(CACHE_KEYS.contacts, compute);
    return () => {
      u1();
      u2();
    };
  }, []);

  return counts;
}

export default function App() {
  const { me, signOut } = useMe();
  const isAdmin = me.role === "admin";
  const groups = isAdmin ? [...BASE_GROUPS, ADMIN_GROUP] : [...BASE_GROUPS];
  const tabs = groups.flatMap((g) => [...g.items]);
  const [tab, setTab] = useState<TabId>("home");
  const [visited, setVisited] = useState<Record<TabId, boolean>>({ home: true, metas: false, tarefas: false, crm: false, entrega: false, krivo: false, clientes: false, caixa: false, instagram: false, diagnostico: false, catalogo: false, equipe: false });
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const counts = useNavCounts();
  useTasksRealtime();

  const select = (id: TabId) => {
    setTab(id);
    setVisited((v) => ({ ...v, [id]: true }));
    refs.current[id]?.focus();
  };
  // CRM -> Entrega ("Iniciar entrega" / "Ver entrega" no contato Fechado)
  useEffect(() => onDeliveryTabRequest(() => { setTab("entrega"); setVisited((v) => ({ ...v, entrega: true })); }), []);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      select(tabs[(i + 1) % tabs.length].id);
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      select(tabs[(i + tabs.length - 1) % tabs.length].id);
    }
  };

  const activeTab = tabs.find((t) => t.id === tab) ?? tabs[0];
  const badgeFor = (id: TabId) => (id === "tarefas" ? counts.tarefas : id === "crm" ? counts.crm : 0);
  const initial = ((me.name || me.email || "K")[0] ?? "K").toUpperCase();

  return (
    <div className="min-h-dvh lg:flex">
      {/* Sidebar branca limpa no Desktop */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-card">
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Logo className="text-2xl text-ink" />
          <span className="rounded-lg bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium text-mute">
            Painel
          </span>
        </div>

        <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-3 [@media(max-height:860px)]:space-y-3 [@media(max-height:860px)]:py-2 [scrollbar-width:thin]" aria-label="Navegação principal">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-mute/80">
                {group.title}
              </p>
              <div className="space-y-1 [@media(max-height:860px)]:space-y-0.5">
                {group.items.map((t) => {
                  const active = tab === t.id;
                  const badge = badgeFor(t.id);
                  const idx = tabs.findIndex((x) => x.id === t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => select(t.id)}
                      onKeyDown={(e) => onKey(e, idx)}
                      aria-current={active ? "page" : undefined}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 [@media(max-height:860px)]:py-1.5 text-sm font-medium transition ${
                        active
                          ? "bg-[var(--accent)] text-white shadow-[0_6px_18px_rgba(63,81,255,0.28)]"
                          : "text-mute hover:bg-[var(--surface-2)] hover:text-ink"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <TabIcon id={t.id} />
                        <span>{t.label}</span>
                      </span>
                      {badge > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : t.id === "crm"
                                ? "bg-[var(--neg-soft)] text-neg"
                                : "bg-[var(--surface-2)] text-mute"
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 p-3">
          <div className="rounded-2xl bg-[#111827] p-3 text-white">
            <p className="text-xs font-medium text-white/70 [@media(max-height:760px)]:hidden">KRIVO Workspace</p>
            <p className="mt-0.5 truncate text-sm font-semibold" title={me.email}>{me.email}</p>
            <p className="text-[11px] text-white/60">{me.role === "admin" ? "Administrador" : "Membro da equipe"}</p>
            <button
              type="button"
              onClick={signOut}
              className="mt-2 flex w-full items-center justify-center rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-2)]"
            >
              Sair da conta
            </button>
          </div>
        </div>
      </aside>

      {/* Coluna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar compacta no Mobile */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-card/90 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <Logo className="text-xl text-ink" />
            <span className="h-3.5 w-px bg-line" aria-hidden />
            <span className="text-sm font-medium text-mute">{activeTab.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={signOut}
              className="inline-flex h-9 items-center rounded-xl border border-line bg-[var(--surface-2)] px-3 text-xs font-medium text-ink transition hover:border-[var(--neg)]/50 hover:text-neg"
            >
              Sair
            </button>
          </div>
        </header>

        {/* Topbar no Desktop */}
        <div className="hidden items-center justify-between px-6 pt-6 pb-2 lg:flex">
          <div>
            <h1 className="text-2xl font-semibold text-ink">{activeTab.label}</h1>
            <p className="text-xs text-mute">{activeTab.sub}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <div className="flex items-center gap-2.5 rounded-2xl bg-card px-3 py-1.5 shadow-[var(--shadow-card)]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-semibold text-accent">
                {initial}
              </span>
              <div className="text-left">
                <p className="max-w-[11rem] truncate text-xs font-medium text-ink">{me.name || me.email}</p>
                <p className="text-[11px] text-mute">{me.role === "admin" ? "Admin" : "Equipe"}</p>
              </div>
            </div>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 pb-24 lg:px-6 lg:py-4 lg:pb-8">
          <div role="tabpanel" id="panel-home" aria-labelledby="tab-home" hidden={tab !== "home"}>{visited.home && <HomeTab go={select} />}</div>
          <div role="tabpanel" id="panel-tarefas" aria-labelledby="tab-tarefas" hidden={tab !== "tarefas"}>{visited.tarefas && <TasksTab />}</div>
          <div role="tabpanel" id="panel-metas" aria-labelledby="tab-metas" hidden={tab !== "metas"}>{visited.metas && <MetasTab />}</div>
          <div role="tabpanel" id="panel-crm" aria-labelledby="tab-crm" hidden={tab !== "crm"}>{visited.crm && <CrmTab />}</div>
          <div role="tabpanel" id="panel-entrega" aria-labelledby="tab-entrega" hidden={tab !== "entrega"}>{visited.entrega && <DeliveryTab />}</div>
          <div role="tabpanel" id="panel-diagnostico" aria-labelledby="tab-diagnostico" hidden={tab !== "diagnostico"}>{visited.diagnostico && <DiagTab />}</div>
          <div role="tabpanel" id="panel-instagram" aria-labelledby="tab-instagram" hidden={tab !== "instagram"}>{visited.instagram && <InstaTab />}</div>
          <div role="tabpanel" id="panel-krivo" aria-labelledby="tab-krivo" hidden={tab !== "krivo"}>{visited.krivo && <KrivoTab />}</div>
          <div role="tabpanel" id="panel-clientes" aria-labelledby="tab-clientes" hidden={tab !== "clientes"}>{visited.clientes && <ClientsTab />}</div>
          {isAdmin && (
            <div role="tabpanel" id="panel-caixa" aria-labelledby="tab-caixa" hidden={tab !== "caixa"}>{visited.caixa && <FinanceTab />}</div>
          )}
          {isAdmin && (
            <div role="tabpanel" id="panel-catalogo" aria-labelledby="tab-catalogo" hidden={tab !== "catalogo"}>{visited.catalogo && <CatalogTab />}</div>
          )}
          {isAdmin && (
            <div role="tabpanel" id="panel-equipe" aria-labelledby="tab-equipe" hidden={tab !== "equipe"}>{visited.equipe && <TeamTab />}</div>
          )}
        </main>
      </div>

      {/* Bottom Navigation no Mobile */}
      <div
        role="tablist"
        aria-label="Seções"
        className="fixed inset-x-0 bottom-0 z-40 flex snap-x snap-proximity overflow-x-auto overscroll-x-contain border-t border-line bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md [-ms-overflow-style:none] [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t, i) => {
          const active = tab === t.id;
          const badge = badgeFor(t.id);
          return (
            <button
              key={t.id}
              ref={(el) => { refs.current[t.id] = el; }}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={(e) => {
                select(t.id);
                e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
              }}
              onKeyDown={(e) => onKey(e, i)}
              className={`relative flex min-h-16 w-[72px] shrink-0 snap-center flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium leading-tight whitespace-nowrap transition ${
                active ? "text-accent" : "text-mute hover:text-ink"
              }`}
            >
              <span
                aria-hidden
                className={`h-0.5 w-8 rounded-full transition-opacity ${active ? "bg-[var(--accent)] opacity-100" : "opacity-0"}`}
              />
              <span className={`relative rounded-xl px-2.5 py-1 transition ${active ? "bg-[var(--accent)] text-white shadow-sm" : ""}`}>
                <TabIcon id={t.id} />
                {badge > 0 && (
                  <span
                    aria-hidden
                    className={`absolute -top-0.5 right-0.5 h-2 w-2 rounded-full ${
                      t.id === "crm" ? "bg-[var(--neg)]" : "bg-[var(--accent)]"
                    }`}
                  />
                )}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
