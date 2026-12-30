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
  #token = 0;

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
    page.append(await this.#loadAnalysis());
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
    const token = ++this.#token;
    try {
      const report = await this.#dataService.getReport(this.#period);
      if (token !== this.#token) {
        return;
      }
      this.#content.replaceChildren(this.#buildReport(report));
    } catch (error) {
      if (token !== this.#token) {
        return;
      }
      console.error(error);
      this.#content.replaceChildren(this.#buildError('Laporan tidak dapat dimuat. Pilih periode lagi atau muat ulang halaman.'));
    }
  }

  #buildReport(report) {
    const wrapper = createElement('div', 'stack');
    if (!report) {
      wrapper.append(createElement('p', 'empty-state', 'Belum ada data laporan untuk periode ini.'));
      return wrapper;
    }

    const recap = createElement('div', 'grid grid--2');
    recap.append(
      this.#buildCategoryCard('Pengeluaran per kategori', report.expenseByCategory, 'expense', 'Belum ada pengeluaran pada periode ini.'),
      this.#buildCategoryCard('Pemasukan per kategori', report.incomeByCategory, 'income', 'Belum ada pemasukan pada periode ini.'),
    );
    wrapper.append(
      createElement('h2', 'report-title', report.label),
      this.#buildSummary(report),
      this.#buildComparison(report),
      recap,
    );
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

  #buildBarRow(label, amount, peak, type) {
    const row = createElement('li', 'cat-row');
    const head = createElement('div', 'cat-row__head');
    head.append(createElement('span', null, label), createElement('span', 'amount', formatRupiah(amount)));

    const bar = createElement('div', 'cat-row__bar');
    bar.setAttribute('aria-hidden', 'true');
    const fill = createElement('span', `cat-row__fill cat-row__fill--${type}`);
    fill.style.setProperty('--fill', `${peak > 0 ? Math.round((amount / peak) * 100) : 0}%`);
    bar.append(fill);

    row.append(head, bar);
    return row;
  }

  #buildComparison(report) {
    const card = createElement('section', 'card');
    card.append(createElement('h3', 'card-title', 'Perbandingan pemasukan dan pengeluaran'));
    const peak = Math.max(report.totalIncome, report.totalExpense);
    const list = createElement('ul', 'cat-list');
    list.append(
      this.#buildBarRow('Pemasukan', report.totalIncome, peak, 'income'),
      this.#buildBarRow('Pengeluaran', report.totalExpense, peak, 'expense'),
    );
    card.append(list);
    return card;
  }

  #buildCategoryCard(title, items, type, emptyText) {
    const card = createElement('section', 'card');
    card.append(createElement('h3', 'card-title', title));
    if (items.length === 0) {
      card.append(createElement('p', 'empty-state', emptyText));
      return card;
    }

    const peak = Math.max(...items.map((item) => item.amount));
    const list = createElement('ul', 'cat-list');
    items.forEach((item) => list.append(this.#buildBarRow(item.category, item.amount, peak, type)));
    card.append(list);
    return card;
  }

  #buildAnalysis(analysis) {
    const card = createElement('section', 'card analysis');
    const title = createElement('h2', 'card-title', 'Analisis pengeluaran');
    if (analysis.status === 'sample') {
      title.append(' ', createElement('span', 'badge', 'Contoh'));
    }

    const metrics = [
      ['Hari pengamatan', `${analysis.observedDays} hari`],
      ['Rata-rata 7 hari', formatRupiah(analysis.avg7)],
      ['Rata-rata 30 hari', formatRupiah(analysis.avg30)],
      ['Baseline harian', formatRupiah(analysis.baseline)],
      ['Estimasi saldo habis', `Sekitar ${analysis.estimatedDays} hari`],
      ['Tingkat keandalan', analysis.reliability],
    ];
    const list = createElement('dl', 'analysis__metrics');
    metrics.forEach(([term, value]) => {
      const row = createElement('div', 'analysis__metric');
      row.append(createElement('dt', null, term), createElement('dd', null, value));
      list.append(row);
    });

    const notes = createElement('ul', 'analysis__notes');
    analysis.reliabilityNotes.forEach((note) => notes.append(createElement('li', null, note)));

    const pattern = createElement('ul', 'analysis__pattern');
    analysis.dayPattern.forEach((entry) => {
      pattern.append(createElement('li', null, `${entry.day}: ×${factorFormat.format(entry.factor)}`));
    });

    card.append(
      title,
      list,
      createElement('h3', 'card-title', 'Catatan keandalan'),
      notes,
      createElement('h3', 'card-title', 'Pola hari'),
      pattern,
    );
    return card;
  }

  async #loadAnalysis() {
    try {
      return this.#buildAnalysis(await this.#dataService.getAnalysis());
    } catch (error) {
      console.error(error);
      return this.#buildError('Analisis pengeluaran tidak dapat dimuat.');
    }
  }

  #buildError(text) {
    const error = createElement('p', 'alert alert--danger', text);
    error.setAttribute('role', 'alert');
    return error;
  }
}