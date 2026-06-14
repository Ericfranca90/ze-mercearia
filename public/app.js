const state = {
  token: sessionStorage.getItem("ze-token") || "",
  usuario: sessionStorage.getItem("ze-usuario") || "",
  produtos: [],
  editingProductId: null,
  editingProductImage: ""
};
let productMessageTimer;

const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.erro || "Nao foi possivel concluir a operacao.");
  return data;
}

function message(element, text, success = false) {
  element.textContent = text;
  element.classList.toggle("success", success);
}

function temporaryProductMessage(text, success = false) {
  clearTimeout(productMessageTimer);
  message($("#productMessage"), text, success);
  productMessageTimer = setTimeout(() => message($("#productMessage"), ""), 4000);
}

function showAuth(register = false) {
  $("#loginForm").classList.toggle("hidden", register);
  $("#registerForm").classList.toggle("hidden", !register);
  $("#authTitle").textContent = register ? "Crie seu acesso" : "Bem-vindo de volta";
  $("#authSubtitle").textContent = register ? "Cadastre-se para comecar a organizar o estoque." : "Entre para acompanhar sua mercearia.";
  $("#authSwitch").innerHTML = register
    ? 'Ja possui uma conta? <button type="button" data-switch>Fazer login</button>'
    : 'Ainda nao tem acesso? <button type="button" data-switch>Criar conta</button>';
  $("[data-switch]").addEventListener("click", () => showAuth(!register));
  message($("#authMessage"), "");
}

function showApp() {
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#operatorName").textContent = state.usuario;
  loadProducts();
}

function showView(view) {
  const views = {
    estoque: { element: "#stockView", title: "Visao do estoque" },
    cadastro: { element: "#productView", title: state.editingProductId ? "Editar produto" : "Novo produto" },
    categorias: { element: "#categoriesView", title: "Categorias" },
    fornecedores: { element: "#suppliersView", title: "Fornecedores" },
    relatorios: { element: "#reportsView", title: "Relatorios" }
  };
  const selected = views[view] || views.estoque;
  if (view === "cadastro" && !state.editingProductId) resetProductForm();
  Object.values(views).forEach(item => $(item.element).classList.toggle("hidden", item !== selected));
  $("#pageTitle").textContent = selected.title;
  $("#newProductButton").classList.toggle("hidden", !["estoque", "cadastro"].includes(view));
  $$('[data-view]').forEach(button => button.classList.toggle("active", button.dataset.view === view));
  if (view === "cadastro") $("#productForm input").focus();
}

function renderProducts(query = "") {
  const normalized = query.trim().toLowerCase();
  const products = state.produtos.filter(product => product.nome.toLowerCase().includes(normalized) || product.categoria.toLowerCase().includes(normalized));
  $("#productRows").innerHTML = products.map(product => {
    const stockStatus = getStockStatus(product);
    return `<tr>
      <td class="product-name">${escapeHtml(product.nome)}</td>
      <td>${escapeHtml(product.categoria)}</td>
      <td><div class="quantity-control"><input type="number" min="0" step="1" value="${product.quantidade}" aria-label="Quantidade de ${escapeHtml(product.nome)}" data-quantity="${product.id}"><button type="button" data-save-quantity="${product.id}">Salvar</button></div></td>
      <td>${Number(product.preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
      <td><span class="status ${stockStatus.className}">${stockStatus.label}</span></td>
      <td><div class="row-actions"><button type="button" class="edit-button" data-edit-product="${product.id}">Editar</button><button type="button" class="delete-button" data-delete-product="${product.id}" data-product-name="${escapeHtml(product.nome)}">Excluir</button></div></td>
    </tr>`;
  }).join("");
  $("#emptyState").classList.toggle("hidden", products.length > 0);
  $("#statProducts").textContent = state.produtos.length;
  $("#statUnits").textContent = state.produtos.reduce((total, product) => total + product.quantidade, 0);
  $("#statLow").textContent = state.produtos.filter(product => getStockStatus(product).className !== "ok").length;
  renderCategoriesAndReports();
}

function renderCategoriesAndReports() {
  const categoryTotals = state.produtos.reduce((totals, product) => {
    const category = product.categoria || "Sem categoria";
    totals[category] = (totals[category] || 0) + 1;
    return totals;
  }, {});
  const categories = Object.entries(categoryTotals).sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  $("#categoryCards").innerHTML = categories.length
    ? categories.map(([name, total]) => `<article><span>${escapeHtml(name)}</span><strong>${total}</strong><small>${total === 1 ? "produto" : "produtos"}</small></article>`).join("")
    : '<div class="empty">Nenhuma categoria utilizada.</div>';

  const critical = state.produtos.filter(product => getStockStatus(product).className === "critical").length;
  const stockValue = state.produtos.reduce((total, product) => total + product.quantidade * (Number(product.precoVenda ?? product.preco) || 0), 0);
  $("#reportStockValue").textContent = stockValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  $("#reportCritical").textContent = critical;
  $("#reportCategories").textContent = categories.length;
  $("#reportSummary").textContent = critical
    ? `${critical} ${critical === 1 ? "produto esta" : "produtos estao"} abaixo do estoque minimo e precisam de reposicao.`
    : "Nenhum produto esta abaixo do estoque minimo neste momento.";
}

function getStockStatus(product) {
  const quantidade = Number(product.quantidade);
  const minimo = Number(product.minimo) || 0;
  if (quantidade < minimo) return { label: "Critico", className: "critical" };
  if (quantidade <= minimo + 5) return { label: "Baixo", className: "low" };
  return { label: "Em dia", className: "ok" };
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function readProductImage(file) {
  if (!file || !file.size) return Promise.resolve("");
  if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error("A imagem deve ter no maximo 5 MB."));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Nao foi possivel ler a imagem."));
    reader.readAsDataURL(file);
  });
}

function resetProductForm() {
  state.editingProductId = null;
  state.editingProductImage = "";
  $("#productForm").reset();
  $("#productFormTitle").textContent = "Cadastrar produto";
  $("#productFormSubtitle").textContent = "Somente nome, categoria e quantidade sao obrigatorios.";
  $("#productSubmitButton").textContent = "Salvar produto";
  $("#descriptionCount").textContent = "0";
  $("#imagePreview").src = "";
  $("#imagePreview").classList.add("hidden");
  $("#imageUploadText").classList.remove("hidden");
  message($("#productMessage"), "");
}

function editProduct(productId) {
  const product = state.produtos.find(item => String(item.id) === String(productId));
  if (!product) return;

  resetProductForm();
  state.editingProductId = product.id;
  state.editingProductImage = product.imagem || "";
  const form = $("#productForm");
  form.elements.nome.value = product.nome || "";
  form.elements.categoria.value = product.categoria || "";
  form.elements.descricao.value = product.descricao || "";
  form.elements.unidade.value = product.unidade || "";
  form.elements.codigoBarras.value = product.codigoBarras || "";
  form.elements.quantidade.value = product.quantidade ?? "";
  form.elements.minimo.value = product.minimo ?? "";
  form.elements.precoCusto.value = product.precoCusto ?? "";
  form.elements.precoVenda.value = product.precoVenda ?? product.preco ?? "";
  $("#descriptionCount").textContent = form.elements.descricao.value.length;
  if (state.editingProductImage) {
    $("#imagePreview").src = state.editingProductImage;
    $("#imagePreview").classList.remove("hidden");
    $("#imageUploadText").classList.add("hidden");
  }
  $("#productFormTitle").textContent = "Editar produto";
  $("#productFormSubtitle").textContent = "Atualize as informacoes e salve as alteracoes.";
  $("#productSubmitButton").textContent = "Salvar alteracoes";
  showView("cadastro");
}

async function loadProducts() {
  try {
    state.produtos = await request("/api/produtos");
    renderProducts();
  } catch (error) {
    logout();
  }
}

async function updateQuantity(productId) {
  const input = $(`[data-quantity="${productId}"]`);
  const button = $(`[data-save-quantity="${productId}"]`);
  try {
    button.disabled = true;
    await request(`/api/produtos/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: JSON.stringify({ quantidade: input.value })
    });
    await loadProducts();
  } catch (error) {
    alert(error.message);
    button.disabled = false;
  }
}

async function deleteProduct(productId, productName) {
  if (!confirm(`Deseja realmente excluir o produto "${productName}"?`)) return;
  try {
    await request(`/api/produtos/${encodeURIComponent(productId)}`, { method: "DELETE" });
    await loadProducts();
  } catch (error) {
    alert(error.message);
  }
}

function logout() {
  sessionStorage.clear();
  state.token = "";
  state.usuario = "";
  $("#appView").classList.add("hidden");
  $("#authView").classList.remove("hidden");
  showAuth(false);
}

$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const data = await request("/api/login", { method: "POST", body: JSON.stringify(values) });
    state.token = data.token;
    state.usuario = data.usuario;
    sessionStorage.setItem("ze-token", data.token);
    sessionStorage.setItem("ze-usuario", data.usuario);
    showApp();
  } catch (error) {
    message($("#authMessage"), error.message);
  }
});

$("#registerForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  try {
    await request("/api/usuarios", { method: "POST", body: JSON.stringify(values) });
    form.reset();
    showAuth(false);
    message($("#authMessage"), "Conta criada. Agora faca seu login.", true);
  } catch (error) {
    message($("#authMessage"), error.message);
  }
});

$("#productForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  try {
    const newImage = await readProductImage(values.imagemArquivo);
    values.imagem = newImage || state.editingProductImage;
    delete values.imagemArquivo;
    const editing = state.editingProductId !== null;
    const path = editing ? `/api/produtos/${encodeURIComponent(state.editingProductId)}` : "/api/produtos";
    await request(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify(values) });
    temporaryProductMessage(editing ? "Produto atualizado com sucesso." : "Produto cadastrado com sucesso.", true);
    await loadProducts();
    setTimeout(() => {
      resetProductForm();
      showView("estoque");
    }, 650);
  } catch (error) {
    temporaryProductMessage(error.message);
  }
});

$("#productForm textarea[name=descricao]").addEventListener("input", event => {
  $("#descriptionCount").textContent = event.target.value.length;
});

$("#productImage").addEventListener("change", async event => {
  try {
    const image = await readProductImage(event.target.files[0]);
    if (!image) return;
    $("#imagePreview").src = image;
    $("#imagePreview").classList.remove("hidden");
    $("#imageUploadText").classList.add("hidden");
    temporaryProductMessage("");
  } catch (error) {
    event.target.value = "";
    temporaryProductMessage(error.message);
  }
});

$("#searchInput").addEventListener("input", event => renderProducts(event.target.value));
$("#productRows").addEventListener("click", event => {
  const saveButton = event.target.closest("[data-save-quantity]");
  if (saveButton) updateQuantity(saveButton.dataset.saveQuantity);

  const deleteButton = event.target.closest("[data-delete-product]");
  if (deleteButton) deleteProduct(deleteButton.dataset.deleteProduct, deleteButton.dataset.productName);

  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) editProduct(editButton.dataset.editProduct);
});
$("[data-cancel-product]").addEventListener("click", () => {
  resetProductForm();
  showView("estoque");
});
$("#logoutButton").addEventListener("click", logout);
$$('[data-view]').forEach(button => button.addEventListener("click", () => {
  if (button.dataset.view === "cadastro") resetProductForm();
  showView(button.dataset.view);
}));
$$('[data-open-product]').forEach(button => button.addEventListener("click", () => {
  resetProductForm();
  showView("cadastro");
}));

showAuth(false);
if (state.token) showApp();
