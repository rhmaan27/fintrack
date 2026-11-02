let reportChart = null;

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("report-period").addEventListener("change", function () {
    toggleCustomDates();
    renderReport();
  });
  document.getElementById("report-from").addEventListener("change", renderReport);
  document.getElementById("report-to").addEventListener("change", renderReport);

  toggleCustomDates();
  renderReport();
});

// Kolom tanggal hanya tampil untuk periode "Rentang tanggal"
function toggleCustomDates() {
  const isCustom = document.getElementById("report-period").value === "custom";
  document.getElementById("group-from").hidden = !isCustom;
  document.getElementById("group-to").hidden = !isCustom;
}

function daysBetween(from, to) {
  return (new Date(to) - new Date(from)) / 86400000;
}

/* ========== Mengambil data sesuai periode ========== */

function getReportData() {
  const select = document.getElementById("report-period");
  const period = select.value;
  const errorBox = document.getElementById("report-date-error");
  const all = getTransactions();

  errorBox.textContent = "";

  // Periode siap pakai (bulan ini, bulan lalu, dst.)
  if (period !== "custom") {
    return {
      transactions: filterByPeriod(all, period),
      label: select.options[select.selectedIndex].text,
      forceByDay: false
    };
  }

  // Rentang tanggal sendiri
  const from = document.getElementById("report-from").value;
  const to = document.getElementById("report-to").value;

  if (from && to && from > to) {
    errorBox.textContent = "Tanggal awal tidak boleh setelah tanggal akhir.";
    return { transactions: [], label: "Rentang tanggal tidak valid", forceByDay: false };
  }

  const transactions = all.filter(function (item) {
    if (from && item.transaction_date < from) return false;
    if (to && item.transaction_date > to) return false;
    return true;
  });

  let label;
  if (from && to) {
    label = formatDate(from) + " – " + formatDate(to);
  } else if (from) {
    label = "Sejak " + formatDate(from);
  } else if (to) {
    label = "Sampai " + formatDate(to);
  } else {
    label = "Semua tanggal";
  }

  // Rentang pendek (62 hari atau kurang) digambar per hari, selebihnya per bulan
  const forceByDay = Boolean(from && to && daysBetween(from, to) <= 62);

  return { transactions: transactions, label: label, forceByDay: forceByDay };
}

/* ========== Menampilkan laporan ========== */

function renderReport() {
  const period = document.getElementById("report-period").value;
  const data = getReportData();
  const transactions = data.transactions;

  const income = calculateTotal(transactions, "income");
  const expense = calculateTotal(transactions, "expense");
  const net = income - expense;

  document.getElementById("report-income").textContent = formatRupiah(income);
  document.getElementById("report-expense").textContent = formatRupiah(expense);
  document.getElementById("report-net").textContent = formatRupiah(net);

  // Status selisih: pakai ikon dan teks, bukan warna saja
  const netValue = document.getElementById("report-net");
  const netStatus = document.getElementById("net-status");

  if (net > 0) {
    netValue.className = "summary-value text-income";
    netStatus.innerHTML = '<i class="fa-solid fa-circle-arrow-up"></i> Surplus';
  } else if (net < 0) {
    netValue.className = "summary-value text-expense";
    netStatus.innerHTML = '<i class="fa-solid fa-circle-arrow-down"></i> Defisit';
  } else {
    netValue.className = "summary-value";
    netStatus.innerHTML = '<i class="fa-solid fa-equals"></i> Seimbang';
  }

  document.getElementById("period-summary").textContent =
    "Periode: " + data.label + " · " + transactions.length + " transaksi";

  renderChart(transactions, period, data.forceByDay);
}

function renderChart(transactions, period, forceByDay) {
  const container = document.getElementById("chart-container");
  const empty = document.getElementById("chart-empty");

  if (typeof Chart === "undefined") {
    container.hidden = true;
    empty.hidden = false;
    empty.querySelector("p").textContent = "Grafik tidak dapat dimuat. Periksa koneksi internet.";
    return;
  }

  if (reportChart) {
    reportChart.destroy();
    reportChart = null;
  }

  if (transactions.length === 0) {
    container.hidden = true;
    empty.hidden = false;
    empty.querySelector("p").textContent = "Belum ada data untuk ditampilkan pada periode ini.";
    return;
  }

  container.hidden = false;
  empty.hidden = true;

  const data = getChartData(transactions, period, forceByDay);

  Chart.defaults.font.family = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
  Chart.defaults.color = "#667789";

  reportChart = new Chart(document.getElementById("report-chart"), {
    type: "bar",
    data: {
      labels: data.labels,
      datasets: [
        {
          label: "Pemasukan",
          data: data.income,
          backgroundColor: "#3D8B70",
          borderRadius: 4
        },
        {
          label: "Pengeluaran",
          data: data.expense,
          backgroundColor: "#C96B6B",
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: function (context) {
              return context.dataset.label + ": " + formatRupiah(context.parsed.y);
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          beginAtZero: true,
          grid: { color: "#DCE4EC" },
          ticks: {
            callback: function (value) {
              return new Intl.NumberFormat("id-ID", { notation: "compact" }).format(value);
            }
          }
        }
      }
    }
  });
}