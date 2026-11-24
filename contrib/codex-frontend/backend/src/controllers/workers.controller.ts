import type { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory } from "../types";

// Perfil do trabalhador + "cardápio" de serviços (RF01 aprofundado).
// IMPORTANTE: nenhuma resposta daqui devolve e-mail nem telefone — o
// contato só é combinado no chat, depois que o trabalhador aceita.

// Colunas que podem ser mostradas publicamente.
const COLUNAS_PUBLICAS = "id, nome, cidade, categorias, bio, criado_em";

// Calcula a nota média (ex.: 4.5) a partir de uma lista de avaliações.
// Se ainda não há avaliações, devolve null.
function calcularMedia(notas: number[]): number | null {
  if (notas.length === 0) return null;
  const soma = notas.reduce((total, nota) => total + nota, 0);
  return Math.round((soma / notas.length) * 10) / 10; // 1 casa decimal
}

// GET /api/workers?categoria=...
// O contratante busca trabalhadores. O filtro por categoria é opcional.
export async function listWorkers(req: Request, res: Response, next: NextFunction) {
  try {
    const categoria = req.query.categoria;

    let consulta = supabase.from("workers").select(COLUNAS_PUBLICAS).order("criado_em", { ascending: false });

    if (typeof categoria === "string" && categoria !== "") {
      if (!Object.keys(SUBCATEGORIAS_POR_CATEGORIA).includes(categoria)) {
        throw new HttpError(400, "Categoria inválida.");
      }
      // "contains" no array: trabalhadores cujo array `categorias` inclui essa categoria
      consulta = consulta.contains("categorias", [categoria]);
    }

    const { data: workers, error } = await consulta;
    if (error) throw new HttpError(400, error.message);

    // Busca as notas de todos os trabalhadores da lista numa consulta só
    const ids = (workers ?? []).map((w) => w.id);
    const { data: avaliacoes } = ids.length
      ? await supabase.from("reviews").select("trabalhador_id, nota").in("trabalhador_id", ids)
      : { data: [] };

    const resultado = (workers ?? []).map((w) => {
      const notas = (avaliacoes ?? []).filter((a) => a.trabalhador_id === w.id).map((a) => a.nota);
      return { ...w, nota_media: calcularMedia(notas), total_avaliacoes: notas.length };
    });

    return res.json(resultado);
  } catch (err) {
    next(err);
  }
}

// GET /api/workers/:id
// Perfil público: dados básicos + serviços do cardápio + avaliações.
export async function getWorker(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const { data: worker } = await supabase.from("workers").select(COLUNAS_PUBLICAS).eq("id", id).maybeSingle();
    if (!worker) throw new HttpError(404, "Trabalhador não encontrado.");

    const [servicos, avaliacoes] = await Promise.all([
      supabase.from("worker_services").select("*").eq("trabalhador_id", id).order("criado_em", { ascending: true }),
      supabase.from("reviews").select("nota, comentario, criado_em").eq("trabalhador_id", id).order("criado_em", { ascending: false }),
    ]);

    const listaAvaliacoes = avaliacoes.data ?? [];

    return res.json({
      ...worker,
      servicos: servicos.data ?? [],
      avaliacoes: listaAvaliacoes,
      nota_media: calcularMedia(listaAvaliacoes.map((a) => a.nota)),
      total_avaliacoes: listaAvaliacoes.length,
    });
  } catch (err) {
    next(err);
  }
}

// Garante que quem está logado é um trabalhador. Usado nas rotas "/me".
async function exigirTrabalhador(userId: string) {
  const { data: worker } = await supabase.from("workers").select("id").eq("id", userId).maybeSingle();
  if (!worker) {
    throw new HttpError(403, "Apenas trabalhadores podem fazer isso.");
  }
}

// PUT /api/workers/me
// O trabalhador edita a própria bio e as categorias que atende.
export async function updateMyWorkerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    await exigirTrabalhador(user.id);

    const { bio, categorias } = req.body;

    // Só mexemos no que foi enviado
    const mudancas: { bio?: string | null; categorias?: ServiceCategory[] } = {};

    if (bio !== undefined) {
      if (bio !== null && (typeof bio !== "string" || bio.length > 500)) {
        throw new HttpError(400, "A descrição pode ter no máximo 500 caracteres.");
      }
      mudancas.bio = bio === null || bio.trim() === "" ? null : bio.trim();
    }

    if (categorias !== undefined) {
      const validas = Object.keys(SUBCATEGORIAS_POR_CATEGORIA);
      if (!Array.isArray(categorias) || categorias.length === 0 || categorias.some((c: unknown) => !validas.includes(c as string))) {
        throw new HttpError(400, "Selecione ao menos uma categoria válida.");
      }
      mudancas.categorias = categorias;
    }

    if (Object.keys(mudancas).length === 0) {
      throw new HttpError(400, "Envie 'bio' e/ou 'categorias' para atualizar.");
    }

    const { data, error } = await supabase
      .from("workers")
      .update(mudancas)
      .eq("id", user.id)
      .select(COLUNAS_PUBLICAS)
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

// POST /api/workers/me/services
// O trabalhador adiciona um serviço ao seu cardápio (sem preço, só o que faz).
export async function addMyService(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    await exigirTrabalhador(user.id);

    const { categoria, subcategoria, titulo, descricao } = req.body;

    if (!Object.keys(SUBCATEGORIAS_POR_CATEGORIA).includes(categoria)) {
      throw new HttpError(400, "Categoria inválida.");
    }
    if (!SUBCATEGORIAS_POR_CATEGORIA[categoria as ServiceCategory].includes(subcategoria)) {
      throw new HttpError(400, "Subcategoria não pertence à categoria informada.");
    }
    if (typeof titulo !== "string" || titulo.trim().length < 3 || titulo.length > 80) {
      throw new HttpError(400, "O nome do serviço precisa ter entre 3 e 80 caracteres.");
    }
    if (descricao !== undefined && descricao !== null && (typeof descricao !== "string" || descricao.length > 300)) {
      throw new HttpError(400, "A descrição do serviço pode ter no máximo 300 caracteres.");
    }

    const { data, error } = await supabase
      .from("worker_services")
      .insert({
        trabalhador_id: user.id,
        categoria,
        subcategoria,
        titulo: titulo.trim(),
        descricao: descricao ? descricao.trim() : null,
      })
      .select()
      .single();

    if (error) throw new HttpError(400, error.message);
    return res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

// DELETE /api/workers/me/services/:id
// O trabalhador remove um serviço do próprio cardápio.
export async function deleteMyService(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;
    await exigirTrabalhador(user.id);

    const { id } = req.params;

    // O .eq("trabalhador_id", user.id) garante que ele só apaga serviço dele mesmo
    const { data, error } = await supabase
      .from("worker_services")
      .delete()
      .eq("id", id)
      .eq("trabalhador_id", user.id)
      .select()
      .maybeSingle();

    if (error) throw new HttpError(400, error.message);
    if (!data) throw new HttpError(404, "Serviço não encontrado.");

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
}
