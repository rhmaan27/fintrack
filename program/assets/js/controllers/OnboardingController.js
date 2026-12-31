const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class OnboardingController {
  #dataService;
  #notice;

  constructor(dataService, { notice } = {}) {
    this.#dataService = dataService;
    this.#notice = notice;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'onboarding';
    page.append(this.#buildHeader());

    if (this.#notice) {
      page.append(this.#buildNotice(this.#notice));
    }
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Atur saldo awal'));
    return header;
  }

  #buildNotice(text) {
    const notice = createElement('p', 'alert alert--info', text);
    notice.setAttribute('role', 'note');
    return notice;
  }
}