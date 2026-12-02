import type { Request, Response, NextFunction } from "express";
import { clienteDoUsuario, supabase } from "../config/supabase";
import { erroBanco, HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";

// RF04 — Chat da solicitação
// Cada solicitação tem a sua conversa. Só o contratante e o trabalhador
// daquela solicitação podem ler e escrever, e só depois que o trabalhador
// aceitar (nos status abaixo).
const STATUS_COM_CHAT = ["aceito", "em_andamento", "concluido"];
const PRESENCA_VALIDADE_MS = 75_000;

// Confere se a solicitação existe, se o usuário participa dela e se o chat
// já está liberado. Se algo estiver errado, lança o erro certo.
async function conferirAcessoAoChat(solicitacaoId: string, userId: string) {
  const { data: solicitacao, error } = await supabase
    .from("service_requests")
    .select("id, contratante_id, trabalhador_id, status")
    .eq("id", solicitacaoId)
    .maybeSingle();

  if (error && error.code !== "22P02") throw erroBanco(error);
  if (!solicitacao) throw new HttpError(404, "Solicitação não encontrada.");

  const participa = solicitacao.contratante_id === userId || solicitacao.trabalhador_id === userId;
  if (!participa) throw new HttpError(403, "Você não participa desta solicitação.");

  if (!STATUS_COM_CHAT.includes(solicitacao.status)) {
    throw new HttpError(409, "A conversa só fica disponível depois que o trabalhador aceitar.");
  }
  return solicitacao;
}

export async function getChatPresence(req: Request, res: Response, next: NextFunction) {
  try {
    const { user } = req as AuthenticatedRequest;
    const pedido = await conferirAcessoAoChat(req.params.id, user.id);
    const outroId = pedido.contratante_id === user.id ? pedido.trabalhador_id : pedido.contratante_id;
    const { data, error } = await supabase.from("user_presence")
      .select("ultimo_sinal_em")
      .eq("user_id", outroId)
      .maybeSingle();

    if (error) throw erroBanco(error);
    if (!data) return res.json(null);
    const expiraEm = Date.parse(data.ultimo_sinal_em) + PRESENCA_VALIDADE_MS;
    return res.json({
      ultimo_sinal_em: data.ultimo_sinal_em,
      online_por_ms: Math.max(0, Math.min(PRESENCA_VALIDADE_MS, expiraEm - Date.now())),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/service-requests/:id/messages
// Devolve as mensagens em ordem. Com ?depois_de=<criado_em da última mensagem
// que a tela já tem>, devolve só as mais novas (a tela usa isso pra buscar
// novidades a cada poucos segundos sem baixar tudo de novo).
export async function listMessages(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    const { id } = req.params;

    await conferirAcessoAoChat(id, user.id);

    let consulta = clienteDoUsuario(req.headers.authorization!)
      .from("messages")
      .select("*")
      .eq("solicitacao_id", id)
      .order("criado_em", { ascending: true });

    const depoisDe = req.query.depois_de;
    if (typeof depoisDe === "string" && depoisDe !== "") {
      consulta = consulta.gt("criado_em", depoisDe);
    }

    const { data, error } = await consulta;
    if (error) throw erroBanco(error);

    return res.json(data ?? []);
  } catch (err) {
    next(err);
  }
}

// POST /api/service-requests/:id/messages
export async function createMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    const { id } = req.params;

    await conferirAcessoAoChat(id, user.id);

    const { texto } = req.body;
    if (typeof texto !== "string" || texto.trim().length === 0) {
      throw new HttpError(400, "Escreva uma mensagem.");
    }
    if (texto.length > 1000) {
      throw new HttpError(400, "A mensagem pode ter no máximo 1000 caracteres.");
    }

    const { data, error } = await supabase
      .from("messages")
      .insert({ solicitacao_id: id, autor_id: user.id, texto: texto.trim() })
      .select()
      .single();

    if (error) throw erroBanco(error);
    return res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}
