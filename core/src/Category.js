// kategori pengeluaran. kode sama dengan benih tabel categories di database
export class Category {
  static UNCATEGORIZED = new Category("uncategorized", "Belum dikategorikan");
  static FOOD = new Category("food", "Makanan");
  static SNACK = new Category("snack", "Jajan");
  static FUEL = new Category("fuel", "Bensin");
  static SHOPPING = new Category("shopping", "Belanja");
  static TOPUP = new Category("topup", "Top up");

  #code;
  #name;

  /**
   * @param {string} code kode tetap berbahasa Inggris, misalnya "fuel"
   * @param {string} name nama tampilan berbahasa Indonesia, misalnya "Bensin"
   */
  constructor(code, name) {
    if (typeof code !== "string" || code === "" || typeof name !== "string" || name === "") {
      throw new TypeError("Kategori butuh kode dan nama berupa teks tidak kosong.");
    }
    this.#code = code;
    this.#name = name;
  }

  get code() {
    return this.#code;
  }

  get name() {
    return this.#name;
  }

  isUncategorized() {
    return this.#code === Category.UNCATEGORIZED.code;
  }

  equals(other) {
    return other instanceof Category && this.#code === other.code;
  }
}