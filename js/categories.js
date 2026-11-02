let editingId = null;
let deletingId = null;

document.addEventListener("DOMContentLoaded", function () {
  // tombol "Tambah" di tiap kelompok (jenisnya diambil dari data-add)
  document.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () {
      openAddForm(button.dataset.add);
    });
  });

  // tombol edit dan hapus di kedua daftar
  ["income-list", "expense-list"].forEach(function (listId) {
    document.getElementById(listId).addEventListener("click", handleListClick);
  });

  document.getElementById("category-form").addEventListener("submit", handleSubmit);
  document.getElementById("btn-confirm-delete").addEventListener("click", confirmDelete);

  renderPage();
});

function handleListClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  if (button.dataset.action === "edit") openEditForm(id);
  if (button.dataset.action === "delete") openDeleteDialog(id);
}

/* menampilkan data */

// berapa transaksi yang memakai tiap kategori: { id_kategori: jumlah }
function getUsageCounts() {
  const counts = {};
  getTransactions().forEach(function (item) {
    counts[item.category_id] = (counts[item.category_id] || 0) + 1;
  });
  return counts;
}

function renderPage() {
  const categories = getCategories();
  const counts = getUsageCounts();

  renderList("income", categories, counts);
  renderList("expense", categories, counts);
}

function renderList(type, categories, counts) {
  const list = document.getElementById(type + "-list");
  const empty = document.getElementById(type + "-empty");

  const items = categories
    .filter(function (item) { return item.type === type; })
    .sort(function (a, b) { return a.name.localeCompare(b.name, "id"); });

  if (items.length === 0) {
    list.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;

  list.innerHTML = items.map(function (item) {
    const name = escapeHTML(item.name);
    const used = counts[item.id] || 0;

    return `
      <li class="category-item">
        <div class="category-info">
          <span class="category-name">${name}</span>
          <span class="category-count">${used} transaksi</span>
        </div>
        <div class="category-actions">
          <button class="btn-icon" data-action="edit" data-id="${item.id}" aria-label="Edit kategori ${name}">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn-icon danger" data-action="delete" data-id="${item.id}" aria-label="Hapus kategori ${name}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </li>
    `;
  }).join("");
}

/* form tambah dan edit */

function openAddForm(type) {
  editingId = null;
  document.getElementById("form-modal-title").textContent = "Tambah Kategori";
  document.getElementById("category-form").reset();
  document.getElementById("field-type").value = type;
  document.getElementById("field-type").disabled = false;
  document.getElementById("type-hint").hidden = true;
  showErrors({});
  openModal("form-modal");
  document.getElementById("field-name").focus();
}

function openEditForm(id) {
  const item = getCategories().find(function (c) { return c.id === id; });
  if (!item) return;

  editingId = id;
  document.getElementById("form-modal-title").textContent = "Edit Kategori";
  document.getElementById("category-form").reset();
  document.getElementById("field-name").value = item.name;
  document.getElementById("field-type").value = item.type;
  document.getElementById("field-type").disabled = true;   // jenis tidak boleh diubah
  document.getElementById("type-hint").hidden = false;
  showErrors({});
  openModal("form-modal");
  document.getElementById("field-name").focus();
}

/* validasi */

function validateForm(name, type, categories) {
  const errors = {};

  if (name === "") {
    errors.name = "Nama kategori wajib diisi.";
  } else if (name.length > 30) {
    errors.name = "Nama kategori maksimal 30 karakter.";
  } else {
    // nama tidak boleh sama dengan kategori lain pada jenis yang sama
    const duplicate = categories.some(function (item) {
      return item.type === type &&
             item.id !== editingId &&
             item.name.toLowerCase() === name.toLowerCase();
    });
    if (duplicate) {
      errors.name = "Kategori dengan nama ini sudah ada pada jenis yang sama.";
    }
  }

  return errors;
}

function showErrors(errors) {
  const message = errors.name || "";
  document.getElementById("error-name").textContent = message;
  document.getElementById("field-name").setAttribute("aria-invalid", message ? "true" : "false");
}

/* simpan */

function handleSubmit(event) {
  event.preventDefault();

  const categories = getCategories();
  const name = document.getElementById("field-name").value.trim();

  // saat edit, jenis diambil dari data lama (select-nya dinonaktifkan)
  let type = document.getElementById("field-type").value;
  if (editingId !== null) {
    const existing = categories.find(function (c) { return c.id === editingId; });
    if (existing) type = existing.type;
  }

  const errors = validateForm(name, type, categories);
  showErrors(errors);
  if (Object.keys(errors).length > 0) return;

  if (editingId === null) {
    categories.push({
      id: getNextId(categories),
      name: name,
      type: type
    });
    showToast("Kategori berhasil ditambahkan");
  } else {
    const target = categories.find(function (c) { return c.id === editingId; });
    if (target) {
      target.name = name;
    }
    showToast("Kategori berhasil diperbarui");
  }

  saveCategories(categories);
  closeModal("form-modal");
  renderPage();
}

/* hapus */

function openDeleteDialog(id) {
  const category = getCategories().find(function (c) { return c.id === id; });
  if (!category) return;

  const used = getUsageCounts()[id] || 0;
  const title = document.getElementById("delete-modal-title");
  const message = document.getElementById("delete-message");
  const confirmButton = document.getElementById("btn-confirm-delete");
  const cancelButton = document.getElementById("btn-cancel-delete");
  const name = escapeHTML(category.name);

  deletingId = id;

  if (used > 0) {
    // kategori masih dipakai: hanya pemberitahuan, tanpa tombol hapus
    title.textContent = "Kategori Tidak Dapat Dihapus";
    message.innerHTML = "Kategori <strong>" + name + "</strong> masih dipakai oleh " + used +
      " transaksi. Ubah kategori transaksi tersebut atau hapus transaksinya terlebih dahulu.";
    confirmButton.hidden = true;
    cancelButton.textContent = "Mengerti";
  } else {
    title.textContent = "Hapus Kategori";
    message.innerHTML = "Yakin ingin menghapus kategori <strong>" + name +
      "</strong>? Tindakan ini tidak dapat dibatalkan.";
    confirmButton.hidden = false;
    cancelButton.textContent = "Batal";
  }

  openModal("delete-modal");
}

function confirmDelete() {
  // pemeriksaan ulang, sebagai pengaman
  if ((getUsageCounts()[deletingId] || 0) > 0) return;

  const remaining = getCategories().filter(function (c) {
    return c.id !== deletingId;
  });

  saveCategories(remaining);
  deletingId = null;
  closeModal("delete-modal");
  renderPage();
  showToast("Kategori berhasil dihapus");
}