import type { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import type { ServiceCategory } from "../types";
import { submitWorkerForm } from "./worker-drafts.controller";

const CONTRACTOR_FIELDS = "id, nome, email, telefone, cidade, criado_em";
const WORKER_FIELDS = "id, nome, email, telefone, cidade, criado_em, categorias, bio, prefere_whatsapp";

// RF01 — Cadastro de Usuários
// O cadastro de e-mail/senha acontece direto no Supabase Auth, chamado pelo
// próprio front-end (web/mobile). Depois disso, o cliente chama este
// endpoint UMA vez pra criar a linha de perfil (worker ou contractor)
// vinculada ao id do usuário que acabou de se cadastrar.

const CATEGORIAS_VALIDAS: ServiceCategory[] = ["manutencao_residencial", "servicos_domesticos"];

// Confere os campos do corpo da requisição "na mão", sem biblioteca de
// validação. Devolve uma mensagem de erro (string) se algo estiver
// errado, ou null se estiver tudo certo.
function validarCadastro(body: any): string | null {
  if (body.role !== "trabalhador" && body.role !== "contratante") {
    return "role precisa ser 'trabalhador' ou 'contratante'.";
  }
  if (typeof body.nome !== "string" || body.nome.trim().length < 2) {
    return "Informe um nome válido.";
  }
  if (typeof body.telefone !== "string" || body.telefone.trim().length < 8) {
    return "Informe um telefone válido.";
  }

  if (body.role === "trabalhador") {
    if (!Array.isArray(body.categorias) || body.categorias.length === 0) {
      return "Selecione ao menos uma categoria de atendimento.";
    }
    const categoriaInvalida = body.categorias.some((c: unknown) => !CATEGORIAS_VALIDAS.includes(c as ServiceCategory));
    if (categoriaInvalida) {
      return "Categoria de atendimento inválida.";
    }
  }

  return null;
}

export async function createProfile(req: Request, res: Response, next: NextFunction) {
  try {
    // O middleware requireAuth já garantiu que existe um usuário logado e
    // preencheu req.user — esse cast só avisa o TypeScript disso.
    const user = (req as AuthenticatedRequest).user;

    if (req.body?.role === "trabalhador" && req.body.draft_version !== undefined) {
      const profile = await submitWorkerForm(req, false);
      return res.status(201).set("Cache-Control", "no-store").json(profile);
    }

    const erro = validarCadastro(req.body);
    if (erro) throw new HttpError(400, erro);

    const { role, nome, telefone, categorias, bio } = req.body;
    const cidade = req.body.cidade || "Morro Agudo - SP";
    const table = role === "trabalhador" ? "workers" : "contractors";

    const perfis = await Promise.all([
      supabase.from("workers").select("id").eq("id", user.id).maybeSingle(),
      supabase.from("contractors").select("id").eq("id", user.id).maybeSingle(),
    ]);
    if (perfis.some(p => p.error)) throw new HttpError(503, "Não foi possível consultar seu perfil.");
    if (perfis.some(p => p.data)) throw new HttpError(409, "Você já possui um perfil. Entre novamente para continuar.");

    const { data, error } = await supabase
      .from(table)
      .insert({
        id: user.id,
        email: user.email,
        nome,
        telefone,
        cidade,
        ...(role === "trabalhador" ? { categorias, bio: bio ?? null } : {}),
      })
      .select(role === "trabalhador" ? WORKER_FIELDS : CONTRACTOR_FIELDS)
      .single();

    if (error?.code === "23505") throw new HttpError(409, "Você já possui um perfil. Entre novamente para continuar.");
    if (error) throw new HttpError(400, error.message);

    return res.status(201).json({ ...(data as unknown as Record<string, unknown>), role });
  } catch (err) {
    next(err);
  }
}

export async function getMyProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const [worker, contractor] = await Promise.all([
      supabase.from("workers").select(WORKER_FIELDS).eq("id", user.id).maybeSingle(),
      supabase.from("contractors").select(CONTRACTOR_FIELDS).eq("id", user.id).maybeSingle(),
    ]);

    if (worker.error || contractor.error) throw new HttpError(503, "Não foi possível consultar seu perfil. Tente novamente.");
    if (worker.data) return res.json({ ...worker.data, role: "trabalhador" });
    if (contractor.data) return res.json({ ...contractor.data, role: "contratante" });

    throw new HttpError(404, "Perfil ainda não criado. Chame POST /api/users/profile primeiro.");
  } catch (err) {
    next(err);
  }
}
