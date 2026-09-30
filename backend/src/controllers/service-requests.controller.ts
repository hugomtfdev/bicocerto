import type { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory, type ServiceRequestStatus } from "../types";

// RF02 — Solicitação de Atendimento
// O contratante escolhe categoria + subcategoria e descreve a demanda.
function validarNovaSolicitacao(body: any): string | null {
  const categoriasValidas = Object.keys(SUBCATEGORIAS_POR_CATEGORIA);
  if (!categoriasValidas.includes(body.categoria)) {
    return "Categoria inválida.";
  }

  const subcategoriasValidas = SUBCATEGORIAS_POR_CATEGORIA[body.categoria as ServiceCategory];
  if (!subcategoriasValidas.includes(body.subcategoria)) {
    return "Subcategoria não pertence à categoria informada.";
  }

  if (typeof body.descricao !== "string" || body.descricao.trim().length < 10) {
    return "Descreva a demanda com pelo menos 10 caracteres.";
  }

  return null;
}

export async function createServiceRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const erro = validarNovaSolicitacao(req.body);
    if (erro) throw new HttpError(400, erro);

    // Só contratantes podem abrir solicitação.
    const { data: contractor } = await supabase
      .from("contractors")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!contractor) {
      throw new HttpError(403, "Apenas contratantes podem criar solicitações de atendimento.");
    }

    const { categoria, subcategoria, descricao } = req.body;

    const { data, error } = await supabase
      .from("service_requests")
      .insert({
        contratante_id: user.id,
        categoria,
        subcategoria,
        descricao,
        status: "pendente",
      })
      .select()
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

// RF02 (parte do contratante) — acompanhar as próprias solicitações.
export async function listMyRequestsAsContractor(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const { data, error } = await supabase
      .from("service_requests")
      .select("*")
      .eq("contratante_id", user.id)
      .order("criado_em", { ascending: false });

    if (error) throw new HttpError(400, error.message);
    return res.json(data ?? []);
  } catch (err) {
    next(err);
  }
}

// RF03 — Painel do Trabalhador
// Lista solicitações pendentes nas categorias do trabalhador, e as que
// já estão com ele (aceitas/em andamento/concluídas).
export async function listRequestsForWorker(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const { data: worker } = await supabase
      .from("workers")
      .select("id, categorias")
      .eq("id", user.id)
      .maybeSingle();

    if (!worker) {
      throw new HttpError(403, "Apenas trabalhadores têm painel de solicitações.");
    }

    const categorias: string[] = worker.categorias ?? [];
    // Se o trabalhador não tiver categoria cadastrada, só mostramos as que
    // já são dele — evita montar um filtro "IN ()" vazio, que o Supabase rejeita.
    const filtroCategoria =
      categorias.length > 0
        ? `,and(status.eq.pendente,categoria.in.(${categorias.join(",")}))`
        : "";

    const { data, error } = await supabase
      .from("service_requests")
      .select("*")
      .or(`trabalhador_id.eq.${worker.id}${filtroCategoria}`)
      .order("criado_em", { ascending: false });

    if (error) throw new HttpError(400, error.message);
    return res.json(data ?? []);
  } catch (err) {
    next(err);
  }
}

// RF03 — trabalhador aceita, inicia ou conclui uma solicitação.
const STATUS_VALIDOS: ServiceRequestStatus[] = ["aceito", "em_andamento", "concluido"];

export async function updateServiceRequestStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const novoStatus = req.body.status;
    if (!STATUS_VALIDOS.includes(novoStatus)) {
      throw new HttpError(400, "status precisa ser 'aceito', 'em_andamento' ou 'concluido'.");
    }

    const { id } = req.params;
    const { data: existing } = await supabase
      .from("service_requests")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!existing) throw new HttpError(404, "Solicitação não encontrada.");

    // Regra simples de transição: só quem já é o trabalhador responsável
    // (ou ninguém ainda, no caso de "aceito") pode mudar o status.
    if (novoStatus === "aceito") {
      if (existing.trabalhador_id) {
        throw new HttpError(409, "Esta solicitação já foi aceita por outro trabalhador.");
      }
    } else if (existing.trabalhador_id !== user.id) {
      throw new HttpError(403, "Você não é o trabalhador responsável por esta solicitação.");
    }

    const { data, error } = await supabase
      .from("service_requests")
      .update({
        status: novoStatus,
        trabalhador_id: novoStatus === "aceito" ? user.id : existing.trabalhador_id,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.json(data);
  } catch (err) {
    next(err);
  }
}
