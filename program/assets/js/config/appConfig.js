const route = (id, title) => Object.freeze({ id, title, hash: `#/${id}` });

export const APP_CONFIG = Object.freeze({
  appName: 'Fintrack',
  loginPage: 'login.html',
  defaultRouteId: 'dashboard',
  routes: Object.freeze([
    route('dashboard', 'Dashboard'),
    route('transactions', 'Transactions'),
    route('reports', 'Reports'),
    route('settings', 'Settings'),
    route('onboarding', 'Onboarding'),
  ]),
});