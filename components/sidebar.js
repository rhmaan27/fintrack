function renderSidebar(activePage) {
  const menus = [
    { id: "dashboard",    label: "Dashboard",    href: "dashboard.html",    icon: "fa-gauge" },
    { id: "income",       label: "Income",       href: "income.html",       icon: "fa-arrow-trend-up" },
    { id: "expense",      label: "Expense",      href: "expense.html",      icon: "fa-arrow-trend-down" },
    { id: "transactions", label: "Transactions", href: "transactions.html", icon: "fa-receipt" },
    { id: "reports",      label: "Reports",      href: "reports.html",      icon: "fa-chart-pie" },
    { id: "categories",   label: "Categories",   href: "categories.html",   icon: "fa-tags" }
  ];

  const menuHTML = menus.map(function (menu) {
    const activeClass = menu.id === activePage ? "active" : "";
    return `
      <a href="${menu.href}" class="sidebar-link ${activeClass}">
        <i class="fa-solid ${menu.icon}"></i>
        <span>${menu.label}</span>
      </a>
    `;
  }).join("");

  const session = getSession();
  const userName = session ? session.name : "Pengguna";
  const userEmail = session ? session.email : "";
  const initial = userName.trim().charAt(0).toUpperCase() || "P";

  document.getElementById("sidebar").innerHTML = `
    <div class="sidebar-brand">
      <span class="brand-mark"><i class="fa-solid fa-wallet"></i></span>
      <div>
        <p class="brand-name">fintrack</p>
        <p class="brand-sub">Keuangan pribadi</p>
      </div>
    </div>

    <nav class="sidebar-menu">
      ${menuHTML}
    </nav>

    <div class="sidebar-footer">
      <div class="sidebar-user">
        <div class="sidebar-avatar">${escapeHTML(initial)}</div>
        <div class="sidebar-user-info">
          <div class="sidebar-user-name">${escapeHTML(userName)}</div>
          <div class="sidebar-user-role">${escapeHTML(userEmail)}</div>
        </div>
      </div>
      <button type="button" class="sidebar-link" id="btn-logout">
        <i class="fa-solid fa-right-from-bracket"></i>
        <span>Logout</span>
      </button>
    </div>
  `;
}