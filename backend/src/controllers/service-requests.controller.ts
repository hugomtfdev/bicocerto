import type { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory, type ServiceRequestStatus } from "../types";

const DIRECT_FIELDS = "id, contratante_id, trabalhador_id, servico_id, categoria, subcategoria, descricao, status, criado_em, atualizado_em" as const;
const DIRECT_AUTHOR_FIELDS = DIRECT_FIELDS + ", trabalhador:workers(nome), avaliacao:reviews(nota, comentario)";
const DIRECT_WORKER_FIELDS = "id, contratante_id, trabalhador_id, servico_id, categoria, subcategoria, descricao, status, criado_em, atualizado_em, contratante:contractors(nome), servico:worker_services(titulo)" as const;

// RF02 — Solicitação de Atendimento
// O contratante escolhe UM trabalhador e envia a proposta. Ele pode:
//  (a) apontar um serviço do cardápio do trabalhador (servico_id), ou
//  (b) descrever livremente (categoria + subcategoria + descricao).
function validarNovaSolicitacao(body: any): string | null {
  if (typeof body.trabalhador_id !== "string" || body.trabalhador_id === "") {
    return "Escolha um trabalhador para enviar a solicitação.";
  }

  if (typeof body.descricao !== "string" || body.descricao.trim().length < 10) {
    return "Descreva a demanda com pelo menos 10 caracteres.";
  }

  // Se veio servico_id, categoria e subcategoria vêm do serviço (conferido adiante).
  // Se não veio, o contratante precisa informar os dois.
  if (!body.servico_id) {
    const categoriasValidas = Object.keys(SUBCATEGORIAS_POR_CATEGORIA);
    if (!categoriasValidas.includes(body.categoria)) {
      return "Categoria inválida.";
    }
    const subcategoriasValidas = SUBCATEGORIAS_POR_CATEGORIA[body.categoria as ServiceCategory];
    if (!subcategoriasValidas.includes(body.subcategoria)) {
      return "Subcategoria não pertence à categoria informada.";
    }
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

    const { trabalhador_id, servico_id, descricao } = req.body;
    let { categoria, subcategoria } = req.body;

    // O trabalhador escolhido precisa existir.
    const { data: worker } = await supabase
      .from("workers")
      .select("id, categorias")
      .eq("id", trabalhador_id)
      .maybeSingle();

    if (!worker) throw new HttpError(404, "Trabalhador não encontrado.");

    if (servico_id) {
      // O serviço precisa existir E ser do trabalhador escolhido.
      const { data: servico } = await supabase
        .from("worker_services")
        .select("id, categoria, subcategoria")
        .eq("id", servico_id)
        .eq("trabalhador_id", trabalhador_id)
        .maybeSingle();

      if (!servico) throw new HttpError(400, "Este serviço não pertence ao trabalhador escolhido.");

      categoria = servico.categoria;
      subcategoria = servico.subcategoria;
    } else if (!worker.categorias.includes(categoria)) {
      throw new HttpError(400, "Este trabalhador não atende a categoria escolhida.");
    }

    const { data, error } = await supabase
      .from("service_requests")
      .insert({
        contratante_id: user.id,
        trabalhador_id,
        servico_id: servico_id ?? null,
        categoria,
        subcategoria,
        descricao,
        status: "pendente",
      })
      .select(DIRECT_FIELDS)
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

// RF02 (parte do contratante) — acompanhar as próprias solicitações.
// Já traz o nome do trabalhador (trabalhador:workers(nome)) e a avaliação,
// se existir (avaliacao:reviews(nota, comentario)), pra tela mostrar.
export async function listMyRequestsAsContractor(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const { data, error } = await supabase
      .from("service_requests")
      .select(DIRECT_AUTHOR_FIELDS)
      .eq("request_kind", "direct")
      .eq("contratante_id", user.id)
      .order("criado_em", { ascending: false });

    if (error) throw new HttpError(400, error.message);
    return res.json(data ?? []);
  } catch (err) {
    next(err);
  }
}

// RF03 — Painel do Trabalhador
// Lista as propostas enviadas PARA este trabalhador (qualquer status),
// já com o nome do contratante (contratante:contractors(nome)).
export async function listRequestsForWorker(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const { data: worker } = await supabase
      .from("workers")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!worker) {
      throw new HttpError(403, "Apenas trabalhadores têm painel de solicitações.");
    }

    const { data, error } = await supabase
      .from("service_requests")
      .select(DIRECT_WORKER_FIELDS)
      .eq("request_kind", "direct")
      .eq("trabalhador_id", worker.id)
      .order("criado_em", { ascending: false });

    if (error) throw new HttpError(400, error.message);
    const pedidos = data ?? [];
    return res.json([...pedidos.filter(p => p.status === "pendente"), ...pedidos.filter(p => p.status !== "pendente")]);
  } catch (err) {
    next(err);
  }
}

// Mudança de status. Quem pode fazer o quê, e a partir de qual status:
//   trabalhador: pendente -> aceito | recusado
//                aceito -> em_andamento
//                em_andamento -> concluido
//   contratante: pendente | aceito -> cancelado
const STATUS_VALIDOS: ServiceRequestStatus[] = ["aceito", "recusado", "em_andamento", "concluido", "cancelado"];

// Para cada novo status: de quais status atuais dá pra chegar nele.
const STATUS_ANTERIOR_PERMITIDO: Record<string, ServiceRequestStatus[]> = {
  aceito: ["pendente"],
  recusado: ["pendente"],
  em_andamento: ["aceito"],
  concluido: ["em_andamento"],
  cancelado: ["pendente", "aceito"],
};

export async function updateServiceRequestStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const novoStatus = req.body.status;
    if (!STATUS_VALIDOS.includes(novoStatus)) {
      throw new HttpError(400, "status precisa ser 'aceito', 'recusado', 'em_andamento', 'concluido' ou 'cancelado'.");
    }

    const { id } = req.params;
    const { data: existing, error: readError } = await supabase
      .from("service_requests")
      .select(DIRECT_FIELDS)
      .eq("request_kind", "direct")
      .eq("id", id)
      .maybeSingle();

    if (readError) throw new HttpError(503, "Não foi possível consultar a solicitação.");
    if (!existing) throw new HttpError(404, "Solicitação não encontrada.");

    // Quem está tentando mudar? Só as duas pessoas da solicitação podem.
    const ehTrabalhador = existing.trabalhador_id === user.id;
    const ehContratante = existing.contratante_id === user.id;

    if (!ehTrabalhador && !ehContratante) {
      throw new HttpError(403, "Você não participa desta solicitação.");
    }

    // O contratante só pode cancelar; o trabalhador só pode os outros.
    if (novoStatus === "cancelado" && !ehContratante) {
      throw new HttpError(403, "Apenas o contratante pode cancelar a solicitação.");
    }
    if (novoStatus !== "cancelado" && !ehTrabalhador) {
      throw new HttpError(403, "Apenas o trabalhador responsável pode fazer essa mudança.");
    }

    // O status atual precisa permitir esse passo.
    if (!STATUS_ANTERIOR_PERMITIDO[novoStatus].includes(existing.status)) {
      throw new HttpError(409, `Não é possível ir de '${existing.status}' para '${novoStatus}'.`);
    }

    const { data, error } = await supabase
      .from("service_requests")
      .update({
        status: novoStatus,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("request_kind", "direct")
      // Só grava se ninguém mudou o estado desde a leitura acima.
      .eq("status", existing.status)
      .select(DIRECT_FIELDS)
      .maybeSingle();

    if (error) throw new HttpError(400, error.message);
    if (!data) throw new HttpError(409, "O pedido foi atualizado por outra pessoa. Atualize a lista e tente novamente.");
    return res.json(data);
  } catch (err) {
    next(err);
  }
}
