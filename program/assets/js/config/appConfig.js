/**
 * Fintrack — konfigurasi frontend (FE-03).
 *
 * Hanya berisi konfigurasi tampilan dan routing. Tidak memuat aturan bisnis
 * (tanggal, nominal, kategori) yang menjadi tanggung jawab program/shared/,
 * dan tidak memuat kredensial atau konfigurasi Supabase.
 */

const route = (id, title) =>
  Object.freeze({ id, title, hash: `#/${id}` });

export const APP_CONFIG = Object.freeze({
  appName: 'Fintrack',
  loginPage: 'login.html',
  defaultRouteId: 'dashboard',
  routes: Object.freeze([
    route('dashboard', 'Dashboard'),
    route('transactions', 'Transactions'),
    route('reports', 'Reports'),
    route('settings', 'Settings'),
  ]),
});