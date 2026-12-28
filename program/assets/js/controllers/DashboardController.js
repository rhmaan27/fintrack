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
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Dashboard'));
    return header;
  }
}