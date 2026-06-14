function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function validarForcaSenha(senha) {
  const valor = String(senha || "");
  return valor.length >= 8
    && /[a-z]/.test(valor)
    && /[A-Z]/.test(valor)
    && /\d/.test(valor)
    && /[^A-Za-z0-9]/.test(valor);
}

function validarNomeProduto(nome) {
  return String(nome || "").trim().length >= 2;
}

function normalizarNomeProduto(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

module.exports = { validarEmail, validarForcaSenha, validarNomeProduto, normalizarNomeProduto };
