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

  document.getElementById("sidebar").innerHTML = `
    <div class="sidebar-brand">
      <i class="fa-solid fa-wallet"></i>
      <span>Fintrack</span>
    </div>

    <nav class="sidebar-menu">
      ${menuHTML}
    </nav>

    <div class="sidebar-footer">
      <div class="sidebar-user">
        <div class="sidebar-avatar">P</div>
        <div>
          <div class="sidebar-user-name">Pengguna</div>
          <div class="sidebar-user-role">Akun simulasi</div>
        </div>
      </div>
      <a href="../login.html" class="sidebar-link">
        <i class="fa-solid fa-right-from-bracket"></i>
        <span>Logout</span>
      </a>
    </div>
  `;
}