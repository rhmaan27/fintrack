// memasang tampilan sesuai rute dan menandai menu yang aktif
import { Router } from "./Router.js";

export class App {
  #root;
  #navigation;
  #router;
  #routes;

  /**
   * @param {object} options
   * @param {HTMLElement} options.root tempat tampilan dipasang
   * @param {HTMLElement} options.navigation elemen menu berisi tautan 
   * @param {Router} options.router
   * @param {Map<string, () => {render: () => Node}>} options.routes nama rute ke pembuat tampilan
   */
  constructor({ root, navigation, router, routes }) {
    this.#root = root;
    this.#navigation = navigation;
    this.#router = router;
    this.#routes = routes;
  }

  start() {
    this.#router.onChange(() => this.#show());
    this.#show();
  }

  #show() {
    const requested_route = this.#router.current_route;
    const route_name = this.#routes.has(requested_route) ? requested_route : Router.DEFAULT_ROUTE;
    const view = this.#routes.get(route_name)();
    this.#root.replaceChildren(view.render());
    this.#markActiveLink(route_name);
  }

  #markActiveLink(route_name) {
    for (const link of this.#navigation.querySelectorAll("a")) {
      if (link.getAttribute("href") === `#${route_name}`) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }
}