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
      form.addEventListener('submit', (event) => this.#handleSubmit(event));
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
  }

  #handleSubmit(event) {
    // Cegah pengiriman bawaan browser: data form tidak boleh masuk ke URL.
    event.preventDefault();
    this.#setMessage(MESSAGES.notConnected, 'info');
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