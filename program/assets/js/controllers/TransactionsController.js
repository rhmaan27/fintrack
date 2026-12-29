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

const TYPE_LABELS = Object.freeze({ income: 'Pemasukan', expense: 'Pengeluaran' });

const formatRupiah = (amount) => rupiahFormat.format(amount);

const formatDate = (isoDate) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

const padNumber = (value) => String(value).padStart(3, '0');

const formatGroupNo = (displayNo) => `TRX-${padNumber(displayNo)}`;

const formatItemNo = (displayNo) => `id_${padNumber(displayNo)}`;

export class TransactionsController {
  #dataService;
  #notice;
  #listArea;
  #filterError;
  #status;
  #filters = { type: '', from: '', to: '' };
  #token = 0;

  constructor(dataService, { notice } = {}) {
    this.#dataService = dataService;
    this.#notice = notice;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'transactions';
    page.append(this.#buildHeader());

    if (this.#notice) {
      page.append(this.#buildNotice(this.#notice));
    }

    this.#status = createElement('p', 'form-hint');
    this.#status.setAttribute('role', 'status');
    this.#listArea = createElement('div', 'tx-groups-area');
    page.append(this.#buildFilters(), this.#status, this.#listArea);

    await this.#refresh();
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Transactions'));
    return header;
  }

  #buildNotice(text) {
    const notice = createElement('p', 'alert alert--info', text);
    notice.setAttribute('role', 'note');
    return notice;
  }

  async #refresh() {
    const token = ++this.#token;
    try {
      const transactions = await this.#dataService.getTransactions(this.#filters);
      if (token !== this.#token) {
        return;
      }
      this.#listArea.replaceChildren(this.#buildList(transactions));
      this.#status.textContent = this.#describeCount(transactions.length);
    } catch (error) {
      if (token !== this.#token) {
        return;
      }
      console.error(error);
      this.#listArea.replaceChildren(this.#buildError());
      this.#status.textContent = '';
    }
  }

  #describeCount(count) {
    return `${count} transaksi ditemukan.`;
  }

  #buildList(transactions) {
    if (transactions.length === 0) {
      return createElement('p', 'empty-state', this.#hasActiveFilters() ? 'Tidak ada transaksi yang cocok dengan filter.' : 'Belum ada transaksi.');
    }

    const list = createElement('ul', 'tx-groups');
    transactions.forEach((transaction) => list.append(this.#buildGroup(transaction)));
    return list;
  }

  #hasActiveFilters() {
    return Object.values(this.#filters).some(Boolean);
  }

  #buildError() {
    const error = createElement('p', 'alert alert--danger', 'Daftar transaksi tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.');
    error.setAttribute('role', 'alert');
    return error;
  }

  #buildGroup(transaction) {
    const group = createElement('li', 'card tx-group');
    const head = createElement('div', 'tx-group__head');
    const info = createElement('div', 'tx-row__info');
    const meta = createElement('div', 'tx-group__meta');
    meta.append(
      createElement('span', `badge badge--${transaction.type}`, TYPE_LABELS[transaction.type]),
      createElement('span', 'tx-group__no', formatGroupNo(transaction.displayNo)),
    );
    const date = createElement('time', 'tx-row__date', formatDate(transaction.transactionDate));
    date.dateTime = transaction.transactionDate;
    info.append(meta, createElement('span', 'tx-row__title', transaction.title), date);

    const sign = transaction.type === 'income' ? '+' : '−';
    head.append(
      info,
      createElement('span', `amount amount--${transaction.type}`, `${sign}${formatRupiah(transaction.totalAmount)}`),
    );

    const panel = this.#buildDetail(transaction);
    group.append(head, this.#buildToggle(panel), panel);
    return group;
  }

  #buildDetail(transaction) {
    const panel = createElement('div', 'tx-detail');
    panel.id = `tx-detail-${transaction.id}`;
    panel.hidden = true;

    const list = createElement('ul', 'tx-items');
    transaction.items.forEach((item) => list.append(this.#buildItemRow(item)));
    panel.append(list);

    if (transaction.unallocatedAmount > 0) {
      panel.append(this.#buildUnallocatedRow(transaction.unallocatedAmount));
    }

    if (transaction.notes) {
      panel.append(createElement('p', 'form-hint', `Catatan: ${transaction.notes}`));
    }
    return panel;
  }

  #buildItemRow(item) {
    const row = createElement('li', 'tx-item');
    const info = createElement('div', 'tx-row__info');
    info.append(
      createElement('span', 'tx-row__title', item.description),
      createElement('span', 'tx-row__date', `${formatItemNo(item.displayNo)} · ${item.category}`),
    );
    row.append(info, createElement('span', 'amount', formatRupiah(item.amount)));
    return row;
  }

  #buildUnallocatedRow(amount) {
    const row = createElement('li', 'tx-item tx-item--unallocated');
    row.append(
      createElement('span', 'tx-row__title', 'Belum dirinci'),
      createElement('span', 'amount', formatRupiah(amount)),
    );
    return row;
  }

  #buildToggle(panel) {
    const button = createElement('button', 'btn btn-secondary tx-group__toggle', 'Lihat rincian');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => {
      const isOpen = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!isOpen));
      button.textContent = isOpen ? 'Lihat rincian' : 'Sembunyikan rincian';
      panel.hidden = isOpen;
    });
    return button;
  }

  #buildFilters() {
    const form = createElement('form', 'card tx-filters');
    form.setAttribute('aria-label', 'Filter transaksi');

    const type = createElement('select');
    type.name = 'type';
    [['', 'Semua jenis'], ['income', 'Pemasukan'], ['expense', 'Pengeluaran']].forEach(([value, label]) => {
      const option = createElement('option', null, label);
      option.value = value;
      type.append(option);
    });

    const from = this.#buildDateInput('from');
    const to = this.#buildDateInput('to');

    const reset = createElement('button', 'btn btn-secondary', 'Atur ulang');
    reset.type = 'reset';

    this.#filterError = createElement('p', 'form-error');
    this.#filterError.setAttribute('role', 'alert');

    form.append(
      this.#buildField('Jenis', 'filter-type', type),
      this.#buildField('Dari tanggal', 'filter-from', from),
      this.#buildField('Sampai tanggal', 'filter-to', to),
      reset,
      this.#filterError,
    );
    form.addEventListener('change', () => this.#applyFilters(form));
    form.addEventListener('reset', () => this.#resetFilters());
    return form;
  }

  #buildField(labelText, id, control) {
    const field = createElement('div', 'form-field');
    const label = createElement('label', null, labelText);
    label.htmlFor = id;
    control.id = id;
    field.append(label, control);
    return field;
  }

  #buildDateInput(name) {
    const input = createElement('input');
    input.type = 'date';
    input.name = name;
    return input;
  }

  #applyFilters(form) {
    const data = new FormData(form);
    const filters = { type: data.get('type'), from: data.get('from'), to: data.get('to') };

    if (filters.from && filters.to && filters.from > filters.to) {
      this.#filterError.textContent = 'Tanggal awal tidak boleh setelah tanggal akhir.';
      return;
    }

    this.#filterError.textContent = '';
    this.#filters = filters;
    this.#refresh();
  }

  #resetFilters() {
    this.#filterError.textContent = '';
    this.#filters = { type: '', from: '', to: '' };
    this.#refresh();
  }
}