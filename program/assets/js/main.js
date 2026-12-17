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

function bootstrap() {
  const content = document.getElementById('app-content');

  if (!content) {
    console.error('Elemen #app-content tidak ditemukan di halaman ini.');
    return;
  }

  console.info(`${APP_CONFIG.appName} siap dijalankan.`);
}

bootstrap();