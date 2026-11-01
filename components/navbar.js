function renderNavbar(title) {
  document.getElementById("navbar").innerHTML = `
    <div>
      <h1 class="navbar-title">${title}</h1>
      <p class="navbar-breadcrumb">Fintrack / ${title}</p>
    </div>
    <div class="navbar-actions">
      <span class="navbar-date">
        <i class="fa-regular fa-calendar"></i>
        ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
      </span>
    </div>
  `;
}