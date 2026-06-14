const { validarNomeProduto, normalizarNomeProduto } = require("./validacoes");

function validarProduto(produto) {
  if (!validarNomeProduto(produto.nome)) return { valido: false, erro: "Informe um nome de produto valido." };
  if (!String(produto.categoria || "").trim()) return { valido: false, erro: "Selecione uma categoria." };

  const quantidade = Number(produto.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 0) {
    return { valido: false, erro: "A quantidade deve ser um numero inteiro maior ou igual a zero." };
  }

  return { valido: true };
}

function produtoDuplicado(produtos, nome, idIgnorado = null) {
  const nomeNormalizado = normalizarNomeProduto(nome);
  return produtos.some(produto => (
    String(produto.id) !== String(idIgnorado)
    && normalizarNomeProduto(produto.nome) === nomeNormalizado
  ));
}

function obterStatusEstoque(quantidade, minimo = 0) {
  const estoqueAtual = Number(quantidade);
  const estoqueMinimo = Number(minimo) || 0;
  if (estoqueAtual < estoqueMinimo) return "Critico";
  if (estoqueAtual <= estoqueMinimo + 5) return "Baixo";
  return "Em dia";
}

function calcularValorEstoque(produtos) {
  return produtos.reduce((total, produto) => {
    const preco = Number(produto.precoVenda ?? produto.preco) || 0;
    return total + Number(produto.quantidade || 0) * preco;
  }, 0);
}

module.exports = { validarProduto, produtoDuplicado, obterStatusEstoque, calcularValorEstoque };
