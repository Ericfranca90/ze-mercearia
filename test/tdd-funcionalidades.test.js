const test = require("node:test");
const assert = require("node:assert/strict");
const { validarEmail, validarForcaSenha } = require("../lib/validacoes");
const { validarProduto, produtoDuplicado, obterStatusEstoque, calcularValorEstoque } = require("../lib/regras-negocio");
const { hashPassword, checkPassword } = require("../server");

test("USUARIO: deve aceitar um e-mail valido", () => {
  assert.equal(validarEmail("usuario@zemercearia.com"), true);
});

test("USUARIO: deve rejeitar um e-mail sem formato valido", () => {
  assert.equal(validarEmail("usuario-sem-arroba"), false);
});

test("SENHA: deve aceitar senha forte com maiuscula, minuscula, numero e simbolo", () => {
  assert.equal(validarForcaSenha("Mercearia@2026"), true);
});

test("SENHA: deve rejeitar senha fraca", () => {
  assert.equal(validarForcaSenha("senha123"), false);
});

test("LOGIN: deve autenticar quando a senha informada estiver correta", () => {
  const senhaArmazenada = hashPassword("Mercearia@2026", "sal-fixo-para-teste");
  assert.equal(checkPassword("Mercearia@2026", senhaArmazenada), true);
});

test("LOGIN: deve negar autenticacao quando a senha estiver incorreta", () => {
  const senhaArmazenada = hashPassword("Mercearia@2026", "sal-fixo-para-teste");
  assert.equal(checkPassword("Senha@Errada1", senhaArmazenada), false);
});

test("PRODUTO: deve cadastrar usando apenas nome, categoria e quantidade", () => {
  assert.deepEqual(validarProduto({ nome: "Arroz", categoria: "Graos", quantidade: 10 }), { valido: true });
});

test("PRODUTO: deve impedir cadastro sem nome", () => {
  assert.equal(validarProduto({ nome: " ", categoria: "Graos", quantidade: 10 }).valido, false);
});

test("PRODUTO: deve impedir cadastro sem categoria", () => {
  assert.equal(validarProduto({ nome: "Arroz", categoria: "", quantidade: 10 }).valido, false);
});

test("PRODUTO: deve impedir quantidade negativa ou decimal", () => {
  assert.equal(validarProduto({ nome: "Arroz", categoria: "Graos", quantidade: -1 }).valido, false);
  assert.equal(validarProduto({ nome: "Arroz", categoria: "Graos", quantidade: 1.5 }).valido, false);
});

test("DUPLICIDADE: deve impedir nomes iguais ignorando acentos, letras e espacos", () => {
  const produtos = [{ id: 1, nome: "Cafe Torrado" }];
  assert.equal(produtoDuplicado(produtos, "  CAFÉ   TORRADO "), true);
});

test("EDICAO: deve permitir que um produto mantenha o proprio nome", () => {
  const produtos = [{ id: 1, nome: "Cafe Torrado" }];
  assert.equal(produtoDuplicado(produtos, "Cafe Torrado", 1), false);
});

test("ESTOQUE: deve ficar Critico quando estiver abaixo do minimo", () => {
  assert.equal(obterStatusEstoque(9, 10), "Critico");
});

test("ESTOQUE: deve ficar Baixo do minimo ate cinco unidades acima", () => {
  assert.equal(obterStatusEstoque(10, 10), "Baixo");
  assert.equal(obterStatusEstoque(15, 10), "Baixo");
});

test("ESTOQUE: deve ficar Em dia quando estiver mais de cinco acima do minimo", () => {
  assert.equal(obterStatusEstoque(16, 10), "Em dia");
});

test("RELATORIO: deve calcular o valor estimado dos produtos em estoque", () => {
  const produtos = [
    { quantidade: 2, precoVenda: 10 },
    { quantidade: 3, precoVenda: 5 }
  ];
  assert.equal(calcularValorEstoque(produtos), 35);
});
