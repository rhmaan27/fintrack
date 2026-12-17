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

function bootstrap() {
  const content = document.getElementById('app-content');

  if (!content) {
    console.error('Elemen #app-content tidak ditemukan di halaman ini.');
    return;
  }

  const router = new HashRouter({
    routes: APP_CONFIG.routes,
    defaultRouteId: APP_CONFIG.defaultRouteId,
    onNavigate: (route) => {
      document.title = `${route.title} — ${APP_CONFIG.appName}`;
    },
  });
  router.start();
}

bootstrap();