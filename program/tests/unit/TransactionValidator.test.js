import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { findForbiddenFields, validateGroupFields } from '../../shared/services/TransactionValidator.js';

const GROUP_ID = '00000000-0000-4000-8000-0000000000aa';

const MAX = Number.MAX_SAFE_INTEGER;

const uuid = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

const item = (number, amount, category = 'Makanan') => ({
  id: uuid(number),
  description: `Item ${number}`,
  amount,
  category,
});

const baseDraft = (overrides = {}) => ({
  id: GROUP_ID,
  type: 'expense',
  totalAmount: 300_000,
  transactionDate: '2026-12-17',
  title: 'Pengeluaran',
  notes: null,
  items: [],
  ...overrides,
});

describe('findForbiddenFields: draft yang bersih', () => {
  test('draft tanpa field terlarang menghasilkan array kosong', () => {
    assert.deepEqual(findForbiddenFields(baseDraft()), []);
    assert.deepEqual(findForbiddenFields(baseDraft({ items: [item(1, 100), item(2, 200)] })), []);
  });

  test('payload bukan objek diabaikan dan menghasilkan array kosong', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      assert.deepEqual(findForbiddenFields(bad), []);
    }
  });
});

describe('findForbiddenFields: field terlarang pada grup', () => {
  test('Lampiran B: userId, displayNo, dan requestId ditolak', () => {
    for (const name of ['userId', 'displayNo', 'requestId']) {
      assert.deepEqual(findForbiddenFields(baseDraft({ [name]: 'x' })), [
        { code: 'forbidden_field', field: name },
      ]);
    }
  });

  test('seluruh field milik server dan database ditolak', () => {
    const names = [
      'userId', 'user_id', 'displayNo', 'displayId', 'requestId',
      'createdAt', 'updatedAt', 'deletedAt', 'unallocatedAmount',
    ];
    for (const name of names) {
      const errors = findForbiddenFields(baseDraft({ [name]: 1 }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].code, 'forbidden_field');
      assert.equal(errors[0].field, name);
    }
  });

  test('nilai null tetap dianggap memuat field terlarang', () => {
    assert.deepEqual(findForbiddenFields(baseDraft({ displayNo: null })), [
      { code: 'forbidden_field', field: 'displayNo' },
    ]);
  });

  test('nilai undefined dianggap tidak memuat field karena tidak ikut terkirim sebagai JSON', () => {
    assert.deepEqual(findForbiddenFields(baseDraft({ displayNo: undefined })), []);
  });

  test('beberapa field terlarang dilaporkan sekaligus', () => {
    const errors = findForbiddenFields(baseDraft({ requestId: 'r', userId: 'u', displayNo: 3 }));
    assert.deepEqual(errors.map((entry) => entry.field), ['userId', 'displayNo', 'requestId']);
  });
});

describe('findForbiddenFields: field terlarang pada item', () => {
  test('galat membawa jalur items[n].nama', () => {
    const draft = baseDraft({ items: [item(1, 100), { ...item(2, 200), displayNo: 5 }] });
    assert.deepEqual(findForbiddenFields(draft), [
      { code: 'forbidden_field', field: 'items[1].displayNo' },
    ]);
  });

  test('field terlarang pada grup dan beberapa item dilaporkan berurutan', () => {
    const draft = baseDraft({
      requestId: 'r',
      items: [{ ...item(1, 100), createdAt: 'x' }, item(2, 200), { ...item(3, 300), deletedAt: 'y', displayId: 'id_001' }],
    });
    assert.deepEqual(findForbiddenFields(draft).map((entry) => entry.field), [
      'requestId',
      'items[0].createdAt',
      'items[2].displayId',
      'items[2].deletedAt',
    ]);
  });

  test('item yang bukan objek dilewati tanpa error', () => {
    const draft = baseDraft({ items: [null, 5, 'x', [], item(1, 100)] });
    assert.deepEqual(findForbiddenFields(draft), []);
  });

  test('items yang bukan array tidak diperiksa', () => {
    assert.deepEqual(findForbiddenFields(baseDraft({ items: 'x' })), []);
    assert.deepEqual(findForbiddenFields(baseDraft({ items: undefined })), []);
  });
});

describe('validateGroupFields: kerangka, id, jenis, dan nominal utama', () => {
  test('payload bukan objek menghasilkan group_invalid tanpa nilai', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      assert.deepEqual(validateGroupFields(bad), {
        errors: [{ code: 'group_invalid', field: 'draft' }],
        values: {},
      });
    }
  });

  test('draft valid menghasilkan nilai tanpa galat', () => {
    const result = validateGroupFields(baseDraft());
    assert.deepEqual(result.errors, []);
    assert.equal(result.values.id, GROUP_ID);
    assert.equal(result.values.type, 'expense');
    assert.equal(result.values.totalAmount, 300_000);
  });

  test('id bukan UUID ditolak dengan id_invalid, UUID huruf besar diterima', () => {
    for (const bad of ['abc', '', 5, null, undefined]) {
      assert.deepEqual(validateGroupFields(baseDraft({ id: bad })).errors, [
        { code: 'id_invalid', field: 'id' },
      ]);
    }
    assert.deepEqual(validateGroupFields(baseDraft({ id: GROUP_ID.toUpperCase() })).errors, []);
  });

  test('jenis selain income dan expense ditolak dengan type_invalid', () => {
    for (const bad of ['transfer', 'Income', '', null, undefined, 5]) {
      assert.deepEqual(validateGroupFields(baseDraft({ type: bad })).errors, [
        { code: 'type_invalid', field: 'type' },
      ]);
    }
    assert.deepEqual(validateGroupFields(baseDraft({ type: 'income' })).errors, []);
  });

  test('Lampiran B: nominal utama tidak valid ditolak dengan amount_invalid', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity, '300', null, undefined]) {
      const errors = validateGroupFields(baseDraft({ totalAmount: bad })).errors;
      assert.equal(errors.length, 1);
      assert.equal(errors[0].code, 'amount_invalid');
      assert.equal(errors[0].field, 'totalAmount');
    }
  });

  test('skenario 89 dan 90: MAX diterima dan MAX + 1 ditolak dengan amount_out_of_range', () => {
    assert.deepEqual(validateGroupFields(baseDraft({ totalAmount: MAX })).errors, []);
    assert.deepEqual(validateGroupFields(baseDraft({ totalAmount: 1 })).errors, []);
    const errors = validateGroupFields(baseDraft({ totalAmount: MAX + 1 })).errors;
    assert.equal(errors[0].code, 'amount_out_of_range');
    assert.equal(errors[0].field, 'totalAmount');
  });

  test('seluruh galat dikumpulkan sekaligus dan berurutan', () => {
    const result = validateGroupFields(baseDraft({ id: 'x', type: 'z', totalAmount: 0 }));
    assert.deepEqual(result.errors.map((entry) => entry.field), ['id', 'type', 'totalAmount']);
    assert.equal('id' in result.values, false);
    assert.equal('type' in result.values, false);
    assert.equal('totalAmount' in result.values, false);
  });

  test('field yang valid tetap masuk ke nilai walau field lain salah', () => {
    const result = validateGroupFields(baseDraft({ type: 'z' }));
    assert.equal(result.values.id, GROUP_ID);
    assert.equal(result.values.totalAmount, 300_000);
    assert.equal('type' in result.values, false);
  });
});