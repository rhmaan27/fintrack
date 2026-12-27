export const TRANSACTION_TYPES = Object.freeze({
  INCOME: 'income',
  EXPENSE: 'expense',
});

export const CATEGORIES_BY_TYPE = Object.freeze({
  [TRANSACTION_TYPES.EXPENSE]: Object.freeze([
    'Makanan',
    'Transportasi',
    'Hiburan',
    'Kebutuhan Pribadi',
    'Pendidikan',
    'Kesehatan',
    'Tagihan',
    'Belum Dikategorikan',
  ]),
  [TRANSACTION_TYPES.INCOME]: Object.freeze([
    'Gaji',
    'Bonus',
    'Hadiah',
    'Bisnis',
    'Investasi',
    'Lainnya',
  ]),
});

export const FALLBACK_CATEGORY_BY_TYPE = Object.freeze({
  [TRANSACTION_TYPES.EXPENSE]: 'Belum Dikategorikan',
  [TRANSACTION_TYPES.INCOME]: 'Lainnya',
});

export function isValidTransactionType(type) {
  return type === TRANSACTION_TYPES.INCOME || type === TRANSACTION_TYPES.EXPENSE;
}

export function isCategoryForType(type, category) {
  if (!isValidTransactionType(type)) {
    return false;
  }
  return CATEGORIES_BY_TYPE[type].includes(category);
}