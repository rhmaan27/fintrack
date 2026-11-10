// mencari kategori dari nama item lewat kamus kata kunci (bagian 7.4, langkah 3)
// kategori tidak pernah menghalangi penyimpanan: tidak ketemu berarti "Belum dikategorikan" (K10)
import { Category } from "./Category.js";

export class CategoryResolver {
  #category_by_word;

  /** @param {Map<string, Category>} category_by_word kata kunci huruf kecil ke kategori */
  constructor(category_by_word) {
    // disalin supaya perubahan Map asli di luar tidak mengubah resolver
    this.#category_by_word = new Map(category_by_word);
  }

  /** kamus awal dari wawancara (bagian 7.4). */
  static createDefault() {
    return new CategoryResolver(
      new Map([
        ["makan", Category.FOOD],
        ["jajan", Category.SNACK],
        ["bensin", Category.FUEL],
        ["pertamax", Category.FUEL],
        ["pertalite", Category.FUEL],
        ["belanja", Category.SHOPPING],
        ["bahan", Category.SHOPPING],
        ["sepatu", Category.SHOPPING],
        ["pakaian", Category.SHOPPING],
        ["topup", Category.TOPUP],
        ["game", Category.TOPUP],
        ["e-wallet", Category.TOPUP],
      ]),
    );
  }

  /**
   * urutan pencarian: seluruh nama, nama tanpa spasi ("top up" jadi "topup"), lalu tiap kata dari kiri
   * @param {string} item_name nama yang sudah dirapikan ItemNameNormalizer
   * @returns {Category}
   * @throws {TypeError} bila item_name bukan string
   */
  resolve(item_name) {
    if (typeof item_name !== "string") {
      throw new TypeError("Nama item harus berupa string.");
    }

    const words = item_name.split(" ");
    const search_keys = [item_name, words.join(""), ...words];
    for (const search_key of search_keys) {
      if (this.#category_by_word.has(search_key)) {
        return this.#category_by_word.get(search_key);
      }
    }
    return Category.UNCATEGORIZED;
  }
}