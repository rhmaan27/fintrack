// Format angka jadi Rupiah: 25000 -> "Rp 25.000"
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

// Modal
function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

// Tutup modal dengan tombol Escape
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    document.querySelectorAll(".modal-overlay.open").forEach(function (modal) {
      modal.classList.remove("open");
    });
  }
});

// Notifikasi singkat di pojok layar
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

// Mencegah teks yang diketik pengguna dibaca sebagai HTML
function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Rumus keuangan (PRD bagian 11)
function calculateTotal(transactions, type) {
  return transactions
    .filter(function (item) { return item.type === type; })
    .reduce(function (total, item) { return total + item.amount; }, 0);
}

function calculateBalance(transactions) {
  return calculateTotal(transactions, "income") - calculateTotal(transactions, "expense");
}

// Ambil awalan "2026-11" dari sebuah tanggal
function getMonthPrefix(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

// Filter transaksi berdasarkan periode
function filterByPeriod(transactions, period) {
  const now = new Date();

  if (period === "this-month") {
    const prefix = getMonthPrefix(now);
    return transactions.filter(function (item) {
      return item.transaction_date.startsWith(prefix);
    });
  }

  if (period === "last-month") {
    const prefix = getMonthPrefix(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    return transactions.filter(function (item) {
      return item.transaction_date.startsWith(prefix);
    });
  }

  if (period === "this-year") {
    const prefix = String(now.getFullYear()) + "-";
    return transactions.filter(function (item) {
      return item.transaction_date.startsWith(prefix);
    });
  }

  return transactions; // "all"
}

// Mengelompokkan transaksi per hari (periode 1 bulan) atau per bulan
function getChartData(transactions, period, forceByDay) {
  const byDay = forceByDay === true || period === "this-month" || period === "last-month";
  const groups = {};

  transactions.forEach(function (item) {
    const key = byDay ? item.transaction_date : item.transaction_date.slice(0, 7);
    if (!groups[key]) {
      groups[key] = { income: 0, expense: 0 };
    }
    groups[key][item.type] += item.amount;
  });

  const keys = Object.keys(groups).sort();

  return {
    labels: keys.map(function (key) { return formatChartLabel(key, byDay); }),
    income: keys.map(function (key) { return groups[key].income; }),
    expense: keys.map(function (key) { return groups[key].expense; })
  };
}

function formatChartLabel(key, byDay) {
  const parts = key.split("-").map(Number);

  if (byDay) {
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short"
    });
  }

  return new Date(parts[0], parts[1] - 1, 1).toLocaleDateString("id-ID", {
    month: "short",
    year: "numeric"
  });
}

// Tanggal hari ini dalam format YYYY-MM-DD
function getToday() {
  const now = new Date();
  return now.getFullYear() + "-" +
    String(now.getMonth() + 1).padStart(2, "0") + "-" +
    String(now.getDate()).padStart(2, "0");
}

// Urutkan transaksi dari yang terbaru
function sortByNewest(transactions) {
  return transactions.slice().sort(function (a, b) {
    if (a.transaction_date !== b.transaction_date) {
      return b.transaction_date.localeCompare(a.transaction_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}