import { validateAmount } from '../utils/currency.js';

/**
 * Jenis transaksi yang valid sesuai PRD Fintrack v1.6.
 * @readonly
 * @enum {string}
 */
export const TRANSACTION_TYPES = Object.freeze({
  INCOME: 'income',
  EXPENSE: 'expense',
});

const VALID_TYPE_SET = new Set(Object.values(TRANSACTION_TYPES));
const MAX_NOTE_LENGTH = 200;
const MAX_CATEGORY_LENGTH = 50;

/**
 * Memvalidasi payload mentah untuk pembuatan TransactionItem.
 *
 * @param {object} input - Data transaksi mentah.
 * @returns {{ ok: true, value: object } | { ok: false, error: { code: string, reason: string } }}
 */
export function validateTransactionItemInput(input) {
  if (!input || typeof input !== 'object') {
    return {
      ok: false,
      error: {
        code: 'invalid_item_payload',
        reason: 'Payload transaksi harus berupa objek yang valid.',
      },
    };
  }

  const id = typeof input.id === 'string' ? input.id.trim() : '';
  if (!id) {
    return {
      ok: false,
      error: {
        code: 'invalid_item_id',
        reason: 'ID item transaksi wajib berupa string tidak kosong.',
      },
    };
  }

  const type = typeof input.type === 'string' ? input.type.trim().toLowerCase() : '';
  if (!VALID_TYPE_SET.has(type)) {
    return {
      ok: false,
      error: {
        code: 'invalid_transaction_type',
        reason: 'Jenis transaksi harus berupa "income" atau "expense".',
      },
    };
  }

  const amountCheck = validateAmount(input.amount);
  if (!amountCheck.ok) {
    return amountCheck;
  }

  const category = typeof input.category === 'string' ? input.category.trim() : '';
  if (!category || category.length > MAX_CATEGORY_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'invalid_category',
        reason: `Kategori wajib diisi dan maksimal ${MAX_CATEGORY_LENGTH} karakter.`,
      },
    };
  }

  const note = input.note == null ? '' : String(input.note).trim();
  if (note.length > MAX_NOTE_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'invalid_note',
        reason: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.`,
      },
    };
  }

  const occurredAt = typeof input.occurredAt === 'string' ? input.occurredAt.trim() : '';
  if (!occurredAt) {
    return {
      ok: false,
      error: {
        code: 'invalid_occurred_at',
        reason: 'Tanggal transaksi (occurredAt) wajib berupa string ISO/tanggal valid.',
      },
    };
  }

  return {
    ok: true,
    value: {
      id,
      type,
      amount: amountCheck.value,
      category,
      note,
      occurredAt,
    },
  };
}

/**
 * Merepresentasikan satu item transaksi keuangan yang bersifat immutable.
 */
export class TransactionItem {
  /**
   * @param {object} params - Properti item transaksi.
   * @param {string} params.id - ID unik item transaksi.
   * @param {'income' | 'expense'} params.type - Jenis transaksi.
   * @param {number} params.amount - Nominal bulat Rupiah (>= 0).
   * @param {string} params.category - Kategori transaksi.
   * @param {string} [params.note=''] - Catatan opsional.
   * @param {string} params.occurredAt - Waktu transaksi (ISO/Asia/Jakarta).
   */
  constructor(params) {
    const check = validateTransactionItemInput(params);
    if (!check.ok) {
      const err = new Error(check.error.reason);
      err.code = check.error.code;
      throw err;
    }

    const { id, type, amount, category, note, occurredAt } = check.value;

    this.id = id;
    this.type = type;
    this.amount = amount;
    this.category = category;
    this.note = note;
    this.occurredAt = occurredAt;

    Object.freeze(this);
  }
}

/**
   * Mengecek apakah transaksi bertipe pemasukan.
   * @returns {boolean}
   */
  isIncome() 
  {
    return this.type === TRANSACTION_TYPES.INCOME;
  }

  /**
   * Mengecek apakah transaksi bertipe pengeluaran.
   * @returns {boolean}
   */
  isExpense()
  {
    return this.type === TRANSACTION_TYPES.EXPENSE;
  }

  /**
   * Mengembalikan nominal bertanda: positif untuk income, negatif untuk expense.
   * @returns {number}
   */
  getSignedAmount() 
  {
    return this.isExpense() ? -this.amount : this.amount;
  }

  /**
   * Membuat instance TransactionItem baru dengan perubahan sebagian properti (immutable update).
   *
   * @param {Partial<{ type: string, amount: number, category: string, note: string, occurredAt: string }>} patch
   * @returns {TransactionItem}
   */
  withUpdates(patch = {}) 
  {
    return new TransactionItem({
      id: this.id,
      type: patch.type ?? this.type,
      amount: patch.amount ?? this.amount,
      category: patch.category ?? this.category,
      note: patch.note ?? this.note,
      occurredAt: patch.occurredAt ?? this.occurredAt,
    });
  }

  