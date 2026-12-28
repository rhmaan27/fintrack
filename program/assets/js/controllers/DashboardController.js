const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const rupiahFormat = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const formatRupiah = (amount) => rupiahFormat.format(amount);

const formatDate = (isoDate) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

export class DashboardController {
  #dataService;

  constructor(dataService) {
    this.#dataService = dataService;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'dashboard';
    page.append(this.#buildHeader());

    const data = await this.#dataService.getDashboardData();
    page.append(...this.#buildSections(data));
    return page;
  }

  #buildSections(data) {
    return [
      this.#buildNotice(data.notice),
    ];
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Dashboard'));
    return header;
  }

  #buildNotice(text) {
    const notice = createElement('p', 'alert alert--info', text);
    notice.setAttribute('role', 'note');
    return notice;
  }

  #buildStatCard(label, amount, type) {
    const card = createElement('div', 'card stat-card');
    const valueClass = type ? `amount stat-card__value amount--${type}` : 'amount stat-card__value';
    card.append(
      createElement('h2', 'card-title', label),
      createElement('p', valueClass, formatRupiah(amount)),
    );
    return card;
  }
}