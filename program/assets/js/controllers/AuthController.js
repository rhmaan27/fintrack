/**
 * Fintrack — AuthController (FE-04, tahap tampilan).
 *
 * Mengatur perilaku UI halaman login.html:
 *  - berpindah antara tab Masuk dan Daftar
 *  - memeriksa kelengkapan isian di sisi tampilan
 *  - menampilkan pesan status
 *
 * Belum terhubung ke Supabase Auth (Phase 6 / FE-10). Data form tidak dikirim
 * ke mana pun, tidak disimpan, dan password tidak diproses di sini (AUTH-5).
 * Aturan password yang sebenarnya ditentukan oleh Supabase Auth.
 */

const MODES = Object.freeze({
  LOGIN: 'login',
  REGISTER: 'register',
});

const MESSAGES = Object.freeze({
  emailRequired: 'Email wajib diisi.',
  emailInvalid: 'Format email tidak valid.',
  passwordRequired: 'Password wajib diisi.',
  confirmRequired: 'Konfirmasi password wajib diisi.',
  confirmMismatch: 'Konfirmasi password tidak sama dengan password.',
  notConnected: 'Tampilan siap. Autentikasi belum terhubung ke server pada tahap ini.',
});

export class AuthController {
  #tabs;
  #panels;
  #forms;
  #message;

  constructor(root = document) {
    this.#tabs = Array.from(root.querySelectorAll('[data-auth-tab]'));
    this.#panels = Array.from(root.querySelectorAll('[data-auth-panel]'));
    this.#forms = Array.from(root.querySelectorAll('#login-form, #register-form'));
    this.#message = root.querySelector('#auth-message');
  }

  init() {
    this.#tabs.forEach((tab) => {
      tab.addEventListener('click', () => this.#showMode(tab.dataset.authTab));
    });

    this.#forms.forEach((form) => {
      form.addEventListener('submit', (event) => this.#handleSubmit(event, form));
      form.addEventListener('input', (event) => this.#clearFieldError(event.target));
    });

    this.#showMode(MODES.LOGIN);
  }

  #showMode(mode) {
    this.#tabs.forEach((tab) => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', String(active));
    });

    this.#panels.forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== mode;
    });

    this.#setMessage('');
    this.#forms.forEach((form) => this.#clearFormErrors(form));
  }

  #handleSubmit(event, form) {
    // Cegah pengiriman bawaan browser: data form tidak boleh masuk ke URL.
    event.preventDefault();
    this.#clearFormErrors(form);

    const mode = form.id === 'register-form' ? MODES.REGISTER : MODES.LOGIN;
    const problem = this.#findProblem(form, mode);

    if (problem) {
      this.#markInvalid(problem.field);
      this.#setMessage(problem.text, 'error');
      problem.field.focus();
      return;
    }

    this.#setMessage(MESSAGES.notConnected, 'info');
  }

  /** Mengembalikan masalah pertama yang ditemukan, atau null bila isian lengkap. */
  #findProblem(form, mode) {
    const email = form.elements.email;
    const password = form.elements.password;

    if (email.validity.valueMissing) {
      return { field: email, text: MESSAGES.emailRequired };
    }
    if (email.validity.typeMismatch) {
      return { field: email, text: MESSAGES.emailInvalid };
    }
    if (password.validity.valueMissing) {
      return { field: password, text: MESSAGES.passwordRequired };
    }

    if (mode === MODES.REGISTER) {
      const confirm = form.elements.passwordConfirm;
      if (confirm.validity.valueMissing) {
        return { field: confirm, text: MESSAGES.confirmRequired };
      }
      if (confirm.value !== password.value) {
        return { field: confirm, text: MESSAGES.confirmMismatch };
      }
    }

    return null;
  }

  #markInvalid(field) {
    field.setAttribute('aria-invalid', 'true');
  }

  #clearFieldError(field) {
    if (field instanceof HTMLElement && field.hasAttribute('aria-invalid')) {
      field.removeAttribute('aria-invalid');
    }
  }

  #clearFormErrors(form) {
    form.querySelectorAll('[aria-invalid]').forEach((field) => {
      field.removeAttribute('aria-invalid');
    });
  }

  #setMessage(text, state = 'info') {
    if (!this.#message) return;
    this.#message.textContent = text;
    if (text) {
      this.#message.dataset.state = state;
    } else {
      delete this.#message.dataset.state;
    }
  }
}