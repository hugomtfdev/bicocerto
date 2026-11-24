import type { NextFunction, Request, Response } from "express";
import { supabase } from "../config/supabase";

// Os clientes (web/mobile) fazem login direto no Supabase Auth e enviam
// o access_token no header Authorization. Este middleware confere esse
// token e guarda o usuário logado em `req.user`.
//
// Em vez de usar um recurso avançado do TypeScript pra "adicionar" o campo
// `user` ao tipo Request do Express, criamos aqui um tipo simples que já
// inclui esse campo, e usamos ele nos controllers que precisam de login.
export interface AuthenticatedRequest extends Request {
  user: { id: string; email: string | undefined };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization; // formato esperado: "Bearer <token>"
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;

  if (!token) {
    return res.status(401).json({ error: "Token de autenticação ausente." });
  }

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({ error: "Token inválido ou expirado." });
  }

  (req as AuthenticatedRequest).user = { id: data.user.id, email: data.user.email };
  next();
}
