const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class SettingsController {
  #dataService;
  #notice;
  #profile;
  #fields = {};

  constructor(dataService, { notice } = {}) {
    this.#dataService = dataService;
    this.#notice = notice;
  }

  async render() {
    const page = createElement('section', 'page stack');
    page.dataset.page = 'settings';
    page.append(this.#buildHeader());

    if (this.#notice) {
      page.append(this.#buildNotice(this.#notice));
    }

    this.#profile = await this.#dataService.getProfile();
    page.append(this.#buildForm());
    return page;
  }

  #buildHeader() {
    const header = createElement('div', 'page-header');
    header.append(createElement('h1', null, 'Settings'));
    return header;
  }

  #buildNotice(text) {
    const notice = createElement('p', 'alert alert--info', text);
    notice.setAttribute('role', 'note');
    return notice;
  }

  #buildForm() {
    const form = createElement('form', 'card settings-form');
    form.noValidate = true;
    form.setAttribute('aria-label', 'Pengaturan profil');

    const name = createElement('input');
    name.type = 'text';
    name.name = 'displayName';
    name.autocomplete = 'nickname';
    name.value = this.#profile.displayName;

    const balance = createElement('input');
    balance.type = 'text';
    balance.name = 'openingBalance';
    balance.inputMode = 'numeric';
    balance.value = String(this.#profile.openingBalance);

    const date = createElement('input');
    date.type = 'date';
    date.name = 'trackingStartDate';
    date.max = this.#profile.today;
    date.value = this.#profile.trackingStartDate;

    const submit = createElement('button', 'btn btn-primary', 'Simpan pengaturan');
    submit.type = 'submit';

    form.append(
      this.#buildField('displayName', 'setting-name', 'Nama tampilan', name),
      this.#buildField('openingBalance', 'setting-balance', 'Saldo awal (Rp)', balance, 'Saldo pada awal tanggal mulai pencatatan, sebelum transaksi pada tanggal tersebut.'),
      this.#buildField('trackingStartDate', 'setting-date', 'Tanggal mulai pencatatan', date),
      submit,
    );
    form.addEventListener('submit', (event) => event.preventDefault());
    return form;
  }

  #buildField(name, id, labelText, control, hint) {
    const field = createElement('div', 'form-field');
    const label = createElement('label', null, labelText);
    label.htmlFor = id;
    control.id = id;

    const error = createElement('p', 'form-error');
    error.id = `${id}-error`;
    const describedBy = [];
    if (hint) {
      const hintNode = createElement('p', 'form-hint', hint);
      hintNode.id = `${id}-hint`;
      describedBy.push(hintNode.id);
      field.append(label, control, hintNode, error);
    } else {
      field.append(label, control, error);
    }
    describedBy.push(error.id);
    control.setAttribute('aria-describedby', describedBy.join(' '));

    this.#fields[name] = { control, error };
    return field;
  }
}