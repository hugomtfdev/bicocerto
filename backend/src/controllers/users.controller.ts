import type { Request, Response, NextFunction } from "express";
import { clienteDoUsuario, supabase } from "../config/supabase";
import { erroBanco, HttpError } from "../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { validarDadosCadastroCompleto, validarDadosPerfil } from "../validators/cadastro.validator";

// RF01 — Cadastro de Usuários
// O cadastro de e-mail/senha acontece direto no Supabase Auth, chamado pelo
// próprio front-end (web/mobile) após validação das regras na API. Depois disso,
// o cliente chama POST /api/users/profile UMA vez pra criar a linha de perfil
// (worker ou contractor) vinculada ao id do usuário que acabou de se cadastrar.

export async function validateSignup(req: Request, res: Response, next: NextFunction) {
  try {
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const { errors, telefoneLimpo } = validarDadosCadastroCompleto(body);
    const primeiraMensagem = Object.values(errors)[0];
    if (primeiraMensagem) {
      throw new HttpError(400, primeiraMensagem, errors);
    }

    return res.json({ ok: true, telefone: telefoneLimpo });
  } catch (err) {
    next(err);
  }
}

export async function createProfile(req: Request, res: Response, next: NextFunction) {
  try {
    // O middleware requireAuth já garantiu que existe um usuário logado e
    // preencheu req.user — esse cast só avisa o TypeScript disso.
    const user = (req as AuthenticatedRequest).user;
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;

    const { errors, telefoneLimpo, categorias, subcategorias } = validarDadosPerfil(body);
    const primeiraMensagem = Object.values(errors)[0];
    if (primeiraMensagem) {
      throw new HttpError(400, primeiraMensagem, errors);
    }

    const { role, nome, bio } = req.body;
    const cidade = typeof req.body.cidade === "string" && req.body.cidade.trim() ? req.body.cidade.trim() : "Morro Agudo - SP";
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
        nome: String(nome).trim(),
        telefone: telefoneLimpo,
        cidade,
        ...(role === "trabalhador"
          ? { categorias, subcategorias, bio: typeof bio === "string" && bio.trim() ? bio.trim() : null }
          : {}),
      })
      .select()
      .single();

    if (error) throw erroBanco(error);

    return res.status(201).json({ ...data, role });
  } catch (err) {
    next(err);
  }
}

export async function getMyProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as AuthenticatedRequest).user;

    const privado = clienteDoUsuario(req.headers.authorization!);
    const [worker, contractor] = await Promise.all([
      privado.from("workers").select("*").eq("id", user.id).maybeSingle(),
      privado.from("contractors").select("*").eq("id", user.id).maybeSingle(),
    ]);

    if (worker.error || contractor.error) throw new HttpError(503, "Não foi possível consultar seu perfil. Tente novamente.");
    res.set("Cache-Control", "no-store");
    if (worker.data) return res.json({ ...worker.data, role: "trabalhador" });
    if (contractor.data) return res.json({ ...contractor.data, role: "contratante" });

    throw new HttpError(404, "Perfil ainda não criado. Chame POST /api/users/profile primeiro.");
  } catch (err) {
    next(err);
  }
}
