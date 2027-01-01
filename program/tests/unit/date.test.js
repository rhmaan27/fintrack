/**
 * Unit test shared/utils/date.js. Aturan D-1..D-7 mengikuti kontrak BL-01 (§6, §7.4);
 * skenario bernomor merujuk PRD bagian 15 dan contoh Analyzer bagian 9.7.
 * Jalankan dari folder program/: node --test "tests/unit/*.test.js"
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays,
  assertIsoDate,
  compareIsoDates,
  dayOfWeek,
  diffInDays,
  isValidIsoDate,
  toJakartaDate,
  todayJakarta,
  validateIsoDate,
  validateTransactionDate,
  yesterdayJakarta,
} from '../../shared/utils/date.js';

const isOk = (result, value) => assert.deepEqual(result, { ok: true, value });
const isFail = (result, code) => {
  assert.equal(result.ok, false, `diharapkan gagal, tetapi ok dengan nilai ${result.value}`);
  assert.equal(result.error.code, code);
};
const throwsDate = (fn, field) => assert.throws(fn, (e) => {
  assert.equal(e.code, 'date_invalid');
  if (field !== undefined) assert.equal(e.field, field);
  return true;
});

describe('isValidIsoDate (D-1, D-2)', () => {
  test('tanggal kalender nyata diterima, termasuk 29 Februari tahun kabisat', () => {
    for (const value of ['2026-12-17', '2026-01-01', '2026-12-31', '2028-02-29', '9999-12-31']) {
      assert.equal(isValidIsoDate(value), true, value);
    }
  });

  test('skenario 87, 88, Lampiran B: format longgar dan non-kalender ditolak', () => {
    for (const value of [
      '2026-2-3', '2026-02-30', '2027-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-12-00', '2026-12-32',
      '17-12-2026', '2026/12/17', '20261217', '2026-12-17T00:00:00Z', ' 2026-12-17', '2026-12-17 ', '',
    ]) {
      assert.equal(isValidIsoDate(value), false, `'${value}'`);
    }
  });

  test('bukan string ditolak', () => {
    for (const value of [null, undefined, 20261217, {}, [], true, new Date('2026-12-17')]) {
      assert.equal(isValidIsoDate(value), false);
    }
  });

  test('tahun 0000 ditolak karena PostgreSQL tidak menerimanya', () => {
    assert.equal(isValidIsoDate('0000-01-01'), false);
    assert.equal(isValidIsoDate('0001-01-01'), true);
  });
});

describe('validateIsoDate', () => {
  test('tanggal valid dikembalikan apa adanya', () => {
    isOk(validateIsoDate('2026-12-17'), '2026-12-17');
  });

  test('tanggal tidak valid menghasilkan date_invalid tanpa melempar exception', () => {
    for (const value of ['2026-02-30', '2026-2-3', '', null, undefined, 123]) {
      isFail(validateIsoDate(value), 'date_invalid');
    }
  });
});

describe('assertIsoDate', () => {
  test('mengembalikan nilai bila valid', () => {
    assert.equal(assertIsoDate('2026-12-17'), '2026-12-17');
  });

  test('melempar Error dengan code date_invalid dan nama field', () => {
    throwsDate(() => assertIsoDate('2026-02-30'), 'date');
    throwsDate(() => assertIsoDate('x', 'transactionDate'), 'transactionDate');
    throwsDate(() => assertIsoDate(null, 'today'), 'today');
  });
});

describe('compareIsoDates (D-7)', () => {
  test('-1, 0, 1 berdasarkan perbandingan string ISO', () => {
    assert.equal(compareIsoDates('2026-12-16', '2026-12-17'), -1);
    assert.equal(compareIsoDates('2026-12-17', '2026-12-17'), 0);
    assert.equal(compareIsoDates('2026-12-18', '2026-12-17'), 1);
  });

  test('lintas bulan dan tahun', () => {
    assert.equal(compareIsoDates('2026-12-31', '2027-01-01'), -1);
    assert.equal(compareIsoDates('2027-01-01', '2026-12-31'), 1);
    assert.equal(compareIsoDates('2026-09-30', '2026-10-01'), -1);
  });

  test('tanggal tidak valid melempar date_invalid', () => {
    throwsDate(() => compareIsoDates('2026-02-30', '2026-12-17'), 'a');
    throwsDate(() => compareIsoDates('2026-12-17', 'abc'), 'b');
  });
});

describe('validateTransactionDate (D-4, D-5, D-6)', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('tanggal di dalam rentang, termasuk batas hari ini dan tanggal mulai', () => {
    isOk(validateTransactionDate('2026-12-14', context), '2026-12-14');
    isOk(validateTransactionDate('2026-12-17', context), '2026-12-17');
    isOk(validateTransactionDate('2026-12-10', context), '2026-12-10');
  });

  test('skenario 87: tanggal setelah hari ini ditolak', () => {
    isFail(validateTransactionDate('2026-12-18', context), 'date_in_future');
    isFail(validateTransactionDate('2099-01-01', context), 'date_in_future');
  });

  test('skenario 88: tanggal sebelum tanggal mulai pencatatan ditolak', () => {
    isFail(validateTransactionDate('2026-12-09', context), 'date_before_tracking_start');
    isFail(validateTransactionDate('2000-01-01', context), 'date_before_tracking_start');
  });

  test('format salah atau bukan tanggal nyata menghasilkan date_invalid', () => {
    for (const value of ['2026-02-30', '2026-2-3', '', null, undefined, 20261217]) {
      isFail(validateTransactionDate(value, context), 'date_invalid');
    }
  });

  test('tanpa konteks, atau bagian konteks kosong, bagian itu tidak diperiksa', () => {
    isOk(validateTransactionDate('2026-12-18'), '2026-12-18');
    isOk(validateTransactionDate('2026-12-18', null), '2026-12-18');
    isOk(validateTransactionDate('2026-12-18', { today: null, trackingStartDate: null }), '2026-12-18');
    isOk(validateTransactionDate('2000-01-01', { today: '2026-12-17' }), '2000-01-01');
    isOk(validateTransactionDate('2099-01-01', { trackingStartDate: '2026-12-10' }), '2099-01-01');
  });

  test('konteks yang tidak valid adalah pelanggaran pemanggil: melempar dengan nama field', () => {
    throwsDate(() => validateTransactionDate('2026-12-17', { today: '17-12-2026' }), 'today');
    throwsDate(() => validateTransactionDate('2026-12-17', { trackingStartDate: 'x' }), 'trackingStartDate');
  });

  test('skenario 77: pendaftaran 00:30 WIB memakai tanggal Jakarta sebagai today', () => {
    const today = todayJakarta(new Date('2026-12-16T17:30:00.000Z'));
    assert.equal(today, '2026-12-17');
    isOk(validateTransactionDate('2026-12-17', { today }), '2026-12-17');
    isFail(validateTransactionDate('2026-12-18', { today }), 'date_in_future');
  });
});

describe('toJakartaDate / todayJakarta (D-3)', () => {
  test('skenario 77: 00:30 WIB memakai tanggal WIB, bukan UTC', () => {
    // 2026-12-17 00:30 WIB = 2026-12-16 17:30 UTC
    assert.equal(todayJakarta(new Date('2026-12-16T17:30:00.000Z')), '2026-12-17');
    assert.equal(new Date('2026-12-16T17:30:00.000Z').toISOString().slice(0, 10), '2026-12-16');
  });

  test('batas pergantian hari tepat pukul 17:00 UTC', () => {
    assert.equal(todayJakarta(new Date('2026-12-17T16:59:59.999Z')), '2026-12-17');
    assert.equal(todayJakarta(new Date('2026-12-17T17:00:00.000Z')), '2026-12-18');
  });

  test('pergantian bulan, tahun, dan tahun kabisat', () => {
    assert.equal(todayJakarta(new Date('2026-12-31T17:00:00.000Z')), '2027-01-01');
    assert.equal(todayJakarta(new Date('2028-02-28T17:00:00.000Z')), '2028-02-29');
    assert.equal(todayJakarta(new Date('2027-02-28T17:00:00.000Z')), '2027-03-01');
  });

  test('menerima Date, epoch ms, dan string waktu', () => {
    const iso = '2026-12-17T20:00:00.000Z'; // 03:00 WIB tanggal berikutnya
    assert.equal(toJakartaDate(iso), '2026-12-18');
    assert.equal(toJakartaDate(new Date(iso)), '2026-12-18');
    assert.equal(toJakartaDate(Date.parse(iso)), '2026-12-18');
    assert.equal(toJakartaDate('2026-12-17T05:00:00+07:00'), '2026-12-17');
    assert.equal(toJakartaDate('2026-12-17'), '2026-12-17');
  });

  test('tanpa argumen memakai jam sistem dengan format YYYY-MM-DD', () => {
    assert.match(todayJakarta(), /^\d{4}-\d{2}-\d{2}$/);
  });

  test('waktu tidak valid melempar date_invalid', () => {
    for (const bad of ['abc', '', '   ', NaN, Infinity, null, undefined, {}, new Date('x')]) {
      throwsDate(() => toJakartaDate(bad));
    }
  });
});

describe('yesterdayJakarta', () => {
  test('kemarin menurut kalender Jakarta', () => {
    assert.equal(yesterdayJakarta(new Date('2026-12-13T03:00:00.000Z')), '2026-12-12');
    assert.equal(yesterdayJakarta(new Date('2026-12-16T17:30:00.000Z')), '2026-12-16');
    assert.equal(yesterdayJakarta(new Date('2026-12-31T17:00:00.000Z')), '2026-12-31');
    assert.equal(yesterdayJakarta(new Date('2027-03-01T00:00:00.000Z')), '2027-02-28');
  });
});

describe('addDays', () => {
  test('menambah dan mengurangi hari, lintas bulan dan tahun', () => {
    assert.equal(addDays('2026-12-17', 0), '2026-12-17');
    assert.equal(addDays('2026-12-17', 1), '2026-12-18');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2027-01-01', -1), '2026-12-31');
    assert.equal(addDays('2026-12-12', 20), '2027-01-01');
    assert.equal(addDays('2026-12-13', 365), '2027-12-13');
  });

  test('tahun kabisat', () => {
    assert.equal(addDays('2028-03-01', -1), '2028-02-29');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  });

  test('contoh PRD 9.7: jendela 30 hari berakhir 12 Desember dimulai 13 November', () => {
    assert.equal(addDays('2026-12-12', -29), '2026-11-13');
    assert.equal(addDays('2026-12-12', -6), '2026-12-06');
    assert.equal(addDays('2026-12-12', -9), '2026-12-03');
  });

  test('tanggal tidak valid melempar date_invalid', () => {
    throwsDate(() => addDays('2026-02-30', 1), 'date');
    throwsDate(() => addDays('17-12-2026', 1));
    throwsDate(() => addDays(null, 1));
  });

  test('jumlah hari bukan safe integer melempar RangeError', () => {
    for (const bad of [1.5, NaN, Infinity, '1', null, undefined, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => addDays('2026-12-17', bad), RangeError);
    }
  });

  test('hasil di luar rentang tahun melempar date_invalid', () => {
    throwsDate(() => addDays('9999-12-31', 1));
    throwsDate(() => addDays('2026-12-17', Number.MAX_SAFE_INTEGER));
    assert.equal(addDays('9999-12-30', 1), '9999-12-31');
    throwsDate(() => addDays('0001-01-01', -1));
  });
});

describe('diffInDays', () => {
  test('selisih hari later − earlier', () => {
    assert.equal(diffInDays('2026-12-17', '2026-12-17'), 0);
    assert.equal(diffInDays('2026-12-17', '2026-12-10'), 7);
    assert.equal(diffInDays('2026-12-10', '2026-12-17'), -7);
    assert.equal(diffInDays('2027-01-01', '2026-12-31'), 1);
    assert.equal(diffInDays('2028-03-01', '2028-02-28'), 2);
    assert.equal(diffInDays('2027-03-01', '2027-02-28'), 1);
  });

  test('contoh PRD 9.7: jumlah hari pengamatan = diffInDays(Y, T_first) + 1', () => {
    assert.equal(diffInDays('2026-12-12', '2026-11-13') + 1, 30);
    assert.equal(diffInDays('2026-12-12', '2026-12-03') + 1, 10);
  });

  test('konsisten dengan addDays', () => {
    for (const n of [-400, -31, -1, 0, 1, 28, 365, 1000]) {
      assert.equal(diffInDays(addDays('2026-12-17', n), '2026-12-17'), n);
    }
  });

  test('tanggal tidak valid melempar date_invalid dengan nama field', () => {
    throwsDate(() => diffInDays('2026-13-01', '2026-12-01'), 'later');
    throwsDate(() => diffInDays('2026-12-01', 'abc'), 'earlier');
  });
});

describe('dayOfWeek', () => {
  test('0 = Minggu sampai 6 = Sabtu', () => {
    assert.equal(dayOfWeek('2026-12-13'), 0);
    assert.equal(dayOfWeek('2026-12-14'), 1);
    assert.equal(dayOfWeek('2026-12-17'), 4);
    assert.equal(dayOfWeek('2026-12-19'), 6);
  });

  test('dihitung dari tanggal kalender, bukan zona waktu mesin', () => {
    assert.equal(dayOfWeek('2028-02-29'), 2);
    assert.equal(dayOfWeek('2026-01-01'), 4);
  });

  test('tanggal tidak valid melempar date_invalid', () => {
    throwsDate(() => dayOfWeek('2026-02-30'));
  });
});
