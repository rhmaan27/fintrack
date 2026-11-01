function renderNavbar(title) {
  document.getElementById("navbar").innerHTML = `
    <div class="navbar-left">
      <button class="menu-toggle" id="menu-toggle" aria-label="Buka menu" aria-expanded="false">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div>
        <h1 class="navbar-title">${title}</h1>
        <p class="navbar-breadcrumb">Fintrack / ${title}</p>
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