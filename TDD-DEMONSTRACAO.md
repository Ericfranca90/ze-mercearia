# Demonstracao de TDD - Ze Mercearia

## O que e TDD?

TDD significa Desenvolvimento Orientado a Testes. Antes de implementar uma regra, escrevemos um teste que descreve o resultado esperado.

O ciclo possui tres etapas:

1. **Vermelho:** escrever o teste e confirmar que ele falha.
2. **Verde:** implementar o codigo minimo para o teste passar.
3. **Refatorar:** melhorar o codigo mantendo todos os testes verdes.

## Exemplo aplicado no projeto

Regra: um produto abaixo do estoque minimo deve ficar com status Critico.

**1. Vermelho - teste criado primeiro:**

```js
test("ESTOQUE: deve ficar Critico quando estiver abaixo do minimo", () => {
  assert.equal(obterStatusEstoque(9, 10), "Critico");
});
```

**2. Verde - implementacao minima:**

```js
function obterStatusEstoque(quantidade, minimo) {
  if (quantidade < minimo) return "Critico";
}
```

**3. Refatorar - regra completa:**

```js
function obterStatusEstoque(quantidade, minimo = 0) {
  if (quantidade < minimo) return "Critico";
  if (quantidade <= minimo + 5) return "Baixo";
  return "Em dia";
}
```

## Funcionalidades demonstradas

- Validacao de e-mail.
- Validacao de senha forte.
- Login com senha correta e incorreta.
- Campos obrigatorios do produto.
- Validacao da quantidade.
- Bloqueio de produtos duplicados.
- Edicao mantendo o nome do proprio produto.
- Status Critico, Baixo e Em dia.
- Calculo do valor estimado no relatorio.

## Como apresentar

No terminal, dentro da pasta do projeto, execute:

```powershell
npm run test:tdd
```

O terminal exibira cada comportamento pelo nome e um resumo com todos os testes aprovados.

Os testes estao em `test/tdd-funcionalidades.test.js` e as regras testadas em `lib/regras-negocio.js`.
