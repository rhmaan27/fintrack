// nilai uang dalam bilangan bulat rupiah (K17). objek nilai: tidak berubah setelah dibuat
export class Money {
  #rupiah;

  /**
   * @param {number} rupiah bilangan bulat rupiah; desimal atau bukan angka ditolak
   * @throws {RangeError} bila nilai bukan bilangan bulat
   */
  constructor(rupiah) {
    if (!Number.isSafeInteger(rupiah)) {
      throw new RangeError("Uang harus bilangan bulat rupiah.");
    }
    this.#rupiah = rupiah;
  }

  get rupiah() {
    return this.#rupiah;
  }

  /** @param {Money} other @returns {Money} objek baru, objek ini tidak berubah */
  add(other) {
    return new Money(this.#rupiah + other.rupiah);
  }

  /** @param {Money} other @returns {Money} objek baru, hasil boleh negatif (misalnya selisih saldo) */
  subtract(other) {
    return new Money(this.#rupiah - other.rupiah);
  }

  isPositive() {
    return this.#rupiah > 0;
  }

  /** @param {Money} other */
  isGreaterThan(other) {
    return this.#rupiah > other.rupiah;
  }

  // === membandingkan alamat objek, bukan isinya, jadi objek nilai perlu equals.
  equals(other) {
    return other instanceof Money && this.#rupiah === other.rupiah;
  }
}