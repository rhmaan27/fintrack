// format untuk angka jadi rupiah: 25000 -> "Rp 25.000"
function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);
}

// Format tanggal: "2026-11-01" -> "1 November 2026"
function formatDate(dateString) {
  const parts = dateString.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// modal
function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

// tutup modal dengan tombol escape
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    document.querySelectorAll(".modal-overlay.open").forEach(function (modal) {
      modal.classList.remove("open");
    });
  }
});

// notifikasi singkat di pojok layar
function showToast(message, type) {
  const toastType = type || "success";
  const icon = toastType === "success" ? "fa-circle-check" : "fa-circle-exclamation";

  const toast = document.createElement("div");
  toast.className = "toast toast-" + toastType;
  toast.setAttribute("role", "status");
  toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${message}</span>`;
  document.body.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 3000);
}