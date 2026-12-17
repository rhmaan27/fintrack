/**
 * Fintrack — entry point aplikasi (FE-03).
 *
 * Tanggung jawab file ini:
 *  - menjalankan hash router untuk #/dashboard, #/transactions, #/reports, #/settings
 *  - menandai menu aktif (aria-current="page") dan memperbarui judul tab
 *  - menampilkan kerangka tiap halaman
 *
 * Belum termasuk: pengecekan sesi (AUTH-3), controller halaman, dan data.
 * Semua itu ditambahkan pada task berikutnya.
 */

import { APP_CONFIG } from './config/appConfig.js';

/** Router berbasis hash. Hanya mengenali rute yang diberikan konfigurasi. */
class HashRouter {
  #routes;
  #defaultRoute;
  #onNavigate;

  constructor({ routes, defaultRouteId, onNavigate }) {
    this.#routes = routes;
    this.#defaultRoute = routes.find((route) => route.id === defaultRouteId);
    this.#onNavigate = onNavigate;

    if (!this.#defaultRoute) {
      throw new Error(`Rute default "${defaultRouteId}" tidak ada dalam daftar rute.`);
    }
  }

  start() {
    window.addEventListener('hashchange', () => this.#resolve());
    this.#resolve();
  }

  #resolve() {
    const match = window.location.hash.match(/^#\/([a-z]+)\/?$/);
    const route = match ? this.#routes.find((item) => item.id === match[1]) : null;

    if (!route) {
      // Hash kosong atau tidak dikenal: ganti dengan rute default tanpa menambah riwayat.
      window.location.replace(this.#defaultRoute.hash);
      return;
    }

    this.#onNavigate(route);
  }
}

/** Mengatur kerangka aplikasi: menu aktif, judul, dan isi halaman. */
class AppShell {
  #config;
  #content;
  #navLinks;
  #hasRendered = false;

  constructor(config) {
    this.#config = config;
    this.#content = document.getElementById('app-content');
    this.#navLinks = Array.from(document.querySelectorAll('.app-nav a[data-route]'));
  }

  get isReady() {
    return this.#content !== null;
  }

  showRoute(route) {
    this.#markActiveNav(route);
    document.title = `${route.title} — ${this.#config.appName}`;
    this.#content.replaceChildren(this.#buildPageSkeleton(route));

    // Pindahkan fokus ke konten hanya saat berpindah halaman, bukan saat pertama dimuat.
    if (this.#hasRendered) {
      this.#content.focus();
    }
    this.#hasRendered = true;
  }

  #markActiveNav(route) {
    this.#navLinks.forEach((link) => {
      if (link.dataset.route === route.id) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  #buildPageSkeleton(route) {
    const section = document.createElement('section');
    section.className = 'page stack';
    section.dataset.page = route.id;

    const header = document.createElement('div');
    header.className = 'page-header';
    const title = document.createElement('h1');
    title.textContent = route.title;
    header.append(title);

    const card = document.createElement('div');
    card.className = 'card';
    const message = document.createElement('p');
    message.className = 'empty-state';
    message.textContent = `Halaman ${route.title} sedang disiapkan.`;
    card.append(message);

    section.append(header, card);
    return section;
  }
}

function bootstrap() {
  const shell = new AppShell(APP_CONFIG);

  if (!shell.isReady) {
    console.error('Elemen #app-content tidak ditemukan di halaman ini.');
    return;
  }

  const router = new HashRouter({
    routes: APP_CONFIG.routes,
    defaultRouteId: APP_CONFIG.defaultRouteId,
    onNavigate: (route) => shell.showRoute(route),
  });
  router.start();
}

bootstrap();