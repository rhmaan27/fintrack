// jenis transaksi halaman ini. Di expense.js nanti diganti jadi "expense".
const TRANSACTION_TYPE = "income";

let editingId = null;   // null = mode tambah, angka = sedang edit transaksi tersebut
let deletingId = null;

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("btn-add").addEventListener("click", openAddForm);
  document.getElementById("income-form").addEventListener("submit", handleSubmit);
  document.getElementById("btn-confirm-delete").addEventListener("click", confirmDelete);

  // Satu pendengar untuk semua tombol edit dan hapus di tabel
  document.getElementById("income-body").addEventListener("click", function (event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = Number(button.dataset.id);
    if (button.dataset.action === "edit") openEditForm(id);
    if (button.dataset.action === "delete") openDeleteDialog(id);
  });

  renderPage();
});

/* untuk menampilkan data */

function renderPage() {
  const items = sortByNewest(
    getTransactions().filter(function (item) {
      return item.type === TRANSACTION_TYPE;
    })
  );

  document.getElementById("income-total").textContent = formatRupiah(calculateTotal(items, TRANSACTION_TYPE));

  const table = document.getElementById("income-table");
  const empty = document.getElementById("income-empty");
  const body = document.getElementById("income-body");

  if (items.length === 0) {
    table.hidden = true;
    empty.hidden = false;
    body.innerHTML = "";
    return;
  }

  table.hidden = false;
  empty.hidden = true;

  body.innerHTML = items.map(function (item) {
    const title = escapeHTML(item.title);
    return `
      <tr>
        <td>${formatDate(item.transaction_date)}</td>
        <td>${title}</td>
        <td>${escapeHTML(getCategoryName(item.category_id))}</td>
        <td class="amount text-income">+ ${formatRupiah(item.amount)}</td>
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

/* form tambah dan edit */

function fillCategoryOptions(selectedId) {
  const select = document.getElementById("field-category");
  const categories = getCategories().filter(function (item) {
    return item.type === TRANSACTION_TYPE;
  });

  select.innerHTML = '<option value="">Pilih kategori</option>' +
    categories.map(function (item) {
      return `<option value="${item.id}">${escapeHTML(item.name)}</option>`;
    }).join("");

  select.value = selectedId ? String(selectedId) : "";
}

function openAddForm() {
  editingId = null;
  document.getElementById("form-modal-title").textContent = "Tambah Pemasukan";
  document.getElementById("income-form").reset();
  fillCategoryOptions(null);
  document.getElementById("field-date").value = getToday();
  showErrors({});
  openModal("form-modal");
  document.getElementById("field-title").focus();
}

function openEditForm(id) {
  const item = getTransactions().find(function (t) { return t.id === id; });
  if (!item) return;

  editingId = id;
  document.getElementById("form-modal-title").textContent = "Edit Pemasukan";
  document.getElementById("income-form").reset();
  fillCategoryOptions(item.category_id);
  document.getElementById("field-title").value = item.title;
  document.getElementById("field-amount").value = item.amount;
  document.getElementById("field-date").value = item.transaction_date;
  document.getElementById("field-description").value = item.description || "";
  showErrors({});
  openModal("form-modal");
  document.getElementById("field-title").focus();
}

/* validasi */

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

/* menyimpan (tambah atau edit) */

function handleSubmit(event) {
  event.preventDefault();

  const values = {
    title: document.getElementById("field-title").value.trim(),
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

  if (editingId === null) {
    transactions.push({
      id: getNextId(transactions),
      user_id: 1,
      category_id: values.categoryId,
      wallet_id: 1,
      title: values.title,
      type: TRANSACTION_TYPE,
      amount: values.amount,
      description: values.description,
      transaction_date: values.date,
      created_at: new Date().toISOString()
    });
    showToast("Pemasukan berhasil ditambahkan");
  } else {
    const target = transactions.find(function (t) { return t.id === editingId; });
    if (target) {
      target.title = values.title;
      target.amount = values.amount;
      target.category_id = values.categoryId;
      target.transaction_date = values.date;
      target.description = values.description;
    }
    showToast("Pemasukan berhasil diperbarui");
  }

  saveTransactions(transactions);
  closeModal("form-modal");
  renderPage();
}

/* hapus */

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
  renderPage();
  showToast("Pemasukan berhasil dihapus");
}