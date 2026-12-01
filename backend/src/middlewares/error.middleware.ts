import type { NextFunction, Request, Response } from "express";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>
  ) {
    super(message);
  }
}

export function erroBanco(error: { code: string }) {
  if (error.code === "23505") return new HttpError(409, "Registro já existente.");
  return new HttpError(503, "Não foi possível concluir a operação.");
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.fields ? { fields: err.fields } : {}),
    });
  }

  const tipo = typeof err === "object" && err !== null && "type" in err ? err.type : undefined;
  if (tipo === "entity.parse.failed") return res.status(400).json({ error: "JSON inválido." });
  if (tipo === "entity.too.large") return res.status(413).json({ error: "Corpo muito grande." });
  console.error({ evento: "erro_interno", metodo: req.method });
  return res.status(500).json({ error: "Erro interno do servidor." });
}
