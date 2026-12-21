/**
 * Unit test shared/utils/currency.js. Nilai batas mengikuti Lampiran B kontrak BL-01;
 * skenario bernomor merujuk PRD bagian 15.
 * Jalankan dari folder program/: node --test "tests/unit/*.test.js"
 *
 * Test bertanda `todo` menggambarkan perilaku yang diinginkan tetapi belum dipenuhi kode;
 * hasilnya dilaporkan sebagai "todo" dan tidak menggagalkan suite. Hapus opsi `todo`
 * setelah kodenya diperbaiki.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_SAFE_AMOUNT,
  MIN_SAFE_AMOUNT,
  formatRupiah,
  parseAmount,
  safeAddAmounts,
  safeSubtractAmounts,
  validateAmount,
} from '../../shared/utils/currency.js';

const MAX = MAX_SAFE_AMOUNT;

const isOk = (result, value) => assert.deepEqual(result, { ok: true, value });
const isFail = (result, code) => {
  assert.equal(result.ok, false, `diharapkan gagal, tetapi ok dengan nilai ${result.value}`);
  assert.equal(result.error.code, code);
};

describe('konstanta batas', () => {
  test('MAX dan MIN adalah safe integer JavaScript (N-1)', () => {
    assert.equal(MAX_SAFE_AMOUNT, 9_007_199_254_740_991);
    assert.equal(MIN_SAFE_AMOUNT, -9_007_199_254_740_991);
  });
});

describe('validateAmount (N-1, N-2, Lampiran B)', () => {
  test('nominal valid: 1, nominal biasa, dan MAX', () => {
    isOk(validateAmount(1), 1);
    isOk(validateAmount(300_000), 300_000);
    isOk(validateAmount(MAX), MAX);
  });

  test('skenario 6, 7: 0, negatif, desimal, NaN, Infinity, string, null, BigInt ditolak', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity, -Infinity, '300', null, undefined, 10n, {}, []]) {
      isFail(validateAmount(bad), 'amount_invalid');
    }
  });

  test('skenario 90: di atas MAX atau bukan safe integer ditolak sebagai amount_out_of_range', () => {
    isFail(validateAmount(MAX + 1), 'amount_out_of_range');
    isFail(validateAmount(2 ** 53), 'amount_out_of_range');
    isFail(validateAmount(-(MAX + 1)), 'amount_out_of_range');
  });

  test('opsi min: saldo awal boleh 0 (skenario 79, 94)', () => {
    isOk(validateAmount(0, { min: 0 }), 0);
    isOk(validateAmount(MAX, { min: 0 }), MAX);
    isFail(validateAmount(-1, { min: 0 }), 'amount_invalid');
    isFail(validateAmount(MAX + 1, { min: 0 }), 'amount_out_of_range');
  });

  test('opsi min negatif: saldo boleh negatif sampai -MAX', () => {
    isOk(validateAmount(-5, { min: MIN_SAFE_AMOUNT }), -5);
    isOk(validateAmount(MIN_SAFE_AMOUNT, { min: MIN_SAFE_AMOUNT }), MIN_SAFE_AMOUNT);
    isFail(validateAmount(MIN_SAFE_AMOUNT - 1, { min: MIN_SAFE_AMOUNT }), 'amount_out_of_range');
  });

  test('opsi max membatasi dari atas', () => {
    isOk(validateAmount(1_000, { max: 1_000 }), 1_000);
    isFail(validateAmount(1_001, { max: 1_000 }), 'amount_out_of_range');
  });

  test('nilai nol hasil -0 dinormalisasi menjadi 0', () => {
    assert.equal(Object.is(validateAmount(-0, { min: 0 }).value, 0), true);
  });
});

describe('parseAmount: format yang diterima (SI-4)', () => {
  const valid = [
    ['300k', 300_000],
    ['300rb', 300_000],
    ['300ribu', 300_000],
    ['1jt', 1_000_000],
    ['1juta', 1_000_000],
    ['1,5jt', 1_500_000],
    ['Rp300.000', 300_000],
    ['Rp300000', 300_000],
    ['Rp1.234.567', 1_234_567],
    ['Rp7', 7],
    ['300K', 300_000],
    ['1JT', 1_000_000],
    ['RP300.000', 300_000],
    ['0,5jt', 500_000],
    ['2,25jt', 2_250_000],
    ['1,0jt', 1_000_000],
    ['100juta', 100_000_000],
    ['1.000,5jt', 1_000_500_000],
    [' 300k ', 300_000],
  ];
  for (const [token, expected] of valid) {
    test(`'${token}' menjadi ${expected}`, () => isOk(parseAmount(token), expected));
  }
});

describe('parseAmount: ditolak (SI-5, SI-7)', () => {
  const invalid = [
    // tanpa satuan dan tanpa Rp (SI-5)
    '300', '1.000', '1,5', '1000000',
    // bukan nominal
    'abc', '', '   ', 'Rp', 'k',
    // tanda, spasi di dalam token, dan teks tambahan
    '-300k', '+300k', 'Rp 300.000', '300 k', '2 jt', '300k bensin', '300k;100k',
    // satuan di luar PRD
    '5m', '5M', '2miliar', '2milyar', '300kk',
    // pemisah dan pecahan Rupiah
    'Rp300,000', 'Rp1.5', 'Rp300.00', 'Rp1.00.000', 'Rp300.000,00', 'Rp300.000,50',
    // titik desimal bersama satuan
    '1.5jt', '2.5k',
  ];
  for (const token of invalid) {
    test(`'${token}' ditolak`, () => isFail(parseAmount(token), 'amount_invalid'));
  }

  test('skenario 7: bukan string ditolak', () => {
    for (const bad of [null, undefined, 300, {}, [], true]) {
      isFail(parseAmount(bad), 'amount_invalid');
    }
  });

  test('nol ditolak sebagai nominal transaksi', () => {
    for (const token of ['0k', 'Rp0', '0,0jt']) isFail(parseAmount(token), 'amount_invalid');
  });

  test('hasil bukan bilangan bulat ditolak, tidak dibulatkan', () => {
    isFail(parseAmount('1,5555k'), 'amount_invalid');
    isFail(parseAmount('1,0000001jt'), 'amount_invalid');
  });
});

describe('parseAmount: batas aman tanpa konversi tidak aman (N-9, skenario 90, 96)', () => {
  test('tepat MAX_SAFE_INTEGER diterima', () => {
    isOk(parseAmount('Rp9007199254740991'), MAX);
    isOk(parseAmount('Rp9.007.199.254.740.991'), MAX);
    isOk(parseAmount('9007199254740,991k'), MAX);
    isOk(parseAmount('9007199254740k'), 9_007_199_254_740_000);
    isOk(parseAmount('9007199254jt'), 9_007_199_254_000_000);
  });

  test('MAX_SAFE_INTEGER + 1 ditolak', () => {
    isFail(parseAmount('Rp9007199254740992'), 'amount_out_of_range');
    isFail(parseAmount('Rp9.007.199.254.740.992'), 'amount_out_of_range');
    isFail(parseAmount('9007199254740,992k'), 'amount_out_of_range');
    isFail(parseAmount('9007199254741k'), 'amount_out_of_range');
    isFail(parseAmount('9007199254741rb'), 'amount_out_of_range');
    isFail(parseAmount('9007199255jt'), 'amount_out_of_range');
  });

  test('angka sangat besar ditolak, bukan Infinity atau hasil bulat', () => {
    isFail(parseAmount(`Rp${'9'.repeat(400)}`), 'amount_out_of_range');
    isFail(parseAmount(`${'9'.repeat(400)}jt`), 'amount_out_of_range');
    isFail(parseAmount('99999999999999999999k'), 'amount_out_of_range');
  });
});

describe('parseAmount: opsi', () => {
  test('allowPlainNumber untuk form manual: angka polos dan pemisah ribuan titik', () => {
    const manual = (token) => parseAmount(token, { allowPlainNumber: true });
    isOk(manual('300000'), 300_000);
    isOk(manual('300'), 300);
    isOk(manual('300.000'), 300_000);
    isOk(manual('1.000'), 1_000);
    isOk(manual('1.000.000'), 1_000_000);
    isOk(manual('300k'), 300_000);
    isOk(manual('Rp300.000'), 300_000);
  });

  test('allowPlainNumber tetap menolak yang ambigu, pecahan, dan nol', () => {
    const manual = (token) => parseAmount(token, { allowPlainNumber: true });
    isFail(manual('1.5'), 'amount_invalid');
    isFail(manual('1000.000'), 'amount_invalid');
    isFail(manual('1,5'), 'amount_invalid');
    isFail(manual('0'), 'amount_invalid');
    isFail(manual('abc'), 'amount_invalid');
    isFail(manual('9007199254740992'), 'amount_out_of_range');
  });

  test('default tetap ketat untuk Smart Input', () => {
    isFail(parseAmount('300000'), 'amount_invalid');
  });

  test('opsi min dan max diteruskan ke validasi nominal', () => {
    isOk(parseAmount('Rp0', { min: 0 }), 0);
    isFail(parseAmount('300k', { max: 100_000 }), 'amount_out_of_range');
    isOk(parseAmount('300k', null), 300_000);
  });
});

describe('safeAddAmounts (PRD 10.1)', () => {
  test('penjumlahan biasa dan tepat di batas', () => {
    isOk(safeAddAmounts(2, 3), 5);
    isOk(safeAddAmounts(0, 0), 0);
    isOk(safeAddAmounts(MAX - 1, 1), MAX);
    isOk(safeAddAmounts(MAX, 0), MAX);
  });

  test('skenario 92, 93: melewati batas ditolak', () => {
    isFail(safeAddAmounts(MAX, 1), 'amount_out_of_range');
    isFail(safeAddAmounts(1, MAX), 'amount_out_of_range');
    isFail(safeAddAmounts(MAX, MAX), 'amount_out_of_range');
  });

  test('skenario 95: operand tidak valid dihentikan, tidak dibulatkan', () => {
    isFail(safeAddAmounts(1.5, 1), 'amount_invalid');
    isFail(safeAddAmounts('1', 1), 'amount_invalid');
    isFail(safeAddAmounts(NaN, 1), 'amount_invalid');
    isFail(safeAddAmounts(0, null), 'amount_invalid');
    isFail(safeAddAmounts(MAX + 1, 1), 'amount_out_of_range');
    isFail(safeAddAmounts(1, 2 ** 53), 'amount_out_of_range');
  });

  test('dengan min negatif: operand negatif dan batas bawah (saldo)', () => {
    const allowNegative = { min: MIN_SAFE_AMOUNT };
    isOk(safeAddAmounts(5, -3, allowNegative), 2);
    isOk(safeAddAmounts(MAX, -MAX, allowNegative), 0);
    isOk(safeAddAmounts(-MAX + 1, -1, allowNegative), -MAX);
    isFail(safeAddAmounts(-MAX, -1, allowNegative), 'amount_out_of_range');
    isFail(safeAddAmounts(-MAX, -MAX, allowNegative), 'amount_out_of_range');
  });

  test('hasil nol tidak berupa -0', () => {
    assert.equal(Object.is(safeAddAmounts(0, 0).value, 0), true);
  });

  test('operand negatif diterima tanpa harus memberi opsi min', () => {
    isOk(safeAddAmounts(5, -3), 2);
  });
});

describe('safeSubtractAmounts', () => {
  test('pengurangan biasa dan hasil nol', () => {
    isOk(safeSubtractAmounts(10, 3), 7);
    isOk(safeSubtractAmounts(3, 3), 0);
    isOk(safeSubtractAmounts(MAX, MAX), 0);
    assert.equal(Object.is(safeSubtractAmounts(5, 5).value, 0), true);
  });

  test('default menolak hasil negatif', () => {
    isFail(safeSubtractAmounts(3, 10), 'amount_out_of_range');
  });

  test('allowNegative: skenario 89, hasil negatif sampai -MAX', () => {
    const allowNegative = { allowNegative: true };
    isOk(safeSubtractAmounts(3, 10, allowNegative), -7);
    isOk(safeSubtractAmounts(0, MAX, allowNegative), -MAX);
    isOk(safeSubtractAmounts(-MAX + 1, 1, allowNegative), -MAX);
    isOk(safeSubtractAmounts(MAX - 1, -1, allowNegative), MAX);
  });

  test('allowNegative: skenario 91, melewati batas ditolak', () => {
    const allowNegative = { allowNegative: true };
    isFail(safeSubtractAmounts(-MAX, 1, allowNegative), 'amount_out_of_range');
    isFail(safeSubtractAmounts(MAX, -1, allowNegative), 'amount_out_of_range');
    isFail(safeSubtractAmounts(1, -MAX, allowNegative), 'amount_out_of_range');
    isFail(safeSubtractAmounts(-MAX, MAX, allowNegative), 'amount_out_of_range');
  });

  test('operand tidak valid ditolak', () => {
    isFail(safeSubtractAmounts(1, 0.5), 'amount_invalid');
    isFail(safeSubtractAmounts('5', 1), 'amount_invalid');
    isFail(safeSubtractAmounts(MAX + 1, 1), 'amount_out_of_range');
  });
});

describe('formatRupiah', () => {
  // Intl id-ID memakai spasi tak terputus (U+00A0) setelah "Rp"; disamakan agar test tidak rapuh.
  const fmt = (amount) => formatRupiah(amount).replace(/\u00a0/g, ' ');

  test('pemisah ribuan titik tanpa desimal', () => {
    assert.equal(fmt(0), 'Rp 0');
    assert.equal(fmt(7), 'Rp 7');
    assert.equal(fmt(1_000), 'Rp 1.000');
    assert.equal(fmt(300_000), 'Rp 300.000');
    assert.equal(fmt(1_234_567), 'Rp 1.234.567');
  });

  test('nilai negatif memakai tanda minus di depan', () => {
    assert.equal(fmt(-50_000), '-Rp 50.000');
  });

  test('skenario 89: batas aman diformat tepat', () => {
    assert.equal(fmt(MAX), 'Rp 9.007.199.254.740.991');
    assert.equal(fmt(-MAX), '-Rp 9.007.199.254.740.991');
  });

  test('skenario 95: bukan safe integer melempar RangeError, tidak dibulatkan', () => {
    for (const bad of [1.5, MAX + 1, MIN_SAFE_AMOUNT - 1, '1000', NaN, Infinity, null, undefined]) {
      assert.throws(() => formatRupiah(bad), RangeError);
    }
  });
});

describe('parseAmount: perilaku yang diinginkan tetapi belum dipenuhi', () => {
  test('titik bersama satuan ditolak (2.500k bisa dibaca 2,5 juta atau 2.500)', () => {
    for (const token of ['2.500k', '1.500jt', '1.000k', '10.000k']) {
      isFail(parseAmount(token), 'amount_invalid');
    }
  });

  test('angka berawalan nol ditolak', () => {
    for (const token of ['Rp0300', '007k', '01,5jt']) {
      isFail(parseAmount(token), 'amount_invalid');
    }
  });
});