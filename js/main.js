document.addEventListener("DOMContentLoaded", function () {
  // belum login: requireLogin() mengarahkan ke halaman login
  if (!requireLogin()) return;

  const page = document.body.dataset.page;
  const title = document.body.dataset.title;

  renderSidebar(page);
  renderNavbar(title);
  setupSidebarToggle();
  document.getElementById("btn-logout").addEventListener("click", logout);
});

function setupSidebarToggle() {
  const sidebar = document.getElementById("sidebar");
  const toggle = document.getElementById("menu-toggle");

  // lapisan gelap di belakang drawer
  const overlay = document.createElement("div");
  overlay.className = "sidebar-overlay";
  document.body.appendChild(overlay);

  function openSidebar() {
    sidebar.classList.add("open");
    overlay.classList.add("open");
    toggle.setAttribute("aria-expanded", "true");
  }

  function closeSidebar() {
    sidebar.classList.remove("open");
    overlay.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", function () {
    if (sidebar.classList.contains("open")) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  overlay.addEventListener("click", closeSidebar);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeSidebar();
    }
  });

  // kalau layar dibesarkan kembali ke desktop, pastikan drawer tertutup
  window.addEventListener("resize", function () {
    if (window.innerWidth > 900) {
      closeSidebar();
    }
  });
}