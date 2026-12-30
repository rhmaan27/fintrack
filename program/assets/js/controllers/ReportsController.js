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

const factorFormat = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const PERIODS = Object.freeze([
  ['daily', 'Harian'],
  ['weekly', 'Mingguan'],
  ['monthly', 'Bulanan'],
]);

const formatRupiah = (amount) => rupiahFormat.format(amount);

const formatSigned = (amount) => {
  if (amount > 0) return `+${rupiahFormat.format(amount)}`;
  if (amount < 0) return `−${rupiahFormat.format(-amount)}`;
  return rupiahFormat.format(0);
};

export class ReportsController {
  #dataService;
  #notice;
  #content;
  #period = 'monthly';

  constructor(dataService, { notice } = {}) {
    this.#dataService = dataService;
    this.#notice = notice;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'reports';
    page.append(this.#buildHeader());

    if (this.#notice) {
      page.append(this.#buildNotice(this.#notice));
    }

    this.#content = createElement('div', 'stack');
    this.#content.setAttribute('aria-live', 'polite');
    page.append(this.#buildTabs(), this.#content);

    await this.#refresh();
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Reports'));
    return header;
  }

  #buildNotice(text) {
    const notice = createElement('p', 'alert alert--info', text);
    notice.setAttribute('role', 'note');
    return notice;
  }

  #buildTabs() {
    const group = createElement('div', 'period-tabs');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Periode laporan');
    PERIODS.forEach(([id, label]) => {
      const button = createElement('button', 'btn btn-secondary period-tabs__item', label);
      button.type = 'button';
      button.dataset.period = id;
      button.setAttribute('aria-pressed', String(id === this.#period));
      button.addEventListener('click', () => this.#selectPeriod(id, group));
      group.append(button);
    });
    return group;
  }

  #selectPeriod(id, group) {
    this.#period = id;
    group.querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.period === id));
    });
    this.#refresh();
  }

  async #refresh() {
    const report = await this.#dataService.getReport(this.#period);
    this.#content.replaceChildren(this.#buildReport(report));
  }

  #buildReport(report) {
    const wrapper = createElement('div', 'stack');
    wrapper.append(createElement('h2', 'report-title', report.label), this.#buildSummary(report));
    return wrapper;
  }

  #buildSummary(report) {
    const group = createElement('div', 'report-summary');
    const netType = report.netCashflow >= 0 ? 'income' : 'expense';
    group.append(
      this.#buildStat('Total pemasukan', formatRupiah(report.totalIncome), 'income'),
      this.#buildStat('Total pengeluaran', formatRupiah(report.totalExpense), 'expense'),
      this.#buildStat('Arus kas bersih', formatSigned(report.netCashflow), netType),
    );
    return group;
  }

  #buildStat(label, value, type) {
    const card = createElement('div', 'card stat-card');
    card.append(
      createElement('h3', 'card-title', label),
      createElement('p', `amount stat-card__value amount--${type}`, value),
    );
    return card;
  }
}