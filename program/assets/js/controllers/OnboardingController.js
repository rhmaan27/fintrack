const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const MESSAGES = Object.freeze({
  balanceRequired: 'Saldo awal wajib diisi.',
  balanceInvalid: 'Saldo awal harus berupa bilangan bulat Rp0 atau lebih.',
  dateRequired: 'Tanggal mulai wajib diisi.',
  dateFuture: 'Tanggal mulai tidak boleh lebih besar dari hari ini.',
  done: 'Data awal valid. Belum disimpan karena aplikasi masih memakai data demo.',
});

export class OnboardingController {
  #dataService;
  #notice;
  #profile;
  #fields = {};
  #message;
  #next;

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

    this.#profile = await this.#dataService.getProfile();
    page.append(this.#buildForm());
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

  #buildForm() {
    const form = createElement('form', 'card settings-form');
    form.noValidate = true;
    form.setAttribute('aria-label', 'Saldo awal dan tanggal mulai');
    form.append(
      createElement('p', 'form-hint', 'Saldo awal adalah saldo Anda pada awal tanggal mulai pencatatan, sebelum transaksi pada tanggal tersebut.'),
    );

    const balance = createElement('input');
    balance.type = 'text';
    balance.name = 'openingBalance';
    balance.inputMode = 'numeric';
    balance.value = '0';

    const date = createElement('input');
    date.type = 'date';
    date.name = 'trackingStartDate';
    date.max = this.#profile.today;
    date.value = this.#profile.today;

    const submit = createElement('button', 'btn btn-primary', 'Lanjutkan');
    submit.type = 'submit';

    this.#message = createElement('p', 'alert');
    this.#message.setAttribute('role', 'status');
    this.#message.hidden = true;

    this.#next = createElement('a', 'btn btn-secondary', 'Lanjut ke Dashboard');
    this.#next.href = '#/dashboard';
    this.#next.hidden = true;

    form.append(
      this.#buildField('openingBalance', 'onboarding-balance', 'Saldo awal (Rp)', balance),
      this.#buildField('trackingStartDate', 'onboarding-date', 'Tanggal mulai pencatatan', date),
      submit,
      this.#message,
      this.#next,
    );
    form.addEventListener('submit', (event) => this.#handleSubmit(event, form));
    return form;
  }

  #buildField(name, id, labelText, control) {
    const field = createElement('div', 'form-field');
    const label = createElement('label', null, labelText);
    label.htmlFor = id;
    control.id = id;

    const error = createElement('p', 'form-error');
    error.id = `${id}-error`;
    control.setAttribute('aria-describedby', error.id);

    field.append(label, control, error);
    this.#fields[name] = { control, error };
    return field;
  }

  #findErrors(values) {
    const errors = {};
    const balance = String(values.openingBalance ?? '').trim();
    if (balance === '') {
      errors.openingBalance = MESSAGES.balanceRequired;
    } else if (!/^\d+$/.test(balance) || !Number.isSafeInteger(Number(balance))) {
      errors.openingBalance = MESSAGES.balanceInvalid;
    }

    const date = values.trackingStartDate;
    if (!date) {
      errors.trackingStartDate = MESSAGES.dateRequired;
    } else if (date > this.#profile.today) {
      errors.trackingStartDate = MESSAGES.dateFuture;
    }
    return errors;
  }

  #showErrors(errors) {
    let firstInvalid = null;
    Object.entries(this.#fields).forEach(([name, { control, error }]) => {
      const text = errors[name] ?? '';
      error.textContent = text;
      if (text) {
        control.setAttribute('aria-invalid', 'true');
        firstInvalid ??= control;
      } else {
        control.removeAttribute('aria-invalid');
      }
    });
    firstInvalid?.focus();
  }

  #handleSubmit(event, form) {
    event.preventDefault();
    const errors = this.#findErrors(Object.fromEntries(new FormData(form)));
    this.#showErrors(errors);

    const valid = Object.keys(errors).length === 0;
    this.#message.textContent = valid ? MESSAGES.done : '';
    this.#message.className = valid ? 'alert alert--success' : 'alert';
    this.#message.hidden = !valid;
    this.#next.hidden = !valid;
  }
}