// membaca teks nominal ("5rb", "1,5jt", "5.000") menjadi Money (K50, bagian 7.2)
// hanya membaca satu nominal. keputusan "ambigu, tanyakan" untuk kalimat utuh milik ExpenseTextParser
import { Money } from "./Money.js";

const PREFIX_PATTERN = /^rp\.?\s*/;
const NUMBER_PATTERN = /^(\d+(?:[.,]\d+)*)\s*([a-z]*)$/;
const SEPARATOR_PATTERN = /[.,]/;
const FIRST_GROUP_PATTERN = /^[1-9]\d{0,2}$/;
const THOUSANDS_GROUP_PATTERN = /^\d{3}$/;

const SUFFIX_MULTIPLIERS = new Map([
  ["rb", 1000],
  ["k", 1000],
  ["ribu", 1000],
  ["jt", 1000000],
  ["juta", 1000000],
]);

export class AmountParser {
  /**
   * @param {string} text satu nominal, misalnya "5rb", "5 ribu", "Rp50.000"
   * @returns {Money[] | null} null bila bukan nominal; satu Money bila jelas
   *   lebih dari satu Money bila ambigu (misalnya "2.500rb" bisa 2.500 atau 2.500.000)
   * @throws {TypeError} bila text bukan string
   */
  parse(text) {
    if (typeof text !== "string") {
      throw new TypeError("Teks nominal harus berupa string.");
    }

    const normalized_text = text.trim().toLowerCase().replace(PREFIX_PATTERN, "");
    const matched = NUMBER_PATTERN.exec(normalized_text);
    if (matched === null) {
      return null;
    }

    const [, number_text, suffix] = matched;
    const has_both_separators = number_text.includes(".") && number_text.includes(",");
    const has_unknown_suffix = suffix !== "" && !SUFFIX_MULTIPLIERS.has(suffix);
    if (has_both_separators || has_unknown_suffix) {
      return null;
    }

    const parts = number_text.split(SEPARATOR_PATTERN);
    const rupiah_values =
      suffix === ""
        ? this.#readPlainNumber(parts)
        : this.#readSuffixedNumber(parts, SUFFIX_MULTIPLIERS.get(suffix));

    // nilai di luar bilangan bulat aman dibuang supaya Money tidak melempar galat
    const money_candidates = rupiah_values
      .filter((rupiah) => Number.isSafeInteger(rupiah))
      .map((rupiah) => new Money(rupiah));
    return money_candidates.length === 0 ? null : money_candidates;
  }

  // tanpa akhiran: hanya rupiah penuh (empat digit atau lebih) atau pemisah ribuan
  // angka polos 1 sampai 3 digit bukan nominal. nol selalu nominal (0 rupiah atau 0 ribu sama saja)
  #readPlainNumber(parts) {
    if (parts.length > 1) {
      return this.#isThousandsGrouped(parts) ? [Number(parts.join(""))] : [];
    }

    const value = Number(parts[0]);
    if (value === 0) {
      return [0];
    }
    const has_leading_zero = parts[0].startsWith("0");
    return !has_leading_zero && parts[0].length >= 4 ? [value] : [];
  }

  // dengan akhiran, tanda pemisah bisa desimal ("1,5jt") atau ribuan ("2.500rb") keduanya dikembalikan bila sah
  #readSuffixedNumber(parts, multiplier) {
    if (parts.length === 1) {
      return [Number(parts[0]) * multiplier];
    }
    if (parts.length > 2) {
      return [];
    }

    const [whole_part, fraction_part] = parts;
    const rupiah_values = [];
    const decimal_value = this.#readDecimal(whole_part, fraction_part, multiplier);
    if (decimal_value !== null) {
      rupiah_values.push(decimal_value);
    }
    if (this.#isThousandsGrouped(parts)) {
      rupiah_values.push(Number(whole_part + fraction_part) * multiplier);
    }
    return rupiah_values;
  }

  // hitung dengan bilangan bulat, bukan desimal: 1.1 * 1000 di JavaScript menghasilkan 1100.0000000000002
  #readDecimal(whole_part, fraction_part, multiplier) {
    const scale = 10 ** fraction_part.length;
    const scaled_fraction = Number(fraction_part) * multiplier;
    if (scaled_fraction % scale !== 0) {
      return null;
    }
    return Number(whole_part) * multiplier + scaled_fraction / scale;
  }

  #isThousandsGrouped(parts) {
    const rest_groups = parts.slice(1);
    return FIRST_GROUP_PATTERN.test(parts[0]) && rest_groups.every((group) => THOUSANDS_GROUP_PATTERN.test(group));
  }
}