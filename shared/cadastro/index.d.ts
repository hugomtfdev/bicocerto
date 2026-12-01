export interface RequisitosSenha {
  minimo6: boolean;
  maiuscula: boolean;
  minuscula: boolean;
  numero: boolean;
}

export function limparTelefone(valor: string): string;
export function formatarTelefone(valor: string): string;
export function avaliarRequisitosSenha(senha: string): RequisitosSenha;
export function senhaAtendePolitica(senha: string): boolean;
