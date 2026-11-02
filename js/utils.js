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

// mencegah teks yang diketik pengguna dibaca sebagai HTML
function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// rumus keuangan
function calculateTotal(transactions, type) {
  return transactions
    .filter(function (item) { return item.type === type; })
    .reduce(function (total, item) { return total + item.amount; }, 0);
}

function calculateBalance(transactions) {
  return calculateTotal(transactions, "income") - calculateTotal(transactions, "expense");
}

// untuk ambil awalan "2026-11" dari sebuah tanggal
function getMonthPrefix(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

// memfilter transaksi berdasarkan periode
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

// mengelompokkan transaksi per hari (periode 1 bulan) atau per bulan
function getChartData(transactions, period, forceByDay) {
  const byDay = forceByDay === true || period === "this-month" || period === "last-month";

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

// tanggal hari ini dalam format YYYY-MM-DD
function getToday() {
  const now = new Date();
  return now.getFullYear() + "-" +
    String(now.getMonth() + 1).padStart(2, "0") + "-" +
    String(now.getDate()).padStart(2, "0");
}

// untuk mengurutkan transaksi dari yang terbaru
function sortByNewest(transactions) {
  return transactions.slice().sort(function (a, b) {
    if (a.transaction_date !== b.transaction_date) {
      return b.transaction_date.localeCompare(a.transaction_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}