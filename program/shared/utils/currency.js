export const MAX_SAFE_AMOUNT = Number.MAX_SAFE_INTEGER;
export const MIN_SAFE_AMOUNT = Number.MIN_SAFE_INTEGER;

const UNIT_EXPONENT = Object.freeze({
  k: 3,
  rb: 3,
  ribu: 3,
  jt: 6,
  juta: 6,
});

const UNSUPPORTED_UNIT_REGEX = /\d(?:m|miliar|milyar|t|triliun)$/;
const AMOUNT_TOKEN_REGEX =
  /^(rp)?([1-9]\d{0,2}(?:\.\d{3})+|0|[1-9]\d*)(?:,(\d+))?(k|rb|ribu|jt|juta)?$/;  

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

/**
 * Memvalidasi nominal Rupiah berupa bilangan bulat aman (BL-01 N-1..N-8 & §7.4).
 *
 * @param {unknown} value
 * @param {{ min?: number, max?: number }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: 'amount_invalid' | 'amount_out_of_range', reason: string } }}
 */
export function validateAmount(value, { min = 1, max = MAX_SAFE_AMOUNT } = {}) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal harus berupa bilangan bulat.',
      },
    };
  }

  if (!Number.isSafeInteger(value) || value > max || (min < 0 && value < min)) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Nominal berada di luar batas aman.',
      },
    };
  }

  if (value < min) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: `Nominal minimal ${min}.`,
      },
    };
  }

  return { ok: true, value: value === 0 ? 0 : value };
}

/**
 * Mem-parse token string nominal Rupiah sesuai PRD SI-4 & SI-5 (tanpa spasi di tengah).
 * Mendukung prefiks `Rp`, pemisah ribuan titik, desimal koma dengan satuan, serta sufiks `k/rb/ribu/jt/juta`.
 * Secara default menolak angka polos tanpa satuan dan tanpa `Rp` (gunakan `{ allowPlainNumber: true }` untuk form manual).
 *
 * @param {unknown} raw
 * @param {{ min?: number, max?: number, allowPlainNumber?: boolean }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: 'amount_invalid' | 'amount_out_of_range', reason: string } }}
 */
export function parseAmount(raw, opts = {}) {
  const { min = 1, max = MAX_SAFE_AMOUNT, allowPlainNumber = false } = opts ?? {};

  if (typeof raw !== 'string') {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Input nominal harus berupa teks.',
      },
    };
  }

  const text = raw.trim().toLowerCase();
  if (text === '') {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal tidak boleh kosong.',
      },
    };
  }

  if (/\s/.test(text)) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal tidak boleh mengandung spasi.',
      },
    };
  }

  const match = AMOUNT_TOKEN_REGEX.exec(text);
  if (!match) {
    if (UNSUPPORTED_UNIT_REGEX.test(text)) {
      return {
        ok: false,
        error: {
          code: 'amount_invalid',
          reason: 'Satuan m/miliar/triliun tidak didukung.',
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Format nominal tidak valid.',
      },
    };
  }

  const [, rpPrefix, intPart, fracPart = '', unit = ''] = match;
  const hasRp = Boolean(rpPrefix);
  const hasUnit = Boolean(unit);

  if (!hasRp && !hasUnit && !allowPlainNumber) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal Smart Input wajib menyertakan prefiks Rp atau satuan (k/rb/ribu/jt/juta).',
      },
    };
  }

  if (hasUnit && intPart.includes('.') && fracPart === '') {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Titik bersama satuan ambigu. Gunakan koma sebagai desimal, misalnya 2,5k.',
      },
    };
  }  
  const scale = hasUnit ? UNIT_EXPONENT[unit] : 0;

  if (fracPart !== '' && scale === 0) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal Rupiah tidak mendukung pecahan desimal tanpa satuan.',
      },
    };
  }

  const intDigits = intPart.replace(/\./g, '');
  const trimmedFrac = fracPart.replace(/0+$/, '');

  if (trimmedFrac.length > scale) {
    return {
      ok: false,
      error: {
        code: 'amount_invalid',
        reason: 'Nominal harus menghasilkan bilangan bulat Rupiah.',
      },
    };
  }

  const scaledDigits =
    scale === 0
      ? intDigits
      : `${intDigits}${trimmedFrac.padEnd(scale, '0')}`;

  const normalizedDigits = scaledDigits.replace(/^0+/, '') || '0';
  const maxSafeStr = String(MAX_SAFE_AMOUNT);

  if (
    normalizedDigits.length > maxSafeStr.length ||
    (normalizedDigits.length === maxSafeStr.length && normalizedDigits > maxSafeStr)
  ) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Nominal melebihi batas aman.',
      },
    };
  }

  return validateAmount(Number(normalizedDigits), { min, max });
}

/**
 * Menjumlahkan dua nominal bulat aman dengan pengecekan overflow/underflow (`amount_out_of_range`).
 *
 * @param {number} a
 * @param {number} b
 * @param {{ min?: number }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: 'amount_invalid' | 'amount_out_of_range', reason: string } }}
 */
export function safeAddAmounts(a, b, { min = MIN_SAFE_AMOUNT } = {}) {
  const checkA = validateAmount(a, { min });
  if (!checkA.ok) return checkA;

  const checkB = validateAmount(b, { min });
  if (!checkB.ok) return checkB;

  if (b > 0 && a > MAX_SAFE_AMOUNT - b) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Hasil penjumlahan melebihi batas aman.',
      },
    };
  }

  if (b < 0 && a < MIN_SAFE_AMOUNT - b) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Hasil penjumlahan melewati batas aman negatif.',
      },
    };
  }

  const sum = a + b;
  return { ok: true, value: sum === 0 ? 0 : sum };
}

/**
 * Mengurangkan dua nominal bulat aman (`a - b`).
 * Secara default menolak hasil negatif; gunakan `{ allowNegative: true }` untuk perhitungan saldo/net cash flow.
 *
 * @param {number} a
 * @param {number} b
 * @param {{ allowNegative?: boolean }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: 'amount_invalid' | 'amount_out_of_range', reason: string } }}
 */
export function safeSubtractAmounts(a, b, { allowNegative = false } = {}) {
  const min = allowNegative ? MIN_SAFE_AMOUNT : 0;

  const checkA = validateAmount(a, { min });
  if (!checkA.ok) return checkA;

  const checkB = validateAmount(b, { min });
  if (!checkB.ok) return checkB;

  if (!allowNegative && b > a) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Hasil pengurangan tidak boleh negatif.',
      },
    };
  }

  if (b < 0 && a > MAX_SAFE_AMOUNT + b) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Hasil pengurangan melebihi batas aman.',
      },
    };
  }

  if (b > 0 && a < MIN_SAFE_AMOUNT + b) {
    return {
      ok: false,
      error: {
        code: 'amount_out_of_range',
        reason: 'Hasil pengurangan melewati batas aman negatif.',
      },
    };
  }

  const diff = a - b;
  return { ok: true, value: diff === 0 ? 0 : diff };
}

/**
 * Memformat nominal bulat aman (termasuk saldo negatif hingga MIN_SAFE_AMOUNT) menjadi string Rupiah.
 *
 * @param {number} amount
 * @returns {string}
 */
export function formatRupiah(amount) {
  const check = validateAmount(amount, {
    min: MIN_SAFE_AMOUNT,
    max: MAX_SAFE_AMOUNT,
  });
  if (!check.ok) {
    throw new RangeError(check.error.reason);
  }
  return rupiahFormatter.format(check.value);
}