function limparTelefone(valor) {
  return valor.replace(/[^0-9]/g, "");
}

function formatarTelefone(valor) {
  const digitos = limparTelefone(valor).slice(0, 11);
  if (digitos.length === 0) return "";
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

function avaliarRequisitosSenha(senha) {
  return {
    minimo6: senha.length >= 6,
    maiuscula: /[A-Z]/.test(senha),
    minuscula: /[a-z]/.test(senha),
    numero: /[0-9]/.test(senha),
  };
}

function senhaAtendePolitica(senha) {
  const req = avaliarRequisitosSenha(senha);
  return req.minimo6 && req.maiuscula && req.minuscula && req.numero;
}

module.exports = { limparTelefone, formatarTelefone, avaliarRequisitosSenha, senhaAtendePolitica };
