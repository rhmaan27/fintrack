const PAGE_KICKERS = {
  dashboard: "Gambaran keuanganmu",
  income: "Uang yang masuk",
  expense: "Uang yang keluar",
  transactions: "Semua catatanmu",
  reports: "Lihat perkembanganmu",
  categories: "Rapikan catatanmu"
};

function renderNavbar(title) {
  const kicker = PAGE_KICKERS[document.body.dataset.page] || "Fintrack";

  document.getElementById("navbar").innerHTML = `
    <div class="navbar-left">
      <button class="menu-toggle" id="menu-toggle" aria-label="Buka menu" aria-expanded="false">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div>
        <p class="navbar-kicker">${kicker}</p>
        <h1 class="navbar-title">${title}</h1>
      </div>
    </div>
    <div class="navbar-actions">
      <span class="navbar-date">
        <i class="fa-regular fa-calendar"></i>
        ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
      </span>
    </div>
  `;
}