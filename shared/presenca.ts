const INTERVALO_MS = 30_000;

export interface Presenca {
  ultimo_sinal_em: string;
  online_por_ms: number;
}

export function manterPresenca(
  observarSessao: (aoMudar: (usuarioId: string | null) => void) => () => void,
  enviar: (signal: AbortSignal) => PromiseLike<unknown>,
): () => void {
  let usuarioId: string | null = null;
  let inicio: ReturnType<typeof setTimeout> | undefined;
  let intervalo: ReturnType<typeof setInterval> | undefined;
  let requisicao: AbortController | undefined;

  function parar() {
    clearTimeout(inicio);
    clearInterval(intervalo);
    requisicao?.abort();
  }

  async function enviarSinal() {
    requisicao?.abort();
    requisicao = new AbortController();
    try {
      await enviar(requisicao.signal);
    } catch {
      // O próximo sinal tenta de novo após uma falha de rede.
    }
  }

  const cancelarObservacao = observarSessao((id) => {
    if (id === usuarioId) return;
    usuarioId = id;
    parar();
    if (id === null) return;
    // Executa a RPC depois do callback de autenticação do Supabase.
    inicio = setTimeout(enviarSinal, 0);
    intervalo = setInterval(enviarSinal, INTERVALO_MS);
  });
  return () => {
    cancelarObservacao();
    parar();
  };
}

function textoUltimoSinal(instante: string): string {
  const data = new Date(instante);
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return data.toDateString() === new Date().toDateString()
    ? `Visto por último às ${hora}`
    : `Visto por último em ${data.toLocaleDateString("pt-BR")} às ${hora}`;
}

export function acompanharPresenca(
  consultar: (signal: AbortSignal) => Promise<Presenca | null>,
  atualizar: (texto: string | null) => void,
): () => void {
  let requisicao: AbortController | undefined;
  let expiracao: ReturnType<typeof setTimeout> | undefined;

  async function consultarAgora() {
    requisicao?.abort();
    const controller = new AbortController();
    requisicao = controller;
    const inicio = performance.now();
    try {
      const presenca = await consultar(controller.signal);
      if (controller.signal.aborted) return;
      clearTimeout(expiracao);
      if (!presenca) {
        atualizar(null);
        return;
      }
      const mostrarUltimoSinal = () => atualizar(textoUltimoSinal(presenca.ultimo_sinal_em));
      const restante = presenca.online_por_ms - (performance.now() - inicio);
      if (restante > 0) {
        atualizar("Online");
        expiracao = setTimeout(mostrarUltimoSinal, restante);
      } else {
        mostrarUltimoSinal();
      }
    } catch (erro) {
      if (!controller.signal.aborted && erro instanceof Error && "status" in erro &&
          typeof erro.status === "number" && [401, 403, 404, 409].includes(erro.status)) {
        clearTimeout(expiracao);
        atualizar(null);
      }
    }
  }

  void consultarAgora();
  const intervalo = setInterval(consultarAgora, INTERVALO_MS);
  return () => {
    clearInterval(intervalo);
    clearTimeout(expiracao);
    requisicao?.abort();
  };
}
