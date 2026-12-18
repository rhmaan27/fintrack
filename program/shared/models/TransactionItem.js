import { validateAmount } from '../utils/currency.js';
import {
  TEXT_LIMITS,
  hasControlCharacter,
  normalizeRequiredText,
} from '../utils/textNormalizer.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Memformat displayNo item menjadi ID tampilan (minimal 3 digit, mis. id_001).
 *
 * @param {number} displayNo
 * @returns {string}
 */
export function formatItemDisplayId(displayNo) {
  if (typeof displayNo !== 'number' || !Number.isSafeInteger(displayNo) || displayNo < 1) {
    throw new RangeError('displayNo harus berupa safe integer > 0.');
  }
  return `id_${String(displayNo).padStart(3, '0')}`;
}

/**
 * Memvalidasi dan menormalisasi payload untuk TransactionItem
 * sesuai kontrak BL-01 (§2.2, §3.3, §4, §7.1, §7.4).
 *
 * Catatan: Validasi keanggotaan kategori terhadap `type` grup (K-3 / I-4)
 * dan keunikan `id` antar-item (I-5) dilakukan di TransactionGroup dan TransactionValidator.
 *
 * @param {unknown} input
 * @returns {{ ok: true, value: { id: string, displayNo: number | null, description: string, amount: number, category: string, createdAt: string | null, updatedAt: string | null } } | { ok: false, error: { code: string, field: string, maxLength?: number, actualLength?: number } }}
 */
export function validateTransactionItemInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      error: {
        code: 'item_invalid',
        field: 'item',
        reason: 'Data item transaksi harus berupa objek.',
      },
    };
  }

  if (typeof input.id !== 'string' || !UUID_REGEX.test(input.id)) {
    return {
      ok: false,
      error: {
        code: 'id_invalid',
        field: 'id',
        reason: 'ID item transaksi harus berupa UUID yang valid.',
      },
    };
  }

  const descCheck = normalizeRequiredText(input.description, TEXT_LIMITS.DESCRIPTION);
  if (!descCheck.ok) {
    return {
      ok: false,
      error: { ...descCheck.error, field: 'description' },
    };
  }

  const amountCheck = validateAmount(input.amount);
  if (!amountCheck.ok) {
    const code =
      amountCheck.error.code === 'amount_out_of_range'
        ? 'amount_out_of_range'
        : 'amount_invalid';
    const fallbackReason =
      code === 'amount_out_of_range'
        ? 'Nominal transaksi di luar rentang yang diizinkan.'
        : 'Nominal transaksi tidak valid.';
    return {
      ok: false,
      error: {
        code,
        field: 'amount',
        reason: amountCheck.error.reason ?? fallbackReason,
      },
    };
  }

  if (
    typeof input.category !== 'string' ||
    input.category.length === 0 ||
    input.category.trim() !== input.category ||
    hasControlCharacter(input.category)
  ) {
    return {
      ok: false,
      error: {
        code: 'category_invalid',
        field: 'category',
        reason: 'Kategori harus berupa string tidak kosong tanpa spasi tepi atau karakter kontrol.',
      },
    };
  }

  let displayNo = null;
  if (input.displayNo !== undefined && input.displayNo !== null) {
    if (
      typeof input.displayNo !== 'number' ||
      !Number.isSafeInteger(input.displayNo) ||
      input.displayNo < 1
    ) {
      return {
        ok: false,
        error: {
          code: 'display_no_invalid',
          field: 'displayNo',
          reason: 'displayNo harus berupa safe integer positif.',
        },
      };
    }
    displayNo = input.displayNo;
  }

  let createdAt = null;
  if (input.createdAt !== undefined && input.createdAt !== null) {
    if (typeof input.createdAt !== 'string' || input.createdAt.trim() === '') {
      return {
        ok: false,
        error: {
          code: 'timestamp_invalid',
          field: 'createdAt',
          reason: 'createdAt harus berupa string timestamp tidak kosong.',
        },
      };
    }
    createdAt = input.createdAt;
  }

  let updatedAt = null;
  if (input.updatedAt !== undefined && input.updatedAt !== null) {
    if (typeof input.updatedAt !== 'string' || input.updatedAt.trim() === '') {
      return {
        ok: false,
        error: {
          code: 'timestamp_invalid',
          field: 'updatedAt',
          reason: 'updatedAt harus berupa string timestamp tidak kosong.',
        },
      };
    }
    updatedAt = input.updatedAt;
  }

  return {
    ok: true,
    value: {
      id: input.id,
      displayNo,
      description: descCheck.value,
      amount: amountCheck.value,
      category: input.category,
      createdAt,
      updatedAt,
    },
  };
}

/**
 * Merepresentasikan satu rincian transaksi (domain object immutable).
 * Menggunakan field privat (#) untuk menjaga invarian sesuai PRD §11.2 dan BL-01 §3.1.
 */
export class TransactionItem {
  #id;
  #displayNo;
  #description;
  #amount;
  #category;
  #createdAt;
  #updatedAt;

  /**
   * @param {object} params
   * @param {string} params.id - UUID item transaksi dari client.
   * @param {string} params.description - Deskripsi item (1–100 code point setelah normalisasi).
   * @param {number} params.amount - Nominal Rupiah safe integer (1 .. Number.MAX_SAFE_INTEGER).
   * @param {string} params.category - Nama kategori persis (divalidasi terhadap type grup oleh TransactionGroup/TransactionValidator).
   * @param {number | null} [params.displayNo=null] - Nomor tampilan permanen dari database (> 0).
   * @param {string | null} [params.createdAt=null] - Timestamp pembuatan (ISO, tampilan saja).
   * @param {string | null} [params.updatedAt=null] - Timestamp perubahan (ISO, tampilan saja).
   */
  constructor(params) {
    const check = validateTransactionItemInput(params);
    if (!check.ok) {
      const err = new Error(
        `Invalid TransactionItem (${check.error.field}: ${check.error.code})`
      );
      err.code = check.error.code;
      err.field = check.error.field;
      if (check.error.reason !== undefined) {
        err.reason = check.error.reason;
      }
      if (check.error.maxLength !== undefined) {
        err.maxLength = check.error.maxLength;
      }
      if (check.error.actualLength !== undefined) {
        err.actualLength = check.error.actualLength;
      }
      throw err;
    }

    const { id, displayNo, description, amount, category, createdAt, updatedAt } =
      check.value;

    this.#id = id;
    this.#displayNo = displayNo;
    this.#description = description;
    this.#amount = amount;
    this.#category = category;
    this.#createdAt = createdAt;
    this.#updatedAt = updatedAt;

    Object.freeze(this);
  }

  /** @returns {string} */
  get id() {
    return this.#id;
  }

  /** @returns {number | null} */
  get displayNo() {
    return this.#displayNo;
  }

  /**
   * ID tampilan turunan (`id_001` dst.), atau `null` bila belum disimpan ke database.
   * @returns {string | null}
   */
  get displayId() {
    return this.#displayNo === null ? null : formatItemDisplayId(this.#displayNo);
  }

  /** @returns {string} */
  get description() {
    return this.#description;
  }

  /** @returns {number} */
  get amount() {
    return this.#amount;
  }

  /** @returns {string} */
  get category() {
    return this.#category;
  }

  /** @returns {string | null} */
  get createdAt() {
    return this.#createdAt;
  }

  /** @returns {string | null} */
  get updatedAt() {
    return this.#updatedAt;
  }

  /**
   * Membuat instance baru dengan pembaruan description, amount, dan/atau category.
   * UUID, displayNo, createdAt, dan updatedAt dipertahankan (PRD TX-2, TX-8; BL-01 O-6).
   *
   * @param {Partial<{ description: string, amount: number, category: string }>} [patch={}]
   * @returns {TransactionItem}
   */
  withUpdates(patch = {}) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      const err = new Error('Patch pembaruan TransactionItem harus berupa objek.');
      err.code = 'item_invalid';
      err.field = 'patch';
      err.reason = 'Patch pembaruan TransactionItem harus berupa objek.';
      throw err;
    }

    return new TransactionItem({
      id: this.#id,
      displayNo: this.#displayNo,
      description:
        'description' in patch && patch.description !== undefined
          ? patch.description
          : this.#description,
      amount:
        'amount' in patch && patch.amount !== undefined
          ? patch.amount
          : this.#amount,
      category:
        'category' in patch && patch.category !== undefined
          ? patch.category
          : this.#category,
      createdAt: this.#createdAt,
      updatedAt: this.#updatedAt,
    });
  }

  /**
   * Mengembalikan representasi DraftItem polos tanpa field milik server (BL-01 §1.3, §2.2).
   *
   * @returns {{ id: string, description: string, amount: number, category: string }}
   */
  toDraft() {
    return {
      id: this.#id,
      description: this.#description,
      amount: this.#amount,
      category: this.#category,
    };
  }

  /**
   * Mengonversi instance menjadi objek polos read model siap serialisasi JSON (BL-01 §3.3).
   *
   * @returns {{ id: string, displayNo: number | null, description: string, amount: number, category: string, createdAt: string | null, updatedAt: string | null }}
   */
  toJSON() {
    return {
      id: this.#id,
      displayNo: this.#displayNo,
      description: this.#description,
      amount: this.#amount,
      category: this.#category,
      createdAt: this.#createdAt,
      updatedAt: this.#updatedAt,
    };
  }

  /**
   * Membuat TransactionItem dari objek mentah/JSON secara aman tanpa melempar exception.
   *
   * @param {unknown} raw
   * @returns {{ ok: true, value: TransactionItem } | { ok: false, error: { code: string, field: string, maxLength?: number, actualLength?: number } }}
   */
  static fromJSON(raw) {
    const check = validateTransactionItemInput(raw);
    if (!check.ok) {
      return check;
    }

    return {
      ok: true,
      value: new TransactionItem(check.value),
    };
  }
}