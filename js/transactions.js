let editingId = null;
let deletingId = null;

document.addEventListener("DOMContentLoaded", function () {
  fillFilterCategories();
  renderTable();

  // Filter: setiap perubahan langsung menampilkan ulang tabel
  document.getElementById("filter-search").addEventListener("input", renderTable);
  document.getElementById("filter-type").addEventListener("change", function () {
    fillFilterCategories();   // pilihan kategori mengikuti jenis
    renderTable();
  });
  document.getElementById("filter-category").addEventListener("change", renderTable);
  document.getElementById("filter-from").addEventListener("change", renderTable);
  document.getElementById("filter-to").addEventListener("change", renderTable);
  document.getElementById("btn-reset").addEventListener("click", resetFilters);

  // Tombol edit dan hapus di tabel
  document.getElementById("transaction-body").addEventListener("click", function (event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = Number(button.dataset.id);
    if (button.dataset.action === "edit") openEditForm(id);
    if (button.dataset.action === "delete") openDeleteDialog(id);
  });

  // Form edit
  document.getElementById("transaction-form").addEventListener("submit", handleSubmit);
  document.getElementById("field-type").addEventListener("change", function () {
    fillFormCategories(this.value, null);   // ganti jenis = pilih ulang kategori
  });

  document.getElementById("btn-confirm-delete").addEventListener("click", confirmDelete);
});

/* ========== Bantuan ========== */

function getTypeLabel(type) {
  return type === "income" ? "Income" : "Expense";
}

function getCategoryLookup() {
  const lookup = {};
  getCategories().forEach(function (item) {
    lookup[item.id] = item.name;
  });
  return lookup;
}

/* ========== Filter ========== */

function fillFilterCategories() {
  const type = document.getElementById("filter-type").value;
  const select = document.getElementById("filter-category");
  const previous = select.value;

  const categories = getCategories().filter(function (item) {
    return type === "all" || item.type === type;
  });

  select.innerHTML = '<option value="all">Semua kategori</option>' +
    categories.map(function (item) {
      // Kalau semua jenis ditampilkan, beri keterangan jenis di samping nama
      const label = type === "all" ? item.name + " (" + getTypeLabel(item.type) + ")" : item.name;
      return `<option value="${item.id}">${escapeHTML(label)}</option>`;
    }).join("");

  // Pertahankan pilihan lama kalau masih ada, kalau tidak kembali ke "Semua"
  const stillValid = categories.some(function (item) {
    return String(item.id) === previous;
  });
  select.value = stillValid ? previous : "all";
}

function resetFilters() {
  document.getElementById("filter-search").value = "";
  document.getElementById("filter-type").value = "all";
  document.getElementById("filter-from").value = "";
  document.getElementById("filter-to").value = "";
  fillFilterCategories();
  renderTable();
}

function getFilteredTransactions() {
  const keyword = document.getElementById("filter-search").value.trim().toLowerCase();
  const type = document.getElementById("filter-type").value;
  const categoryId = document.getElementById("filter-category").value;
  const dateFrom = document.getElementById("filter-from").value;
  const dateTo = document.getElementById("filter-to").value;
  const dateError = document.getElementById("filter-date-error");

  // Tanggal awal tidak boleh setelah tanggal akhir
  if (dateFrom && dateTo && dateFrom > dateTo) {
    dateError.textContent = "Tanggal awal tidak boleh setelah tanggal akhir.";
    return [];
  }
  dateError.textContent = "";

  const names = getCategoryLookup();

  const result = getTransactions().filter(function (item) {
    if (type !== "all" && item.type !== type) return false;
    if (categoryId !== "all" && item.category_id !== Number(categoryId)) return false;
    if (dateFrom && item.transaction_date < dateFrom) return false;
    if (dateTo && item.transaction_date > dateTo) return false;

    if (keyword) {
      const categoryName = names[item.category_id] || "Tanpa kategori";
      const text = (item.title + " " + (item.description || "") + " " + categoryName).toLowerCase();
      if (!text.includes(keyword)) return false;
    }

    return true;
  });

  return sortByNewest(result);
}

/* ========== Menampilkan tabel ========== */

function renderTable() {
  const items = getFilteredTransactions();
  const totalAll = getTransactions().length;
  const names = getCategoryLookup();

  const table = document.getElementById("transaction-table");
  const empty = document.getElementById("transaction-empty");
  const body = document.getElementById("transaction-body");

  document.getElementById("result-count").textContent =
    "Menampilkan " + items.length + " dari " + totalAll + " transaksi";

  if (items.length === 0) {
    table.hidden = true;
    empty.hidden = false;
    body.innerHTML = "";
    document.getElementById("empty-message").textContent = totalAll === 0
      ? "Belum ada transaksi. Tambahkan lewat halaman Income atau Expense."
      : "Tidak ada transaksi yang cocok dengan filter.";
    return;
  }

  table.hidden = false;
  empty.hidden = true;

  body.innerHTML = items.map(function (item) {
    const isIncome = item.type === "income";
    const title = escapeHTML(item.title);
    const categoryName = escapeHTML(names[item.category_id] || "Tanpa kategori");

    const badge = isIncome
      ? '<span class="badge badge-income"><i class="fa-solid fa-arrow-up"></i> Income</span>'
      : '<span class="badge badge-expense"><i class="fa-solid fa-arrow-down"></i> Expense</span>';
    const sign = isIncome ? "+" : "-";
    const colorClass = isIncome ? "text-income" : "text-expense";

    return `
      <tr>
        <td>${formatDate(item.transaction_date)}</td>
        <td>${title}</td>
        <td>${categoryName}</td>
        <td>${badge}</td>
        <td class="amount ${colorClass}">${sign} ${formatRupiah(item.amount)}</td>
        <td class="actions">
          <button class="btn-icon" data-action="edit" data-id="${item.id}" aria-label="Edit ${title}">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn-icon danger" data-action="delete" data-id="${item.id}" aria-label="Hapus ${title}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

/* ========== Form edit ========== */

function fillFormCategories(type, selectedId) {
  const select = document.getElementById("field-category");
  const categories = getCategories().filter(function (item) {
    return item.type === type;
  });

  select.innerHTML = '<option value="">Pilih kategori</option>' +
    categories.map(function (item) {
      return `<option value="${item.id}">${escapeHTML(item.name)}</option>`;
    }).join("");

  select.value = selectedId ? String(selectedId) : "";
}

function openEditForm(id) {
  const item = getTransactions().find(function (t) { return t.id === id; });
  if (!item) return;

  editingId = id;
  document.getElementById("transaction-form").reset();
  document.getElementById("field-title").value = item.title;
  document.getElementById("field-type").value = item.type;
  fillFormCategories(item.type, item.category_id);
  document.getElementById("field-amount").value = item.amount;
  document.getElementById("field-date").value = item.transaction_date;
  document.getElementById("field-description").value = item.description || "";
  showErrors({});
  openModal("form-modal");
  document.getElementById("field-title").focus();
}

/* ========== Validasi ========== */

function validateForm(values) {
  const errors = {};

  if (values.title === "") {
    errors.title = "Judul wajib diisi.";
  } else if (values.title.length > 60) {
    errors.title = "Judul maksimal 60 karakter.";
  }

  if (values.amountRaw === "") {
    errors.amount = "Nominal wajib diisi.";
  } else if (!Number.isInteger(values.amount) || values.amount <= 0) {
    errors.amount = "Nominal harus berupa angka bulat lebih dari 0.";
  }

  if (!values.categoryId) {
    errors.category = "Pilih salah satu kategori.";
  }

  if (values.date === "") {
    errors.date = "Tanggal wajib diisi.";
  }

  return errors;
}

function showErrors(errors) {
  ["title", "amount", "category", "date"].forEach(function (name) {
    const message = errors[name] || "";
    document.getElementById("error-" + name).textContent = message;
    document.getElementById("field-" + name).setAttribute("aria-invalid", message ? "true" : "false");
  });
}

/* ========== Simpan perubahan ========== */

function handleSubmit(event) {
  event.preventDefault();

  const values = {
    title: document.getElementById("field-title").value.trim(),
    type: document.getElementById("field-type").value,
    amountRaw: document.getElementById("field-amount").value.trim(),
    amount: Number(document.getElementById("field-amount").value),
    categoryId: Number(document.getElementById("field-category").value),
    date: document.getElementById("field-date").value,
    description: document.getElementById("field-description").value.trim()
  };

  const errors = validateForm(values);
  showErrors(errors);
  if (Object.keys(errors).length > 0) return;

  const transactions = getTransactions();
  const target = transactions.find(function (t) { return t.id === editingId; });

  if (target) {
    target.title = values.title;
    target.type = values.type;
    target.amount = values.amount;
    target.category_id = values.categoryId;
    target.transaction_date = values.date;
    target.description = values.description;
  }

  saveTransactions(transactions);
  closeModal("form-modal");
  renderTable();
  showToast("Transaksi berhasil diperbarui");
}

/* ========== Hapus ========== */

function openDeleteDialog(id) {
  const item = getTransactions().find(function (t) { return t.id === id; });
  if (!item) return;

  deletingId = id;
  document.getElementById("delete-name").textContent = item.title;
  openModal("delete-modal");
}

function confirmDelete() {
  const remaining = getTransactions().filter(function (t) {
    return t.id !== deletingId;
  });

  saveTransactions(remaining);
  deletingId = null;
  closeModal("delete-modal");
  renderTable();
  showToast("Transaksi berhasil dihapus");
}