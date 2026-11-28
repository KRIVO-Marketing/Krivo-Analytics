// Mantém o Kanban igual para toda a equipe. O canal só avisa "mudou"; os dados vêm sempre da ops-api.
import { useEffect } from "react";
import { getSupabase } from "./auth";
import { fetchTasks } from "./data";

let running: Promise<void> | null = null;
let again = false;

/** Relê as tarefas do servidor. Pedidos feitos durante uma leitura geram mais uma leitura no final. */
export function refreshTasks(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await fetchTasks(true);
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

export function useTasksRealtime() {
  useEffect(() => {
    const sb = getSupabase();
    let channel: ReturnType<typeof sb.channel> | null = null;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Atualização de fundo: falhas são ignoradas, o próximo aviso (ou o botão) tenta de novo.
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refreshTasks().catch(() => {}), 300);
    };

    void sb.auth.getSession().then(({ data }) => {
      if (cancelled || !data.session) return;
      sb.realtime.setAuth(data.session.access_token); // canal privado exige o token do usuário
      channel = sb
        .channel("ops:tasks", { config: { private: true } })
        .on("broadcast", { event: "changed" }, schedule)
        .subscribe((status) => {
          if (status === "SUBSCRIBED") schedule(); // recupera o que mudou enquanto estava desconectado
        });
    });

    // Aba que volta do segundo plano ou rede que retorna podem ter perdido avisos.
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", schedule);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", schedule);
      if (channel) void sb.removeChannel(channel);
    };
  }, []);
}
