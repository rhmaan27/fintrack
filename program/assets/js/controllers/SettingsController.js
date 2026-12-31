const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const formatDate = (isoDate) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

const MESSAGES = Object.freeze({
  balanceRequired: 'Saldo awal wajib diisi.',
  balanceInvalid: 'Saldo awal harus berupa bilangan bulat Rp0 atau lebih.',
  dateRequired: 'Tanggal mulai wajib diisi.',
  dateFuture: 'Tanggal mulai tidak boleh lebih besar dari hari ini.',
  dateTooLate: 'Tanggal mulai tidak boleh melewati transaksi aktif tertua',
  confirmRequired: 'Centang konfirmasi untuk melanjutkan.',
  saved: 'Pengaturan valid. Perubahan belum disimpan karena aplikasi masih memakai data demo.',
  loadFailed: 'Pengaturan tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.',
});

export class SettingsController {
  #dataService;
  #notice;
  #profile;
  #fields = {};
  #message;
  #warning;
  #confirmField;
  #dateInput;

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

    try {
      this.#profile = await this.#dataService.getProfile();
      page.append(this.#buildForm());
    } catch (error) {
      console.error(error);
      page.append(this.#buildError(MESSAGES.loadFailed));
    }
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

  #buildError(text) {
    const error = createElement('p', 'alert alert--danger', text);
    error.setAttribute('role', 'alert');
    return error;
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

    this.#dateInput = date;
    this.#warning = createElement('p', 'alert alert--warning', 'Tanggal mulai dimundurkan. Saldo awal harus menggambarkan saldo pada awal tanggal baru. Isi saldo awal baru dan beri konfirmasi.');
    this.#warning.hidden = true;

    const confirm = createElement('input');
    confirm.type = 'checkbox';
    confirm.name = 'confirm';
    this.#confirmField = this.#buildCheckField('confirm', 'setting-confirm', 'Saya mengonfirmasi saldo awal baru sesuai tanggal mulai yang baru.', confirm);
    this.#confirmField.hidden = true;

    const submit = createElement('button', 'btn btn-primary', 'Simpan pengaturan');
    submit.type = 'submit';

    this.#message = createElement('p', 'alert');
    this.#message.setAttribute('role', 'status');
    this.#message.hidden = true;

    form.append(
      this.#buildField('displayName', 'setting-name', 'Nama tampilan', name),
      this.#buildField('openingBalance', 'setting-balance', 'Saldo awal (Rp)', balance, 'Saldo pada awal tanggal mulai pencatatan, sebelum transaksi pada tanggal tersebut.'),
      this.#buildField('trackingStartDate', 'setting-date', 'Tanggal mulai pencatatan', date),
      this.#warning,
      this.#confirmField,
      submit,
      this.#message,
    );
    form.addEventListener('submit', (event) => this.#handleSubmit(event, form));
    date.addEventListener('change', () => this.#updateBackdateWarning());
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

  #buildCheckField(name, id, labelText, control) {
    const field = createElement('div', 'form-field form-check');
    const label = createElement('label', null, labelText);
    label.htmlFor = id;
    control.id = id;

    const error = createElement('p', 'form-error');
    error.id = `${id}-error`;
    control.setAttribute('aria-describedby', error.id);

    field.append(control, label, error);
    this.#fields[name] = { control, error };
    return field;
  }

  #isBackdated() {
    return Boolean(this.#dateInput.value) && this.#dateInput.value < this.#profile.trackingStartDate;
  }

  #updateBackdateWarning() {
    const backdated = this.#isBackdated();
    this.#warning.hidden = !backdated;
    this.#confirmField.hidden = !backdated;
  }

  #handleSubmit(event, form) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const errors = this.#findErrors(values);
    this.#showErrors(errors);

    if (Object.keys(errors).length > 0) {
      this.#setMessage('', null);
      return;
    }
    this.#setMessage(MESSAGES.saved, 'success');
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
    } else if (date > this.#profile.oldestActiveTransactionDate) {
      errors.trackingStartDate = `${MESSAGES.dateTooLate} (${formatDate(this.#profile.oldestActiveTransactionDate)}).`;
    }

    if (this.#isBackdated() && !values.confirm) {
      errors.confirm = MESSAGES.confirmRequired;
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

  #setMessage(text, state) {
    this.#message.textContent = text;
    this.#message.className = state ? `alert alert--${state}` : 'alert';
    this.#message.hidden = text === '';
  }
}