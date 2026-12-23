/** Batas maksimum panjang teks berdasarkan code point Unicode. */
export const TEXT_LIMITS = Object.freeze({
  TITLE: 100,
  DESCRIPTION: 100,
  NOTES: 500,
  DISPLAY_NAME: 50,
});

// Kategori Unicode Cc (U+0000–U+001F, U+007F–U+009F).
const CONTROL_CHAR_REGEX = /\p{Cc}/u;

// Hanya U+0020 agar \t/\n tidak ikut terhapus sebelum validasi karakter kontrol.
const EDGE_ASCII_SPACE_REGEX = /^ +| +$/g;
const MULTIPLE_ASCII_SPACE_REGEX = / +/g;

function assertValidMaxCodePoints(maxCodePoints) {
  if (!Number.isSafeInteger(maxCodePoints) || maxCodePoints < 1) {
    throw new RangeError('maxCodePoints harus berupa safe integer >= 1.');
  }
}

/**
 * Menghitung panjang teks berdasarkan code point Unicode
 * agar selaras dengan char_length PostgreSQL UTF-8.
 * @param {string} text
 * @returns {number}
 */
export function countCodePoints(text) {
  if (typeof text !== 'string') {
    throw new TypeError('Parameter text harus berupa string.');
  }
  return Array.from(text).length;
}

/**
 * Memeriksa keberadaan karakter kontrol (Unicode Cc).
 * @param {string} text
 * @returns {boolean}
 */
export function hasControlCharacter(text) {
  if (typeof text !== 'string') {
    throw new TypeError('Parameter text harus berupa string.');
  }
  return CONTROL_CHAR_REGEX.test(text);
}

/**
 * Menjalankan normalisasi NFC, trim spasi U+0020, dan lipat spasi U+0020 berurutan.
 * @param {string} text
 * @returns {string}
 */
export function normalizeRawText(text) {
  if (typeof text !== 'string') {
    throw new TypeError('Parameter text harus berupa string.');
  }
  return text
    .normalize('NFC')
    .replace(EDGE_ASCII_SPACE_REGEX, '')
    .replace(MULTIPLE_ASCII_SPACE_REGEX, ' ');
}

/**
 * Menormalisasi dan memvalidasi teks wajib (mis. title, description).
 * @param {unknown} value
 * @param {number} maxCodePoints
 * @returns {{ ok: true, value: string, length: number } | { ok: false, error: { code: string, maxLength?: number, actualLength?: number } }}
 */
export function normalizeRequiredText(value, maxCodePoints) {
  assertValidMaxCodePoints(maxCodePoints);

  if (value === null || value === undefined) {
    return {
      ok: false,
      error: {
        code: 'text_empty',
        reason: 'Teks wajib diisi.',
      },
    };
  }

  if (typeof value !== 'string') {
    return {
      ok: false,
      error: {
        code: 'text_empty',
        reason: 'Input teks harus berupa string.',
      },
    };
  }

  const normalized = normalizeRawText(value);

  if (hasControlCharacter(normalized)) {
    return {
      ok: false,
      error: {
        code: 'text_control_character',
        reason: 'Teks tidak boleh mengandung karakter kontrol.',
      },
    };
  }

  const length = countCodePoints(normalized);

  if (length === 0) {
    return {
      ok: false,
      error: {
        code: 'text_empty',
        reason: 'Teks tidak boleh kosong.',
      },
    };
  }

  if (length > maxCodePoints) {
    return {
      ok: false,
      error: {
        code: 'text_too_long',
        reason: `Teks tidak boleh melebihi ${maxCodePoints} karakter.`,
        maxLength: maxCodePoints,
        actualLength: length,
      },
    };
  }

  return { ok: true, value: normalized, length };
}

export function normalizeOptionalText(value, maxCodePoints) {
  assertValidMaxCodePoints(maxCodePoints);

  if (value === null || value === undefined) {
    return { ok: true, value: null, length: 0 };
  }

  if (typeof value !== 'string') {
    return {
      ok: false,
      error: {
        code: 'text_empty',
        reason: 'Input teks harus berupa string.',
      },
    };
  }

  const normalized = normalizeRawText(value);

  if (hasControlCharacter(normalized)) {
    return {
      ok: false,
      error: {
        code: 'text_control_character',
        reason: 'Teks tidak boleh mengandung karakter kontrol.',
      },
    };
  }

  const length = countCodePoints(normalized);

  if (length === 0) {
    return { ok: true, value: null, length: 0 };
  }

  if (length > maxCodePoints) {
    return {
      ok: false,
      error: {
        code: 'text_too_long',
        reason: `Teks tidak boleh melebihi ${maxCodePoints} karakter.`,
        maxLength: maxCodePoints,
        actualLength: length,
      },
    };
  }

  return { ok: true, value: normalized, length };
}