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

    this.#listArea = createElement('div', 'tx-groups-area');
    page.append(this.#listArea);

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
    const transactions = await this.#dataService.getTransactions();
    this.#listArea.replaceChildren(this.#buildList(transactions));
  }

  #buildList(transactions) {
    if (transactions.length === 0) {
      return createElement('p', 'empty-state', 'Belum ada transaksi.');
    }

    const list = createElement('ul', 'tx-groups');
    transactions.forEach((transaction) => list.append(this.#buildGroup(transaction)));
    return list;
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
    group.append(head);
    return group;
  }
}