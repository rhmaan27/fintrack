export const MAX_SAFE_AMOUNT = Number.MAX_SAFE_INTEGER;

/**
 * Memvalidasi nominal Rupiah berupa bilangan bulat aman.
 * @param {unknown} value
 * @param {{ min?: number, max?: number }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: string, reason: string } }}
 */
export function validateAmount(value, { min = 1, max = MAX_SAFE_AMOUNT } = {}) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: 'Nominal harus berupa bilangan bulat.' },
    };
  }
  if (!Number.isSafeInteger(value) || value > max) {
    return {
      ok: false,
      error: { code: 'amount_out_of_range', reason: 'Nominal melebihi batas aman.' },
    };
  }
  if (value < min) {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: `Nominal minimal ${min}.` },
    };
  }
  return { ok: true, value };
}

/**
 * Mem-parse string nominal ketat (tanpa spasi di tengah dan tanpa unit m/miliar).
 * Mendukung angka polos, pemisah ribuan titik, serta sufiks k/rb/jt.
 * @param {unknown} raw
 * @param {{ min?: number, max?: number }} [opts]
 * @returns {{ ok: true, value: number } | { ok: false, error: { code: string, reason: string } }}
 */
export function parseAmount(raw, opts = {}) {
  if (typeof raw !== 'string') {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: 'Input nominal harus berupa teks.' },
    };
  }

  const text = raw.trim().toLowerCase();
  if (text === '') {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: 'Nominal tidak boleh kosong.' },
    };
  }
  if (/\s/.test(text)) {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: 'Nominal tidak boleh mengandung spasi.' },
    };
  }
  if (/(m|miliar)$/.test(text)) {
    return {
      ok: false,
      error: { code: 'unsupported_unit', reason: 'Satuan m/miliar tidak didukung.' },
    };
  }

  const match = /^(\d{1,3}(?:\.\d{3})*|\d+)(k|rb|jt)?$/.exec(text);
  if (!match) {
    return {
      ok: false,
      error: { code: 'invalid_amount', reason: 'Format nominal tidak valid.' },
    };
  }

  const base = Number(match[1].replace(/\./g, ''));
  const unit = match[2];
  const multiplier = unit === 'jt' ? 1_000_000 : unit === 'k' || unit === 'rb' ? 1_000 : 1;

  if (!Number.isSafeInteger(base) || base > Math.floor(MAX_SAFE_AMOUNT / multiplier)) {
    return {
      ok: false,
      error: { code: 'amount_out_of_range', reason: 'Nominal melebihi batas aman.' },
    };
  }

  return validateAmount(base * multiplier, opts);
}