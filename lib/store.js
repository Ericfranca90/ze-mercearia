const fs = require("node:fs");
const path = require("node:path");

const dataDir = path.join(__dirname, "..", "data");
const dataFile = path.join(dataDir, "store.json");

const initialData = {
  usuarios: [],
  produtos: [
    { id: 1, nome: "Arroz branco", categoria: "Graos", quantidade: 24, minimo: 10, preco: 27.9 },
    { id: 2, nome: "Feijao carioca", categoria: "Graos", quantidade: 8, minimo: 12, preco: 9.5 },
    { id: 3, nome: "Cafe torrado", categoria: "Bebidas", quantidade: 18, minimo: 8, preco: 17.9 },
    { id: 4, nome: "Leite integral", categoria: "Laticinios", quantidade: 5, minimo: 10, preco: 5.49 }
  ]
};

function ensureStore() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(initialData, null, 2));
  }
}

function readStore() {
  ensureStore();
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeStore(data) {
  ensureStore();
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

module.exports = { readStore, writeStore };
