import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory } from "../types";

export const CATEGORIAS_VALIDAS: ServiceCategory[] = ["manutencao_residencial", "servicos_domesticos"];

// Confere categorias + áreas de serviço do trabalhador. Devolve o erro por campo
// (ou null) e as listas limpas (sem duplicatas) para gravar no banco.
export function validarAreasTrabalhador(
  categoriasBrutas: unknown,
  subcategoriasBrutas: unknown
): { erros: { categorias?: string; subcategorias?: string }; categorias: ServiceCategory[]; subcategorias: string[] } {
  const erros: { categorias?: string; subcategorias?: string } = {};
  let categorias: ServiceCategory[] = [];
  let subcategorias: string[] = [];

  if (!Array.isArray(categoriasBrutas) || categoriasBrutas.length === 0) {
    erros.categorias = "Marque pelo menos um tipo de trabalho que você faz.";
  } else if (categoriasBrutas.some((c) => !CATEGORIAS_VALIDAS.includes(c as ServiceCategory))) {
    erros.categorias = "Tipo de trabalho inválido.";
  } else {
    categorias = [...new Set(categoriasBrutas as ServiceCategory[])];
  }

  if (!Array.isArray(subcategoriasBrutas) || subcategoriasBrutas.length === 0) {
    erros.subcategorias = "Escolha pelo menos uma área de serviço.";
  } else if (subcategoriasBrutas.some((s) => typeof s !== "string")) {
    erros.subcategorias = "Área de serviço inválida.";
  } else {
    subcategorias = [...new Set(subcategoriasBrutas as string[])];
    const permitidas = categorias.flatMap((c) => SUBCATEGORIAS_POR_CATEGORIA[c]);
    if (!erros.categorias && subcategorias.some((s) => !permitidas.includes(s))) {
      erros.subcategorias = "Escolha áreas de serviço que pertençam aos tipos de trabalho marcados.";
    } else if (!erros.categorias) {
      const semArea = categorias.find((c) => !SUBCATEGORIAS_POR_CATEGORIA[c].some((s) => subcategorias.includes(s)));
      if (semArea) {
        erros.subcategorias =
          semArea === "manutencao_residencial"
            ? "Escolha pelo menos uma área em Manutenção residencial."
            : "Escolha pelo menos uma área em Serviços domésticos.";
      }
    }
  }

  return { erros, categorias, subcategorias };
}

export interface RequisitosSenha {
  minimo6: boolean;
  maiuscula: boolean;
  minuscula: boolean;
  numeroOuSimbolo: boolean;
}

export type ResultadoValidacao = {
  errors: Record<string, string>;
  telefoneLimpo: string;
  categorias: ServiceCategory[];
  subcategorias: string[];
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

  let categorias: ServiceCategory[] = [];
  let subcategorias: string[] = [];
  if (body.role === "trabalhador") {
    const areas = validarAreasTrabalhador(body.categorias, body.subcategorias);
    Object.assign(errors, areas.erros);
    categorias = areas.categorias;
    subcategorias = areas.subcategorias;

    if (body.bio !== undefined && body.bio !== null && (typeof body.bio !== "string" || body.bio.length > 500)) {
      errors.bio = "A descrição pode ter no máximo 500 caracteres.";
    }
  }

  return {
    errors,
    telefoneLimpo: telefone.valido ? telefone.telefone : "",
    categorias,
    subcategorias,
  };
}

export function validarDadosCadastroCompleto(body: Record<string, unknown>): ResultadoValidacao {
  const { errors, telefoneLimpo, categorias, subcategorias } = validarDadosPerfil(body);

  const erroEmail = validarEmail(body.email);
  if (erroEmail) {
    errors.email = erroEmail;
  }

  const erroSenha = validarSenha(body.senha);
  if (erroSenha) {
    errors.senha = erroSenha;
  }

  return { errors, telefoneLimpo, categorias, subcategorias };
}
