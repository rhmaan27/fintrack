// navigasi dengan hash polos (#beranda, #riwayat, #pengaturan)
export class Router {
  static DEFAULT_ROUTE = "beranda";

  #window_object;

  constructor(window_object) {
    this.#window_object = window_object;
  }

  /** Nama rute dari hash saat ini; kosong berarti rute awal. */
  get current_route() {
    const route_name = this.#window_object.location.hash.slice(1);
    return route_name === "" ? Router.DEFAULT_ROUTE : route_name;
  }

  onChange(listener) {
    this.#window_object.addEventListener("hashchange", () => listener(this.current_route));
  }
}