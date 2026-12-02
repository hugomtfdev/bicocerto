import { limparTelefone } from "@bicocerto/cadastro";
import { HttpError } from "../middlewares/error.middleware";

const TIPOS_CONTATO = ["whatsapp", "instagram", "facebook"] as const;
type TipoContato = typeof TIPOS_CONTATO[number];
type Contato = { valor: string | null; publico: boolean };
type ColunasContato = Partial<Record<`contato_${TipoContato}`, Contato | null>>;

export const COLUNAS_CONTATO = "contato_whatsapp, contato_instagram, contato_facebook";

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function ehContato(contato: unknown): contato is Contato {
  return ehRegistro(contato) && typeof contato.publico === "boolean" &&
    (contato.valor === null || (typeof contato.valor === "string" && contato.valor.length <= 300));
}

export function validarRevisaoContatos(revisao: unknown) {
  if (!ehRegistro(revisao)) throw new HttpError(400, "Não foi possível conferir os contatos salvos.");
  return TIPOS_CONTATO.map((tipo) => {
    const contato = revisao[tipo];
    if (contato !== null && !ehContato(contato)) {
      throw new HttpError(400, "Não foi possível conferir os contatos salvos.");
    }
    return { coluna: `contato_${tipo}` as const, contato };
  });
}

function normalizarNumero(valor: string): string | null {
  if (!/^\+?[\d() .-]+$/.test(valor)) return null;
  const digitos = limparTelefone(valor);
  const comPais = valor.startsWith("+") || digitos.length > 11;
  if (comPais && !digitos.startsWith("55")) return null;
  const numero = comPais ? digitos.slice(2) : digitos;
  return /^[1-9]\d{9,10}$/.test(numero) ? numero : null;
}

function normalizarRede(entrada: string, rede: "instagram" | "facebook"): string | null {
  const url = URL.parse(entrada);
  const dominio = `${rede}.com`;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const hosts = rede === "instagram" ? [dominio, `www.${dominio}`] : [dominio, `www.${dominio}`, `m.${dominio}`, `web.${dominio}`];
  if (!hosts.includes(url.hostname)) return null;

  const caminho = url.pathname.replace(/\/$/, "");
  const base = `https://www.${dominio}`;
  if (rede === "instagram") {
    return /^\/[a-z0-9_.]{1,30}$/i.test(caminho) ? `${base}${caminho}/` : null;
  }
  if (caminho === "/profile.php") {
    const id = url.searchParams.get("id");
    return id && /^\d+$/.test(id) ? `${base}/profile.php?id=${id}` : null;
  }
  return /^\/(?:[a-z0-9.]+|people\/[a-z0-9._%-]+\/\d+)$/i.test(caminho) ? `${base}${caminho}` : null;
}

export function validarContatos(contatos: unknown): ColunasContato {
  if (!ehRegistro(contatos) || Object.keys(contatos).length === 0 ||
    Object.keys(contatos).some((tipo) => !TIPOS_CONTATO.some((aceito) => aceito === tipo))) {
    throw new HttpError(400, "Informe pelo menos um contato válido.");
  }

  const mudancas: ColunasContato = {};
  const erros: Partial<Record<TipoContato, string>> = {};

  for (const tipo of TIPOS_CONTATO) {
    if (!Object.prototype.hasOwnProperty.call(contatos, tipo)) continue;
    const contato = contatos[tipo];
    if (!ehContato(contato)) {
      erros[tipo] = "Informe um contato válido e escolha sua visibilidade.";
      continue;
    }

    const entrada = contato.valor?.trim();
    let valor = null;
    if (entrada) {
      valor = tipo === "whatsapp" ? normalizarNumero(entrada) : normalizarRede(entrada, tipo);
      if (!valor) {
        erros[tipo] = tipo === "whatsapp" ? "Informe um número brasileiro com DDD." : "Informe o link HTTPS do seu perfil.";
        continue;
      }
    } else if (contato.publico) {
      erros[tipo] = "Preencha este contato antes de publicar.";
      continue;
    }
    mudancas[`contato_${tipo}`] = { valor, publico: contato.publico };
  }

  const mensagem = Object.values(erros)[0];
  if (mensagem) throw new HttpError(400, mensagem, erros);
  return mudancas;
}

export function contatosPublicos(dados: ColunasContato) {
  const contatos: Partial<Record<TipoContato, string>> = {};
  for (const tipo of TIPOS_CONTATO) {
    const contato = dados[`contato_${tipo}`];
    if (contato?.publico === true && contato.valor) contatos[tipo] = contato.valor;
  }
  return contatos;
}
