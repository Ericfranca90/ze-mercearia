const test = require("node:test");
const assert = require("node:assert/strict");
const { validarEmail, validarForcaSenha, validarNomeProduto, normalizarNomeProduto } = require("../lib/validacoes");

test("deve retornar email correto", () => {
  assert.equal(validarEmail("teste@teste.com"), true);
});

test("deve retornar email errado", () => {
  assert.equal(validarEmail("teste"), false);
});

test("deve retornar senha correta", () => {
  assert.equal(validarForcaSenha("%!8687gggTT"), true);
});

test("deve retornar senha incorreta", () => {
  assert.equal(validarForcaSenha("senha123"), false);
});

test("deve retornar nome do produto valido", () => {
  assert.equal(validarNomeProduto("Cafe"), true);
});

test("deve retornar nome do produto invalido", () => {
  assert.equal(validarNomeProduto("   "), false);
});

test("deve normalizar nomes de produtos para detectar duplicidade", () => {
  assert.equal(normalizarNomeProduto("  Cafe   Torrado "), normalizarNomeProduto("CAFÉ TORRADO"));
});
