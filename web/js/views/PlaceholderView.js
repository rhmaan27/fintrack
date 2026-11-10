//tampung sementara untuk layar yang belum dibangun
import { el } from "../dom/el.js";

export class PlaceholderView {
  #title;

  constructor({ title }) {
    this.#title = title;
  }

  render() {
    return el(
      "section",
      { class: "c-card" },
      el("h2", {}, this.#title),
      el("p", { class: "c-card__hint" }, "Layar ini dibangun setelah Beranda."),
    );
  }
}