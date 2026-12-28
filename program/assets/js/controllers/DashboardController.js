const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class DashboardController {
  #dataService;

  constructor(dataService) {
    this.#dataService = dataService;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'dashboard';
    page.append(this.#buildHeader());
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Dashboard'));
    return header;
  }
}