// merapikan nama item (bagian 7.4, langkah 1 dan 2)
const DEFAULT_OPENING_VERBS = ["isi", "beli", "bayar"];
const WHITESPACE_PATTERN = /\s+/;

export class ItemNameNormalizer {
  #opening_verbs;

  /** @param {string[]} [opening_verbs] kata kerja pembuka huruf kecil yang boleh dibuang */
  constructor(opening_verbs = DEFAULT_OPENING_VERBS) {
    this.#opening_verbs = new Set(opening_verbs);
  }

  /**
   * Huruf kecil, spasi tunggal, lalu buang satu kata kerja pembuka
   * hanya bila masih ada kata lain ("isi bensin" jadi "bensin", "isi" tetap "isi")
   * @param {string} raw_name
   * @returns {string} nama rapi, string kosong bila masukan kosong
   * @throws {TypeError} bila raw_name bukan string
   */
  normalize(raw_name) {
    if (typeof raw_name !== "string") {
      throw new TypeError("Nama item harus berupa string.");
    }

    const words = raw_name.trim().toLowerCase().split(WHITESPACE_PATTERN).filter((word) => word !== "");
    const has_opening_verb = words.length > 1 && this.#opening_verbs.has(words[0]);
    return (has_opening_verb ? words.slice(1) : words).join(" ");
  }
}