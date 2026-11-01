document.addEventListener("DOMContentLoaded", function () {
  const page = document.body.dataset.page;
  const title = document.body.dataset.title;

  renderSidebar(page);
  renderNavbar(title);
});