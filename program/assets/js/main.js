import { APP_CONFIG } from './config/appConfig.js';
import { DashboardController } from './controllers/DashboardController.js';
import { TransactionsController } from './controllers/TransactionsController.js';
import { ReportsController } from './controllers/ReportsController.js';
import { SettingsController } from './controllers/SettingsController.js';
import { OnboardingController } from './controllers/OnboardingController.js';
import { DEMO_NOTICE, MockDataService } from './dev/MockDataService.js';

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
      window.location.replace(this.#defaultRoute.hash);
      return;
    }

    this.#onNavigate(route);
  }
}

class AppShell {
  #config;
  #controllers;
  #content;
  #navLinks;
  #hasRendered = false;
  #renderToken = 0;

  constructor(config, controllers = {}) {
    this.#config = config;
    this.#controllers = controllers;
    this.#content = document.getElementById('app-content');
    this.#navLinks = Array.from(document.querySelectorAll('.app-nav a[data-route]'));
  }

  get isReady() {
    return this.#content !== null;
  }

  async showRoute(route) {
    const token = ++this.#renderToken;
    this.#markActiveNav(route);
    document.title = `${route.title} — ${this.#config.appName}`;

    const createController = this.#controllers[route.id];
    const placeholder = createController ? 'Memuat halaman…' : undefined;
    this.#content.replaceChildren(this.#buildPageSkeleton(route, placeholder));

    if (this.#hasRendered) {
      this.#content.focus();
    }
    this.#hasRendered = true;

    if (createController) {
      const page = await createController().render();
      if (token === this.#renderToken) {
        this.#content.replaceChildren(page);
      }
    }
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

  #buildPageSkeleton(route, text = `Halaman ${route.title} sedang disiapkan.`) {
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
    message.textContent = text;
    card.append(message);

    section.append(header, card);
    return section;
  }
}

function bootstrap() {
  const shell = new AppShell(APP_CONFIG, {
    dashboard: () => new DashboardController(new MockDataService()),
    transactions: () => new TransactionsController(new MockDataService(), { notice: DEMO_NOTICE }),
    reports: () => new ReportsController(new MockDataService(), { notice: DEMO_NOTICE }),
    settings: () => new SettingsController(new MockDataService(), { notice: DEMO_NOTICE }),
    onboarding: () => new OnboardingController(new MockDataService(), { notice: DEMO_NOTICE }),
  });

  if (!shell.isReady) {
    console.error('Elemen #app-content tidak ditemukan di halaman ini.');
    return;
  }

  const router = new HashRouter({
    routes: APP_CONFIG.routes,
    defaultRouteId: APP_CONFIG.defaultRouteId,
    onNavigate: (route) => {
      shell.showRoute(route).catch((error) => console.error(error));
    },
  });
  router.start();
}

bootstrap();