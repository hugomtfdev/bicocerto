import type { ServiceCategory } from "../types";

export const CATEGORIAS_VALIDAS: ServiceCategory[] = ["manutencao_residencial", "servicos_domesticos"];

export interface RequisitosSenha {
  minimo6: boolean;
  maiuscula: boolean;
  minuscula: boolean;
  numeroOuSimbolo: boolean;
}

export type ResultadoValidacao = {
  errors: Record<string, string>;
  telefoneLimpo: string;
};

export function limparTelefone(valor: string): string {
  return valor.replace(/[^0-9]/g, "");
}

export function validarTelefone(valor: unknown): { valido: true; telefone: string } | { valido: false; erro: string } {
  if (typeof valor !== "string" || limparTelefone(valor).length === 0) {
    return { valido: false, erro: "Informe seu telefone com DDD." };
  }
  if (!/^[0-9()\s-]+$/.test(valor)) {
    return { valido: false, erro: "O telefone deve conter apenas números (0 a 9)." };
  }
  const limpo = limparTelefone(valor);
  if (limpo.length !== 11) {
    return { valido: false, erro: "Informe o telefone completo com DDD e 9 dígitos (11 números)." };
  }
  return { valido: true, telefone: limpo };
}

export function avaliarRequisitosSenha(senha: string): RequisitosSenha {
  return {
    minimo6: senha.length >= 6,
    maiuscula: /[A-Z]/.test(senha),
    minuscula: /[a-z]/.test(senha),
    numeroOuSimbolo: /[0-9]|[^\p{L}\p{N}\s]/u.test(senha),
  };
}

export function validarSenha(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.length === 0) {
    return "Informe uma senha.";
  }
  const req = avaliarRequisitosSenha(valor);
  if (!req.minimo6 || !req.maiuscula || !req.minuscula || !req.numeroOuSimbolo) {
    return "A senha precisa ter no mínimo 6 caracteres, com letra maiúscula, minúscula e número ou símbolo.";
  }
  return null;
}

export function validarEmail(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    return "Informe seu e-mail.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim())) {
    return "Informe um e-mail válido (ex.: nome@exemplo.com).";
  }
  return null;
}

export function validarDadosPerfil(body: Record<string, unknown>): ResultadoValidacao {
  const errors: Record<string, string> = {};

  if (body.role !== "trabalhador" && body.role !== "contratante") {
    errors.role = "role precisa ser 'trabalhador' ou 'contratante'.";
  }

  if (typeof body.nome !== "string" || body.nome.trim().length < 2) {
    errors.nome = "Informe seu nome completo (pelo menos 2 letras).";
  }

  const telefone = validarTelefone(body.telefone);
  if (!telefone.valido) {
    errors.telefone = telefone.erro;
  }

  if (body.role === "trabalhador") {
    if (!Array.isArray(body.categorias) || body.categorias.length === 0) {
      errors.categorias = "Marque pelo menos uma categoria que você atende.";
    } else if (body.categorias.some((c: unknown) => !CATEGORIAS_VALIDAS.includes(c as ServiceCategory))) {
      errors.categorias = "Categoria de atendimento inválida.";
    }

    if (body.bio !== undefined && body.bio !== null && (typeof body.bio !== "string" || body.bio.length > 500)) {
      errors.bio = "A descrição pode ter no máximo 500 caracteres.";
    }
  }

  return {
    errors,
    telefoneLimpo: telefone.valido ? telefone.telefone : "",
  };
}

export function validarDadosCadastroCompleto(body: Record<string, unknown>): ResultadoValidacao {
  const { errors, telefoneLimpo } = validarDadosPerfil(body);

  const erroEmail = validarEmail(body.email);
  if (erroEmail) {
    errors.email = erroEmail;
  }

  const erroSenha = validarSenha(body.senha);
  if (erroSenha) {
    errors.senha = erroSenha;
  }

  return { errors, telefoneLimpo };
}
