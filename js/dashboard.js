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