import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  TransactionItem,
  formatItemDisplayId,
  validateTransactionItemInput,
} from '../../shared/models/TransactionItem.js';

const ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000009';
const MAX = Number.MAX_SAFE_INTEGER;

const baseItem = () => ({
  id: ID,
  description: 'Bensin',
  amount: 150_000,
  category: 'Transportasi',
});

const failWith = (result, code, field) => {
  assert.equal(result.ok, false);
  assert.equal(result.error.code, code);
  assert.equal(result.error.field, field);
};

const throwsWith = (fn, code, field) => {
  assert.throws(fn, (error) => {
    assert.equal(error.code, code);
    assert.equal(error.field, field);
    return true;
  });
};

describe('formatItemDisplayId', () => {
  test('minimal tiga digit dengan awalan id_', () => {
    assert.equal(formatItemDisplayId(1), 'id_001');
    assert.equal(formatItemDisplayId(41), 'id_041');
    assert.equal(formatItemDisplayId(999), 'id_999');
    assert.equal(formatItemDisplayId(1000), 'id_1000');
  });

  test('displayNo yang bukan safe integer positif melempar RangeError', () => {
    for (const bad of [0, -1, 1.5, '1', null, NaN]) {
      assert.throws(() => formatItemDisplayId(bad), RangeError);
    }
  });
});

describe('validateTransactionItemInput: data valid', () => {
  test('item valid mendapat nilai bawaan null untuk field opsional', () => {
    const result = validateTransactionItemInput(baseItem());
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, {
      id: ID,
      displayNo: null,
      description: 'Bensin',
      amount: 150_000,
      category: 'Transportasi',
      createdAt: null,
      updatedAt: null,
    });
  });

  test('deskripsi dinormalisasi', () => {
    const result = validateTransactionItemInput({ ...baseItem(), description: '  Makan   siang ' });
    assert.equal(result.value.description, 'Makan siang');
  });

  test('displayNo dan timestamp diteruskan', () => {
    const result = validateTransactionItemInput({
      ...baseItem(),
      displayNo: 41,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    });
    assert.equal(result.value.displayNo, 41);
    assert.equal(result.value.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(result.value.updatedAt, '2026-12-18T00:00:00Z');
  });

  test('UUID huruf besar diterima', () => {
    const result = validateTransactionItemInput({ ...baseItem(), id: ID.toUpperCase() });
    assert.equal(result.ok, true);
  });

  test('field di luar kontrak diabaikan', () => {
    const result = validateTransactionItemInput({ ...baseItem(), type: 'income', note: 'x' });
    assert.equal(result.ok, true);
    assert.equal('type' in result.value, false);
    assert.equal('note' in result.value, false);
  });
});

describe('validateTransactionItemInput: id', () => {
  test('bukan UUID ditolak dengan id_invalid', () => {
    for (const bad of ['abc', '', 5, null, undefined, '00000000-0000-4000-8000-00000000000g']) {
      failWith(validateTransactionItemInput({ ...baseItem(), id: bad }), 'id_invalid', 'id');
    }
  });
});

describe('validateTransactionItemInput: description', () => {
  test('kosong, spasi saja, null, dan bukan string ditolak dengan text_empty', () => {
    for (const bad of ['', '   ', null, undefined, 5]) {
      failWith(validateTransactionItemInput({ ...baseItem(), description: bad }), 'text_empty', 'description');
    }
  });

  test('karakter kontrol ditolak', () => {
    failWith(
      validateTransactionItemInput({ ...baseItem(), description: 'a\nb' }),
      'text_control_character',
      'description'
    );
  });

  test('batas 100 code point: tepat diterima, lebih ditolak', () => {
    assert.equal(validateTransactionItemInput({ ...baseItem(), description: 'a'.repeat(100) }).ok, true);
    const result = validateTransactionItemInput({ ...baseItem(), description: 'a'.repeat(101) });
    failWith(result, 'text_too_long', 'description');
    assert.equal(result.error.maxLength, 100);
    assert.equal(result.error.actualLength, 101);
  });

  test('emoji dihitung satu code point', () => {
    assert.equal(validateTransactionItemInput({ ...baseItem(), description: '😀'.repeat(100) }).ok, true);
    failWith(
      validateTransactionItemInput({ ...baseItem(), description: '😀'.repeat(101) }),
      'text_too_long',
      'description'
    );
  });
});

describe('validateTransactionItemInput: amount', () => {
  test('nominal tidak valid ditolak dengan amount_invalid', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity, '300', null, undefined]) {
      failWith(validateTransactionItemInput({ ...baseItem(), amount: bad }), 'amount_invalid', 'amount');
    }
  });

  test('batas aman: MAX diterima, MAX + 1 ditolak dengan amount_out_of_range', () => {
    assert.equal(validateTransactionItemInput({ ...baseItem(), amount: MAX }).ok, true);
    failWith(
      validateTransactionItemInput({ ...baseItem(), amount: MAX + 1 }),
      'amount_out_of_range',
      'amount'
    );
  });

  test('nominal 1 diterima', () => {
    assert.equal(validateTransactionItemInput({ ...baseItem(), amount: 1 }).ok, true);
  });
});

describe('validateTransactionItemInput: category', () => {
  test('kosong, bukan string, spasi tepi, dan karakter kontrol ditolak', () => {
    for (const bad of ['', ' Makanan', 'Makanan ', 'Maka\tnan', null, 5, undefined]) {
      failWith(validateTransactionItemInput({ ...baseItem(), category: bad }), 'category_invalid', 'category');
    }
  });

  test('kategori disimpan apa adanya tanpa mengubah huruf besar-kecil', () => {
    const result = validateTransactionItemInput({ ...baseItem(), category: 'makanan' });
    assert.equal(result.ok, true);
    assert.equal(result.value.category, 'makanan');
  });
});

describe('validateTransactionItemInput: displayNo dan timestamp', () => {
  test('displayNo tidak valid ditolak', () => {
    for (const bad of [0, -1, 1.5, '1', NaN]) {
      failWith(validateTransactionItemInput({ ...baseItem(), displayNo: bad }), 'display_no_invalid', 'displayNo');
    }
  });

  test('displayNo null atau tidak ada diterima', () => {
    assert.equal(validateTransactionItemInput({ ...baseItem(), displayNo: null }).ok, true);
    assert.equal(validateTransactionItemInput(baseItem()).value.displayNo, null);
  });

  test('timestamp kosong atau bukan string ditolak', () => {
    for (const bad of ['', '   ', 5]) {
      failWith(validateTransactionItemInput({ ...baseItem(), createdAt: bad }), 'timestamp_invalid', 'createdAt');
      failWith(validateTransactionItemInput({ ...baseItem(), updatedAt: bad }), 'timestamp_invalid', 'updatedAt');
    }
  });
});

describe('validateTransactionItemInput: payload', () => {
  test('bukan objek ditolak dengan item_invalid', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      failWith(validateTransactionItemInput(bad), 'item_invalid', 'item');
    }
  });

  test('galat pertama mengikuti urutan id, deskripsi, nominal, kategori', () => {
    const rusak = { id: 'abc', description: '', amount: 0, category: '' };
    failWith(validateTransactionItemInput(rusak), 'id_invalid', 'id');
    failWith(validateTransactionItemInput({ ...rusak, id: ID }), 'text_empty', 'description');
    failWith(validateTransactionItemInput({ ...rusak, id: ID, description: 'a' }), 'amount_invalid', 'amount');
    failWith(
      validateTransactionItemInput({ ...rusak, id: ID, description: 'a', amount: 1 }),
      'category_invalid',
      'category'
    );
  });
});

describe('TransactionItem: konstruktor dan getter', () => {
  test('membuat item dan membaca seluruh properti', () => {
    const item = new TransactionItem({
      ...baseItem(),
      displayNo: 41,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    });
    assert.equal(item.id, ID);
    assert.equal(item.displayNo, 41);
    assert.equal(item.displayId, 'id_041');
    assert.equal(item.description, 'Bensin');
    assert.equal(item.amount, 150_000);
    assert.equal(item.category, 'Transportasi');
    assert.equal(item.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(item.updatedAt, '2026-12-18T00:00:00Z');
  });

  test('item yang belum disimpan tidak punya displayNo dan displayId', () => {
    const item = new TransactionItem(baseItem());
    assert.equal(item.displayNo, null);
    assert.equal(item.displayId, null);
    assert.equal(item.createdAt, null);
    assert.equal(item.updatedAt, null);
  });

  test('field privat dan tidak dapat diubah dari luar', () => {
    const item = new TransactionItem(baseItem());
    assert.deepEqual(Object.keys(item), []);
    assert.equal(Object.isFrozen(item), true);
    assert.throws(() => {
      item.amount = 1;
    }, TypeError);
    assert.equal(item.amount, 150_000);
  });

  test('item tidak punya type karena jenis ada pada grup', () => {
    const item = new TransactionItem(baseItem());
    assert.equal(item.type, undefined);
  });

  test('data tidak valid melempar error berisi code dan field', () => {
    throwsWith(() => new TransactionItem({ ...baseItem(), amount: 0 }), 'amount_invalid', 'amount');
    throwsWith(() => new TransactionItem({ ...baseItem(), id: 'abc' }), 'id_invalid', 'id');
    throwsWith(() => new TransactionItem({ ...baseItem(), category: '' }), 'category_invalid', 'category');
    throwsWith(() => new TransactionItem(), 'item_invalid', 'item');
  });

  test('error teks membawa maxLength dan actualLength', () => {
    assert.throws(
      () => new TransactionItem({ ...baseItem(), description: 'a'.repeat(101) }),
      (error) => {
        assert.equal(error.code, 'text_too_long');
        assert.equal(error.maxLength, 100);
        assert.equal(error.actualLength, 101);
        return true;
      }
    );
  });
});

describe('TransactionItem: withUpdates', () => {
  const item = () =>
    new TransactionItem({
      ...baseItem(),
      displayNo: 41,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    });

  test('mengubah satu atau beberapa properti dan menghasilkan instance baru', () => {
    const asal = item();
    const baru = asal.withUpdates({ description: 'Makan siang', amount: 200_000, category: 'Makanan' });
    assert.notEqual(baru, asal);
    assert.equal(baru.description, 'Makan siang');
    assert.equal(baru.amount, 200_000);
    assert.equal(baru.category, 'Makanan');
    assert.equal(asal.description, 'Bensin');
    assert.equal(asal.amount, 150_000);
    assert.equal(asal.category, 'Transportasi');
    assert.equal(asal.withUpdates({ amount: 1 }).description, 'Bensin');
  });

  test('id, displayNo, dan timestamp dipertahankan', () => {
    const baru = item().withUpdates({ amount: 200_000 });
    assert.equal(baru.id, ID);
    assert.equal(baru.displayNo, 41);
    assert.equal(baru.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(baru.updatedAt, '2026-12-18T00:00:00Z');
  });

  test('patch kosong atau bernilai undefined menghasilkan salinan yang sama nilainya', () => {
    const asal = item();
    const salinan = asal.withUpdates();
    assert.notEqual(salinan, asal);
    assert.deepEqual(salinan.toJSON(), asal.toJSON());
    assert.deepEqual(asal.withUpdates({ amount: undefined }).toJSON(), asal.toJSON());
  });

  test('deskripsi hasil pembaruan dinormalisasi', () => {
    assert.equal(item().withUpdates({ description: '  Makan   siang ' }).description, 'Makan siang');
  });

  test('nilai tidak valid melempar error dan item asal tidak berubah', () => {
    const asal = item();
    throwsWith(() => asal.withUpdates({ amount: -5 }), 'amount_invalid', 'amount');
    throwsWith(() => asal.withUpdates({ category: '' }), 'category_invalid', 'category');
    throwsWith(() => asal.withUpdates({ description: '   ' }), 'text_empty', 'description');
    assert.equal(asal.amount, 150_000);
  });

  test('null bukan berarti tidak diubah', () => {
    throwsWith(() => item().withUpdates({ amount: null }), 'amount_invalid', 'amount');
    throwsWith(() => item().withUpdates({ description: null }), 'text_empty', 'description');
  });

  test('id, displayNo, dan field lain di patch diabaikan', () => {
    const baru = item().withUpdates({ id: OTHER_ID, displayNo: 99, type: 'income' });
    assert.equal(baru.id, ID);
    assert.equal(baru.displayNo, 41);
    assert.equal(baru.category, 'Transportasi');
  });

  test('patch yang bukan objek melempar item_invalid', () => {
    for (const bad of [null, 5, 'x', []]) {
      throwsWith(() => item().withUpdates(bad), 'item_invalid', 'patch');
    }
  });
});

describe('TransactionItem: toDraft dan toJSON', () => {
  const item = () =>
    new TransactionItem({
      ...baseItem(),
      displayNo: 41,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    });

  test('toDraft hanya memuat id, description, amount, dan category', () => {
    assert.deepEqual(item().toDraft(), baseItem());
    assert.deepEqual(Object.keys(item().toDraft()).sort(), ['amount', 'category', 'description', 'id']);
  });

  test('toJSON memuat read model lengkap', () => {
    assert.deepEqual(item().toJSON(), {
      id: ID,
      displayNo: 41,
      description: 'Bensin',
      amount: 150_000,
      category: 'Transportasi',
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    });
  });

  test('JSON.stringify memakai toJSON', () => {
    const asal = item();
    assert.equal(JSON.stringify(asal), JSON.stringify(asal.toJSON()));
  });
});

describe('TransactionItem: fromJSON', () => {
  test('data valid menghasilkan instance TransactionItem', () => {
    const result = TransactionItem.fromJSON(baseItem());
    assert.equal(result.ok, true);
    assert.equal(result.value instanceof TransactionItem, true);
    assert.equal(result.value.amount, 150_000);
  });

  test('data tidak valid mengembalikan hasil gagal tanpa melempar exception', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}]) {
      assert.doesNotThrow(() => TransactionItem.fromJSON(bad));
      assert.equal(TransactionItem.fromJSON(bad).ok, false);
    }
    failWith(TransactionItem.fromJSON({}), 'id_invalid', 'id');
    failWith(TransactionItem.fromJSON({ ...baseItem(), amount: 0 }), 'amount_invalid', 'amount');
  });

  test('toJSON lalu fromJSON menghasilkan item yang sama', () => {
    const asal = new TransactionItem({ ...baseItem(), displayNo: 41, createdAt: '2026-12-17T00:00:00Z' });
    const hasil = TransactionItem.fromJSON(asal.toJSON());
    assert.equal(hasil.ok, true);
    assert.deepEqual(hasil.value.toJSON(), asal.toJSON());
  });
});