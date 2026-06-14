const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { readStore, writeStore } = require("./lib/store");
const { validarEmail, validarForcaSenha, validarNomeProduto, normalizarNomeProduto } = require("./lib/validacoes");
const { validarProduto, produtoDuplicado } = require("./lib/regras-negocio");

const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, "public");
const sessions = new Map();

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 7_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, expected] = stored.split(":");
  const actual = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(expected, "hex"));
}

function authenticated(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return sessions.get(token);
}

async function api(req, res, url) {
  if (req.method === "POST" && url.pathname === "/api/usuarios") {
    const { usuario, email, senha } = await readBody(req);
    if (!String(usuario || "").trim()) return json(res, 400, { erro: "Informe o usuario." });
    if (!validarEmail(email)) return json(res, 400, { erro: "E-mail invalido." });
    if (!validarForcaSenha(senha)) return json(res, 400, { erro: "A senha deve ter 8 caracteres, maiuscula, minuscula, numero e simbolo." });

    const data = readStore();
    const exists = data.usuarios.some(item => item.email.toLowerCase() === email.trim().toLowerCase() || item.usuario.toLowerCase() === usuario.trim().toLowerCase());
    if (exists) return json(res, 409, { erro: "Usuario ou e-mail ja cadastrado." });

    data.usuarios.push({ id: crypto.randomUUID(), usuario: usuario.trim(), email: email.trim(), senha: hashPassword(senha) });
    writeStore(data);
    return json(res, 201, { mensagem: "Usuario cadastrado com sucesso." });
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    const { usuario, senha } = await readBody(req);
    const data = readStore();
    const found = data.usuarios.find(item => item.usuario.toLowerCase() === String(usuario || "").trim().toLowerCase());
    if (!found || !checkPassword(String(senha || ""), found.senha)) return json(res, 401, { erro: "Usuario ou senha incorretos." });
    const token = crypto.randomUUID();
    sessions.set(token, { id: found.id, usuario: found.usuario });
    return json(res, 200, { token, usuario: found.usuario });
  }

  if (url.pathname === "/api/produtos") {
    if (!authenticated(req)) return json(res, 401, { erro: "Acesso nao autorizado." });

    if (req.method === "GET") return json(res, 200, readStore().produtos);

    if (req.method === "POST") {
      const produto = await readBody(req);
      const validacao = validarProduto(produto);
      if (!validacao.valido) return json(res, 400, { erro: validacao.erro });
      const precoCusto = produto.precoCusto === "" || produto.precoCusto == null ? null : Number(produto.precoCusto);
      const precoVenda = produto.precoVenda === "" || produto.precoVenda == null ? null : Number(produto.precoVenda);
      const estoqueMinimo = produto.minimo === "" || produto.minimo == null ? 0 : Number(produto.minimo);
      if (precoCusto !== null && (!Number.isFinite(precoCusto) || precoCusto < 0)) return json(res, 400, { erro: "Preco de custo invalido." });
      if (precoVenda !== null && (!Number.isFinite(precoVenda) || precoVenda < 0)) return json(res, 400, { erro: "Preco de venda invalido." });
      if (!Number.isFinite(estoqueMinimo) || estoqueMinimo < 0) return json(res, 400, { erro: "Estoque minimo invalido." });

      const data = readStore();
      if (produtoDuplicado(data.produtos, produto.nome)) return json(res, 409, { erro: "Ja existe um produto cadastrado com esse nome." });

      const novo = {
        id: Date.now(),
        nome: produto.nome.trim(),
        categoria: produto.categoria,
        descricao: String(produto.descricao || "").trim().slice(0, 200),
        unidade: String(produto.unidade || "").trim(),
        codigoBarras: String(produto.codigoBarras || "").trim(),
        quantidade: Number(produto.quantidade),
        minimo: estoqueMinimo,
        precoCusto,
        precoVenda,
        preco: precoVenda,
        imagem: typeof produto.imagem === "string" && produto.imagem.startsWith("data:image/") ? produto.imagem : ""
      };
      data.produtos.push(novo);
      writeStore(data);
      return json(res, 201, novo);
    }
  }

  const produtoRoute = url.pathname.match(/^\/api\/produtos\/([^/]+)$/);
  if (produtoRoute) {
    if (!authenticated(req)) return json(res, 401, { erro: "Acesso nao autorizado." });

    const produtoId = decodeURIComponent(produtoRoute[1]);
    const data = readStore();
    const index = data.produtos.findIndex(produto => String(produto.id) === produtoId);
    if (index === -1) return json(res, 404, { erro: "Produto nao encontrado." });

    if (req.method === "PATCH") {
      const produto = await readBody(req);
      const novaQuantidade = Number(produto.quantidade);
      if (!Number.isInteger(novaQuantidade) || novaQuantidade < 0) {
        return json(res, 400, { erro: "A quantidade deve ser um numero inteiro maior ou igual a zero." });
      }

      const apenasQuantidade = Object.keys(produto).every(campo => campo === "quantidade");
      if (apenasQuantidade) {
        data.produtos[index].quantidade = novaQuantidade;
        writeStore(data);
        return json(res, 200, data.produtos[index]);
      }

      const validacao = validarProduto(produto);
      if (!validacao.valido) return json(res, 400, { erro: validacao.erro });
      if (produtoDuplicado(data.produtos, produto.nome, produtoId)) return json(res, 409, { erro: "Ja existe um produto cadastrado com esse nome." });

      const precoCusto = produto.precoCusto === "" || produto.precoCusto == null ? null : Number(produto.precoCusto);
      const precoVenda = produto.precoVenda === "" || produto.precoVenda == null ? null : Number(produto.precoVenda);
      const estoqueMinimo = produto.minimo === "" || produto.minimo == null ? 0 : Number(produto.minimo);
      if (precoCusto !== null && (!Number.isFinite(precoCusto) || precoCusto < 0)) return json(res, 400, { erro: "Preco de custo invalido." });
      if (precoVenda !== null && (!Number.isFinite(precoVenda) || precoVenda < 0)) return json(res, 400, { erro: "Preco de venda invalido." });
      if (!Number.isFinite(estoqueMinimo) || estoqueMinimo < 0) return json(res, 400, { erro: "Estoque minimo invalido." });

      const imagemAtual = data.produtos[index].imagem || "";
      data.produtos[index] = {
        ...data.produtos[index],
        nome: produto.nome.trim(),
        categoria: produto.categoria,
        descricao: String(produto.descricao || "").trim().slice(0, 200),
        unidade: String(produto.unidade || "").trim(),
        codigoBarras: String(produto.codigoBarras || "").trim(),
        quantidade: novaQuantidade,
        minimo: estoqueMinimo,
        precoCusto,
        precoVenda,
        preco: precoVenda,
        imagem: typeof produto.imagem === "string" && produto.imagem.startsWith("data:image/") ? produto.imagem : imagemAtual
      };
      writeStore(data);
      return json(res, 200, data.produtos[index]);
    }

    if (req.method === "DELETE") {
      const [produtoRemovido] = data.produtos.splice(index, 1);
      writeStore(data);
      return json(res, 200, { mensagem: "Produto excluido com sucesso.", produto: produtoRemovido });
    }
  }

  return json(res, 404, { erro: "Rota nao encontrada." });
}

function serveStatic(res, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const file = path.resolve(publicDir, requested);
  if (!file.startsWith(publicDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    return json(res, 404, { erro: "Arquivo nao encontrado." });
  }
  const ext = path.extname(file);
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };
  res.writeHead(200, { "Content-Type": `${types[ext] || "application/octet-stream"}; charset=utf-8` });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) await api(req, res, url);
    else serveStatic(res, url.pathname);
  } catch (error) {
    console.error(error);
    json(res, 500, { erro: "Erro interno do servidor." });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Ze Mercearia: http://localhost:${PORT}`));
}

module.exports = { server, hashPassword, checkPassword };
