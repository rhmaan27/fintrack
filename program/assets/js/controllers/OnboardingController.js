const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class OnboardingController {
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

    form.append(
      this.#buildField('openingBalance', 'onboarding-balance', 'Saldo awal (Rp)', balance),
      this.#buildField('trackingStartDate', 'onboarding-date', 'Tanggal mulai pencatatan', date),
      submit,
    );
    form.addEventListener('submit', (event) => event.preventDefault());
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
}