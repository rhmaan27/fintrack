//layar beranda. hanya menggambar data yang diberikan, logika menyusul di presenter
import { el } from "../dom/el.js";
import { formatRupiah } from "../dom/formatRupiah.js";

export class HomeView {
  #view_model;
  #on_close_day;

  /**
   * @param {object} options
   * @param {object} options.view_model data siap tampil (nanti dari HomePresenter)
   * @param {() => void} [options.on_close_day] dipanggil saat tombol Tutup hari ditekan
   */
  constructor({ view_model, on_close_day = () => {} }) {
    this.#view_model = view_model;
    this.#on_close_day = on_close_day;
  }

  render() {
    return el(
      "div",
      { class: "l-stack" },
      this.#renderSummary(),
      this.#renderQuickRecord(),
      this.#renderCloseDay(),
      this.#renderToday(),
    );
  }

  #renderSummary() {
    const { balance, daily_allowance, forecast_text, forecast_note } = this.#view_model;
    return el(
      "section",
      { class: "c-card", "aria-label": "Sisa uang" },
      el("h2", { class: "c-card__label" }, "Sisa uang"),
      el("p", { class: "c-card__value" }, formatRupiah(balance)),
      el(
        "div",
        { class: "c-card__facts" },
        this.#renderFact("Jatah aman per hari", formatRupiah(daily_allowance)),
        this.#renderFact("Cukup sampai (perkiraan)", forecast_text),
      ),
      el("p", { class: "c-card__hint" }, forecast_note),
    );
  }

  #renderFact(label, value) {
    return el("div", {}, el("p", { class: "c-card__hint" }, label), el("p", {}, value));
  }

  #renderQuickRecord() {
    return el(
      "section",
      { class: "c-card", "aria-label": "Catat cepat" },
      el("label", { class: "c-card__label", for: "txt_sentence" }, "Catat cepat"),
      el("input", {
        class: "c-field",
        id: "txt_sentence",
        type: "text",
        autocomplete: "off",
        placeholder: "bensin 50rb makan 20rb",
      }),
      el("p", { class: "c-card__hint", "aria-live": "polite" }, "Pratinjau tampil di sini saat mengetik."),
    );
  }

  #renderCloseDay() {
    return el(
      "section",
      { class: "c-card", "aria-label": "Tutup hari" },
      el(
        "button",
        { class: "c-button c-button--secondary c-button--block", type: "button", onclick: this.#on_close_day },
        "Tutup hari",
      ),
      el("p", { class: "c-card__hint" }, "Isi saldo tiap dompet, sekitar 1 menit."),
    );
  }

  #renderToday() {
    const { today, unallocated_today } = this.#view_model;
    const transaction_rows = today.flatMap((transaction) => [
      el(
        "div",
        { class: "c-card__row" },
        el("strong", {}, transaction.code),
        el("strong", {}, formatRupiah(transaction.total)),
      ),
      ...transaction.items.map((item) =>
        el(
          "div",
          { class: "c-card__row c-card__row--sub" },
          el("span", {}, `${item.code} ${item.name}`),
          el("span", {}, formatRupiah(item.amount)),
        ),
      ),
    ]);
    const unallocated_row =
      unallocated_today > 0
        ? el(
            "div",
            { class: "c-card__row c-card__row--pending" },
            el("span", {}, "Belum dirinci"),
            el("span", {}, formatRupiah(unallocated_today)),
          )
        : null;

    return el(
      "section",
      { class: "c-card", "aria-label": "Hari ini" },
      el("h2", { class: "c-card__label" }, "Hari ini"),
      ...transaction_rows,
      unallocated_row,
    );
  }
}