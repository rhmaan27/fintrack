document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("period-filter").addEventListener("change", renderDashboard);
  renderDashboard();
});

function renderDashboard() {
  const filter = document.getElementById("period-filter");
  const period = filter.value;
  const periodLabel = filter.options[filter.selectedIndex].text;

  const transactions = filterByPeriod(getTransactions(), period);

  // kartu ringkasan
  document.getElementById("total-balance").textContent = formatRupiah(calculateBalance(transactions));
  document.getElementById("total-income").textContent = formatRupiah(calculateTotal(transactions, "income"));
  document.getElementById("total-expense").textContent = formatRupiah(calculateTotal(transactions, "expense"));
  document.getElementById("period-label").textContent = "Periode: " + periodLabel;

  renderRecentTransactions(transactions);

  renderRecentTransactions(transactions);
  renderChart(transactions, period);
}

function renderRecentTransactions(transactions) {
  const body = document.getElementById("recent-body");
  const table = document.getElementById("recent-table");
  const empty = document.getElementById("recent-empty");

  // urutkan dari yang terbaru, ambil 5
  const recent = transactions
    .slice()
    .sort(function (a, b) {
      if (a.transaction_date !== b.transaction_date) {
        return b.transaction_date.localeCompare(a.transaction_date);
      }
      return b.created_at.localeCompare(a.created_at);
    })
    .slice(0, 5);

  if (recent.length === 0) {
    table.hidden = true;
    empty.hidden = false;
    body.innerHTML = "";
    return;
  }

  table.hidden = false;
  empty.hidden = true;

  body.innerHTML = recent.map(function (item) {
    const isIncome = item.type === "income";
    const badge = isIncome
      ? '<span class="badge badge-income"><i class="fa-solid fa-arrow-up"></i> Income</span>'
      : '<span class="badge badge-expense"><i class="fa-solid fa-arrow-down"></i> Expense</span>';
    const sign = isIncome ? "+" : "-";
    const colorClass = isIncome ? "text-income" : "text-expense";

    return `
      <tr>
        <td>${formatDate(item.transaction_date)}</td>
        <td>${escapeHTML(item.title)}</td>
        <td>${escapeHTML(getCategoryName(item.category_id))}</td>
        <td>${badge}</td>
        <td class="amount ${colorClass}">${sign} ${formatRupiah(item.amount)}</td>
      </tr>
    `;
  }).join("");
}

let financeChart = null;

function renderChart(transactions, period) {
  const container = document.getElementById("chart-container");
  const empty = document.getElementById("chart-empty");

  // kalau Chart.js gagal dimuat (misalnya tanpa internet)
  if (typeof Chart === "undefined") {
    container.hidden = true;
    empty.hidden = false;
    empty.querySelector("p").textContent = "Grafik tidak dapat dimuat. Periksa koneksi internet.";
    return;
  }

  // hapus grafik lama sebelum menggambar yang baru
  if (financeChart) {
    financeChart.destroy();
    financeChart = null;
  }

  if (transactions.length === 0) {
    container.hidden = true;
    empty.hidden = false;
    return;
  }

  container.hidden = false;
  empty.hidden = true;

  const data = getChartData(transactions, period);

  Chart.defaults.font.family = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
  Chart.defaults.color = "#667789";

  financeChart = new Chart(document.getElementById("finance-chart"), {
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
        x: {
          grid: { display: false }
        },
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