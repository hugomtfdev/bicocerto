import { CATEGORIAS, IDS_CATEGORIAS } from "./categorias";

export interface RequisitosSenha {
  minimo6: boolean;
  maiuscula: boolean;
  minuscula: boolean;
  numeroOuSimbolo: boolean;
}

export type CamposErroCadastro = Partial<Record<"nome" | "telefone" | "email" | "senha" | "categorias" | "subcategorias" | "bio", string>>;

export function limparTelefone(valor: string): string {
  return valor.replace(/[^0-9]/g, "");
}

export function formatarTelefone(valor: string): string {
  const digitos = limparTelefone(valor).slice(0, 11);
  if (digitos.length === 0) return "";
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

export function avaliarRequisitosSenha(senha: string): RequisitosSenha {
  return {
    minimo6: senha.length >= 6,
    maiuscula: /[A-Z]/.test(senha),
    minuscula: /[a-z]/.test(senha),
    numeroOuSimbolo: /[0-9]|[^\p{L}\p{N}\s]/u.test(senha),
  };
}

export function senhaAtendePolitica(senha: string): boolean {
  const req = avaliarRequisitosSenha(senha);
  return req.minimo6 && req.maiuscula && req.minuscula && req.numeroOuSimbolo;
}

export function validarCamposCadastro(params: {
  role: "trabalhador" | "contratante";
  nome: string;
  telefone: string;
  email: string;
  senha: string;
  categorias: string[];
  subcategorias: string[];
  bio?: string;
  completar: boolean;
}): CamposErroCadastro {
  const erros: CamposErroCadastro = {};
  const { role, nome, telefone, email, senha, categorias, subcategorias, bio, completar } = params;

  if (nome.trim().length < 2) {
    erros.nome = "Informe seu nome completo (pelo menos 2 letras).";
  }

  const digitosTelefone = limparTelefone(telefone);
  if (digitosTelefone.length === 0) {
    erros.telefone = "Informe seu telefone com DDD.";
  } else if (digitosTelefone.length !== 11) {
    erros.telefone = "Informe o telefone completo com DDD e 9 dígitos (11 números).";
  }

  if (!completar) {
    if (!email.trim()) {
      erros.email = "Informe seu e-mail.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      erros.email = "Informe um e-mail válido (ex.: nome@exemplo.com).";
    }

    if (!senha) {
      erros.senha = "Informe uma senha.";
    } else if (!senhaAtendePolitica(senha)) {
      erros.senha =
        "A senha precisa ter no mínimo 6 caracteres, com letra maiúscula, minúscula e número ou símbolo.";
    }
  }

  if (role === "trabalhador") {
    if (categorias.length === 0) {
      erros.categorias = "Marque pelo menos um tipo de trabalho que você faz.";
    } else {
      const semArea = IDS_CATEGORIAS.find(
        (id) => categorias.includes(id) && !CATEGORIAS[id].subcategorias.some((s) => subcategorias.includes(s.value))
      );
      if (semArea) erros.subcategorias = `Escolha pelo menos uma área em ${CATEGORIAS[semArea].label}.`;
    }
    if (bio && bio.length > 500) {
      erros.bio = "A descrição pode ter no máximo 500 caracteres.";
    }
  }

  return erros;
}

export function traduzirErroAuth(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "user_already_exists") {
      return "Este e-mail já está cadastrado. Tente entrar na sua conta.";
    }
  }
  if (err instanceof Error) {
    if (/already registered/i.test(err.message)) {
      return "Este e-mail já está cadastrado. Tente entrar na sua conta.";
    }
    return err.message;
  }
  return "Erro ao criar conta.";
}
