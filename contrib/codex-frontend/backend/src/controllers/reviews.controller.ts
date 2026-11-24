import type { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";

// RF05 — Avaliação
// Depois que o serviço está concluído, o contratante dá uma nota de 1 a 5
// (e, se quiser, um comentário) para o trabalhador. Uma avaliação por solicitação.
export async function createReview(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    const { id } = req.params;

    const { data: solicitacao } = await supabase
      .from("service_requests")
      .select("id, contratante_id, trabalhador_id, status")
      .eq("id", id)
      .maybeSingle();

    if (!solicitacao) throw new HttpError(404, "Solicitação não encontrada.");

    // Só o contratante dessa solicitação avalia.
    if (solicitacao.contratante_id !== user.id) {
      throw new HttpError(403, "Apenas o contratante desta solicitação pode avaliar.");
    }

    // Só dá pra avaliar serviço concluído.
    if (solicitacao.status !== "concluido") {
      throw new HttpError(409, "Só é possível avaliar depois que o serviço for concluído.");
    }

    // Validação dos campos
    const { nota, comentario } = req.body;
    if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
      throw new HttpError(400, "A nota precisa ser um número inteiro de 1 a 5.");
    }
    if (comentario !== undefined && comentario !== null && (typeof comentario !== "string" || comentario.length > 300)) {
      throw new HttpError(400, "O comentário pode ter no máximo 300 caracteres.");
    }

    // Uma avaliação só por solicitação.
    const { data: jaAvaliou } = await supabase
      .from("reviews")
      .select("id")
      .eq("solicitacao_id", id)
      .maybeSingle();

    if (jaAvaliou) throw new HttpError(409, "Esta solicitação já foi avaliada.");

    const { data, error } = await supabase
      .from("reviews")
      .insert({
        solicitacao_id: id,
        trabalhador_id: solicitacao.trabalhador_id,
        contratante_id: user.id,
        nota,
        comentario: comentario ? comentario.trim() : null,
      })
      .select()
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}
