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

const SVG_NS = 'http://www.w3.org/2000/svg';

const CHART = Object.freeze({
  width: 320,
  height: 180,
  padding: 8,
  baseline: 150,
  maxBar: 130,
});

const svgElement = (tag, attributes = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)));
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

    try {
      const data = await this.#dataService.getDashboardData();
      page.append(...this.#buildSections(data));
    } catch (error) {
      console.error(error);
      page.append(this.#buildError());
    }
    return page;
  }

  #buildSections(data) {
    return [
      this.#buildNotice(data.notice),
      this.#buildSummary(data.summary),
      this.#buildQuickAdd(),
      this.#buildTwoColumns(this.#buildChart(data.cashflow), this.#buildCategories(data.categorySpending)),
      this.#buildTwoColumns(this.#buildTransactions(data.recentTransactions), this.#buildResilience(data.resilience)),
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

  #buildSummary(summary) {
    const group = createElement('div', 'dashboard-summary');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Ringkasan keuangan');
    group.append(
      this.#buildStatCard('Saldo saat ini', summary.currentBalance),
      this.#buildStatCard('Total pemasukan', summary.totalIncome, 'income'),
      this.#buildStatCard('Total pengeluaran', summary.totalExpense, 'expense'),
      this.#buildStatCard('Pengeluaran hari ini', summary.todayExpense, 'expense'),
    );
    return group;
  }

  #buildResilience(resilience) {
    const card = createElement('section', 'card');
    const title = createElement('h2', 'card-title', 'Estimasi ketahanan saldo');
    if (resilience.status === 'sample') {
      title.append(' ', createElement('span', 'badge', 'Contoh'));
    }
    card.append(
      title,
      createElement('p', 'stat-card__value', `Sekitar ${resilience.estimatedDays} hari`),
      createElement('p', 'form-hint', `Tingkat keandalan: ${resilience.reliability}`),
    );
    return card;
  }

  #buildTransactionRow(transaction) {
    const row = createElement('li', 'tx-row');
    const info = createElement('div', 'tx-row__info');
    const date = createElement('time', 'tx-row__date', formatDate(transaction.transactionDate));
    date.dateTime = transaction.transactionDate;
    info.append(createElement('span', 'tx-row__title', transaction.title), date);

    const sign = transaction.type === 'income' ? '+' : '−';
    row.append(
      info,
      createElement('span', `amount amount--${transaction.type}`, `${sign}${formatRupiah(transaction.totalAmount)}`),
    );
    return row;
  }

  #buildTransactions(transactions) {
    const card = createElement('section', 'card');
    card.append(createElement('h2', 'card-title', 'Transaksi terbaru'));

    if (transactions.length === 0) {
      card.append(createElement('p', 'empty-state', 'Belum ada transaksi.'));
      return card;
    }

    const list = createElement('ul', 'tx-list');
    transactions.forEach((transaction) => list.append(this.#buildTransactionRow(transaction)));
    card.append(list);
    return card;
  }

  #buildCategories(categories) {
    const card = createElement('section', 'card');
    card.append(createElement('h2', 'card-title', 'Pengeluaran per kategori'));

    if (categories.length === 0) {
      card.append(createElement('p', 'empty-state', 'Belum ada pengeluaran.'));
      return card;
    }

    const peak = Math.max(...categories.map((item) => item.amount));
    const list = createElement('ul', 'cat-list');
    categories.forEach((item) => {
      const row = createElement('li', 'cat-row');
      const head = createElement('div', 'cat-row__head');
      head.append(createElement('span', null, item.category), createElement('span', 'amount', formatRupiah(item.amount)));

      const bar = createElement('div', 'cat-row__bar');
      bar.setAttribute('aria-hidden', 'true');
      const fill = createElement('span', 'cat-row__fill');
      fill.style.setProperty('--fill', `${peak > 0 ? Math.round((item.amount / peak) * 100) : 0}%`);
      bar.append(fill);

      row.append(head, bar);
      list.append(row);
    });
    card.append(list);
    return card;
  }

  #buildChart(cashflow) {
    const card = createElement('section', 'card');
    card.append(createElement('h2', 'card-title', 'Pemasukan vs pengeluaran'));

    const peak = Math.max(0, ...cashflow.flatMap((point) => [point.income, point.expense]));
    if (peak === 0) {
      card.append(createElement('p', 'empty-state', 'Belum ada data grafik.'));
      return card;
    }

    const svg = svgElement('svg', { viewBox: `0 0 ${CHART.width} ${CHART.height}`, class: 'chart' });
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', this.#describeChart(cashflow));
    svg.append(this.#buildChartAxis(cashflow), this.#buildBars(cashflow, peak));
    card.append(svg, this.#buildLegend());
    return card;
  }

  #buildBars(cashflow, peak) {
    const group = svgElement('g');
    const slot = (CHART.width - CHART.padding * 2) / cashflow.length;
    const barWidth = slot * 0.3;
    cashflow.forEach((point, index) => {
      const left = CHART.padding + slot * index + (slot - barWidth * 2 - 2) / 2;
      group.append(
        this.#buildBar(left, point.income, peak, barWidth, 'income'),
        this.#buildBar(left + barWidth + 2, point.expense, peak, barWidth, 'expense'),
      );
    });
    return group;
  }

  #buildBar(x, amount, peak, width, type) {
    const height = (amount / peak) * CHART.maxBar;
    return svgElement('rect', {
      x,
      y: CHART.baseline - height,
      width,
      height,
      rx: 2,
      class: `chart-bar chart-bar--${type}`,
    });
  }

  #buildChartAxis(cashflow) {
    const group = svgElement('g');
    group.append(
      svgElement('line', {
        x1: CHART.padding,
        x2: CHART.width - CHART.padding,
        y1: CHART.baseline,
        y2: CHART.baseline,
        class: 'chart-axis',
      }),
    );

    const slot = (CHART.width - CHART.padding * 2) / cashflow.length;
    cashflow.forEach((point, index) => {
      const label = svgElement('text', {
        x: CHART.padding + slot * index + slot / 2,
        y: CHART.baseline + 18,
        'text-anchor': 'middle',
        class: 'chart-label',
      });
      label.textContent = point.label;
      group.append(label);
    });
    return group;
  }

  #buildLegend() {
    const legend = createElement('ul', 'chart-legend');
    [['income', 'Pemasukan'], ['expense', 'Pengeluaran']].forEach(([type, label]) => {
      legend.append(createElement('li', `chart-legend__item chart-legend__item--${type}`, label));
    });
    return legend;
  }

  #describeChart(cashflow) {
    const parts = cashflow.map(
      (point) => `${point.label}: pemasukan ${formatRupiah(point.income)}, pengeluaran ${formatRupiah(point.expense)}`,
    );
    return `Grafik batang pemasukan dan pengeluaran per periode. ${parts.join('. ')}.`;
  }

  #buildQuickAdd() {
    const card = createElement('section', 'card quick-add');
    const link = createElement('a', 'btn btn-primary', 'Catat transaksi');
    link.href = '#/transactions';
    card.append(
      createElement('h2', 'card-title', 'Catat transaksi baru'),
      createElement('p', 'form-hint', 'Catat pemasukan atau pengeluaran baru dari halaman Transaksi.'),
      link,
    );
    return card;
  }

  #buildTwoColumns(first, second) {
    const grid = createElement('div', 'grid grid--2');
    grid.append(first, second);
    return grid;
  }

  #buildError() {
    const error = createElement('p', 'alert alert--danger', 'Data dashboard tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.');
    error.setAttribute('role', 'alert');
    return error;
  }
}