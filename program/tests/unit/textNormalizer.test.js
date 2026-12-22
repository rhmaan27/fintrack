import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  TEXT_LIMITS,
  countCodePoints,
  hasControlCharacter,
  normalizeOptionalText,
  normalizeRawText,
  normalizeRequiredText,
} from '../../shared/utils/textNormalizer.js';

const okWith = (result, value) => {
  assert.equal(result.ok, true);
  assert.equal(result.value, value);
};
const failWith = (result, code) => {
  assert.equal(result.ok, false);
  assert.equal(result.error.code, code);
};

describe('TEXT_LIMITS', () => {
  test('batas sesuai kontrak BL-01 §7.1', () => {
    assert.equal(TEXT_LIMITS.TITLE, 100);
    assert.equal(TEXT_LIMITS.DESCRIPTION, 100);
    assert.equal(TEXT_LIMITS.NOTES, 500);
    assert.equal(TEXT_LIMITS.DISPLAY_NAME, 50);
  });
});

describe('countCodePoints', () => {
  test('menghitung code point, bukan unit UTF-16', () => {
    assert.equal(countCodePoints('abc'), 3);
    assert.equal(countCodePoints('😀a'), 2);
    assert.equal(countCodePoints(''), 0);
  });

  test('melempar TypeError jika bukan string', () => {
    assert.throws(() => countCodePoints(null), TypeError);
    assert.throws(() => countCodePoints(5), TypeError);
  });
});

describe('hasControlCharacter', () => {
  test('mendeteksi tab, baris baru, dan karakter kontrol lain', () => {
    assert.equal(hasControlCharacter('a\tb'), true);
    assert.equal(hasControlCharacter('a\nb'), true);
    assert.equal(hasControlCharacter('a\u0000b'), true);
    assert.equal(hasControlCharacter('a\u007Fb'), true);
  });

  test('spasi biasa dan huruf biasa bukan karakter kontrol', () => {
    assert.equal(hasControlCharacter('a b'), false);
    assert.equal(hasControlCharacter('Makan siang'), false);
  });

  test('melempar TypeError jika bukan string', () => {
    assert.throws(() => hasControlCharacter(null), TypeError);
  });
});

describe('normalizeRawText', () => {
  test('membuang spasi di tepi dan melipat spasi berurutan', () => {
    assert.equal(normalizeRawText('  Makan   siang  '), 'Makan siang');
  });

  test('mengubah Unicode ke NFC', () => {
    assert.equal(normalizeRawText('e\u0301'), '\u00e9');
  });

  test('hanya spasi U+0020 yang dilipat, NBSP dibiarkan', () => {
    assert.equal(normalizeRawText('a\u00a0\u00a0b'), 'a\u00a0\u00a0b');
  });

  test('idempoten', () => {
    const once = normalizeRawText(' a   b ');
    assert.equal(normalizeRawText(once), once);
  });

  test('melempar TypeError jika bukan string', () => {
    assert.throws(() => normalizeRawText(undefined), TypeError);
  });
});

describe('normalizeRequiredText', () => {
  test('teks valid dinormalisasi dan panjangnya dikembalikan', () => {
    const result = normalizeRequiredText('  Makan   siang ', TEXT_LIMITS.TITLE);
    assert.equal(result.ok, true);
    assert.equal(result.value, 'Makan siang');
    assert.equal(result.length, 11);
  });

  test('teks kosong, spasi saja, dan null ditolak dengan text_empty', () => {
    failWith(normalizeRequiredText('', 100), 'text_empty');
    failWith(normalizeRequiredText('   ', 100), 'text_empty');
    failWith(normalizeRequiredText(null, 100), 'text_empty');
    failWith(normalizeRequiredText(undefined, 100), 'text_empty');
  });

  test('bukan string ditolak dengan text_invalid', () => {
    failWith(normalizeRequiredText(5, 100), 'text_invalid');
    failWith(normalizeRequiredText({}, 100), 'text_invalid');
  });

  test('tab dan baris baru ditolak sebagai karakter kontrol, tidak dihapus diam-diam', () => {
    failWith(normalizeRequiredText('\tMakan', 100), 'text_control_character');
    failWith(normalizeRequiredText('Makan\nsiang', 100), 'text_control_character');
  });

  test('batas code point: tepat diterima, lebih ditolak', () => {
    assert.equal(normalizeRequiredText('a'.repeat(100), 100).ok, true);
    failWith(normalizeRequiredText('a'.repeat(101), 100), 'text_too_long');
  });

  test('emoji dihitung satu code point', () => {
    assert.equal(normalizeRequiredText('😀'.repeat(100), 100).ok, true);
    const result = normalizeRequiredText('😀'.repeat(101), 100);
    assert.equal(result.error.code, 'text_too_long');
    assert.equal(result.error.maxLength, 100);
    assert.equal(result.error.actualLength, 101);
  });

  test('panjang dihitung setelah normalisasi', () => {
    assert.equal(normalizeRequiredText(`${'a'.repeat(100)}   `, 100).ok, true);
    assert.equal(normalizeRequiredText('e\u0301'.repeat(100), 100).ok, true);
  });

  test('maxCodePoints tidak valid melempar RangeError', () => {
    assert.throws(() => normalizeRequiredText('a', 0), RangeError);
    assert.throws(() => normalizeRequiredText('a', NaN), RangeError);
  });
});

describe('normalizeOptionalText', () => {
  test('null, undefined, dan spasi saja menjadi null', () => {
    okWith(normalizeOptionalText(null, 500), null);
    okWith(normalizeOptionalText(undefined, 500), null);
    okWith(normalizeOptionalText('   ', 500), null);
  });

  test('teks valid dinormalisasi', () => {
    okWith(normalizeOptionalText('  catatan   penting ', 500), 'catatan penting');
  });

  test('batas catatan 500 diterima, 501 ditolak', () => {
    assert.equal(normalizeOptionalText('n'.repeat(500), 500).ok, true);
    failWith(normalizeOptionalText('n'.repeat(501), 500), 'text_too_long');
  });

  test('bukan string dan karakter kontrol tetap ditolak', () => {
    failWith(normalizeOptionalText(5, 500), 'text_invalid');
    failWith(normalizeOptionalText('a\nb', 500), 'text_control_character');
  });

  test('maxCodePoints tidak valid melempar RangeError', () => {
    assert.throws(() => normalizeOptionalText('a', -1), RangeError);
  });
});