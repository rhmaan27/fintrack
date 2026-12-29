import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { validateUserProfileInput } from '../../shared/models/UserProfile.js';

const MAX = Number.MAX_SAFE_INTEGER;

const baseProfile = (overrides = {}) => ({
  openingBalance: 1_000_000,
  trackingStartDate: '2026-12-10',
  ...overrides,
});

const failWith = (result, code, field) => {
  assert.equal(result.ok, false);
  assert.equal(result.error.code, code);
  assert.equal(result.error.field, field);
};

describe('validateUserProfileInput: data valid', () => {
  test('profil minimal mendapat nilai bawaan null', () => {
    const result = validateUserProfileInput({ openingBalance: 0, trackingStartDate: '2026-12-17' });
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, {
      displayName: null,
      openingBalance: 0,
      trackingStartDate: '2026-12-17',
      onboardedAt: null,
    });
  });

  test('profil lengkap diteruskan', () => {
    const result = validateUserProfileInput(
      baseProfile({ displayName: 'Agri', onboardedAt: '2026-12-10T01:00:00Z' })
    );
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, {
      displayName: 'Agri',
      openingBalance: 1_000_000,
      trackingStartDate: '2026-12-10',
      onboardedAt: '2026-12-10T01:00:00Z',
    });
  });

  test('tanggal mulai tidak diperiksa terhadap hari ini karena aturan itu milik database', () => {
    assert.equal(validateUserProfileInput(baseProfile({ trackingStartDate: '2099-01-01' })).ok, true);
  });
});

describe('validateUserProfileInput: saldo awal', () => {
  test('skenario 79 dan 94: 0 dan MAX diterima', () => {
    assert.equal(validateUserProfileInput(baseProfile({ openingBalance: 0 })).ok, true);
    assert.equal(validateUserProfileInput(baseProfile({ openingBalance: MAX })).ok, true);
  });

  test('negatif, desimal, dan bukan angka ditolak dengan amount_invalid', () => {
    for (const bad of [-1, 1.5, NaN, Infinity, '0', null, undefined]) {
      failWith(validateUserProfileInput(baseProfile({ openingBalance: bad })), 'amount_invalid', 'openingBalance');
    }
  });

  test('skenario 94: MAX + 1 ditolak dengan amount_out_of_range', () => {
    failWith(
      validateUserProfileInput(baseProfile({ openingBalance: MAX + 1 })),
      'amount_out_of_range',
      'openingBalance'
    );
  });
});

describe('validateUserProfileInput: tanggal mulai', () => {
  test('tanggal kalender nyata diterima', () => {
    assert.equal(validateUserProfileInput(baseProfile({ trackingStartDate: '2028-02-29' })).ok, true);
  });

  test('format longgar dan non-kalender ditolak dengan date_invalid', () => {
    for (const bad of ['2026-02-30', '2026-2-3', '17-12-2026', '', null, undefined, 20261217]) {
      failWith(validateUserProfileInput(baseProfile({ trackingStartDate: bad })), 'date_invalid', 'trackingStartDate');
    }
  });
});

describe('validateUserProfileInput: nama tampilan', () => {
  test('dinormalisasi dan spasi saja atau null menjadi null', () => {
    assert.equal(validateUserProfileInput(baseProfile({ displayName: '  Agri   H ' })).value.displayName, 'Agri H');
    for (const empty of ['', '   ', null, undefined]) {
      assert.equal(validateUserProfileInput(baseProfile({ displayName: empty })).value.displayName, null);
    }
  });

  test('skenario 102: 50 diterima dan 51 ditolak', () => {
    assert.equal(validateUserProfileInput(baseProfile({ displayName: 'd'.repeat(50) })).ok, true);
    failWith(
      validateUserProfileInput(baseProfile({ displayName: 'd'.repeat(51) })),
      'text_too_long',
      'displayName'
    );
  });

  test('karakter kontrol dan bukan string ditolak', () => {
    failWith(validateUserProfileInput(baseProfile({ displayName: 'a\nb' })), 'text_control_character', 'displayName');
    failWith(validateUserProfileInput(baseProfile({ displayName: 5 })), 'text_empty', 'displayName');
  });
});

describe('validateUserProfileInput: onboardedAt dan payload', () => {
  test('onboardedAt kosong atau bukan string ditolak', () => {
    for (const bad of ['', '   ', 5]) {
      failWith(validateUserProfileInput(baseProfile({ onboardedAt: bad })), 'timestamp_invalid', 'onboardedAt');
    }
  });

  test('onboardedAt null atau tidak ada berarti belum onboarding', () => {
    assert.equal(validateUserProfileInput(baseProfile({ onboardedAt: null })).value.onboardedAt, null);
    assert.equal(validateUserProfileInput(baseProfile()).value.onboardedAt, null);
  });

  test('payload bukan objek ditolak dengan profile_invalid', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      failWith(validateUserProfileInput(bad), 'profile_invalid', 'profile');
    }
  });

  test('galat pertama mengikuti urutan saldo awal, tanggal mulai, nama tampilan', () => {
    const rusak = { openingBalance: -1, trackingStartDate: 'x', displayName: 'a'.repeat(51) };
    failWith(validateUserProfileInput(rusak), 'amount_invalid', 'openingBalance');
    failWith(validateUserProfileInput({ ...rusak, openingBalance: 0 }), 'date_invalid', 'trackingStartDate');
    failWith(
      validateUserProfileInput({ ...rusak, openingBalance: 0, trackingStartDate: '2026-12-10' }),
      'text_too_long',
      'displayName'
    );
  });
});