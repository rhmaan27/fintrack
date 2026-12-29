import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  TransactionGroup,
  formatGroupDisplayId,
  validateTransactionGroupInput,
} from '../../shared/models/TransactionGroup.js';

const GROUP_ID = '00000000-0000-4000-8000-0000000000aa';
const MAX = Number.MAX_SAFE_INTEGER;

const uuid = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

const item = (number, amount, category = 'Makanan') => ({
  id: uuid(number),
  description: `Item ${number}`,
  amount,
  category,
});

const baseGroup = (overrides = {}) => ({
  id: GROUP_ID,
  type: 'expense',
  totalAmount: 300_000,
  transactionDate: '2026-12-17',
  title: 'Pengeluaran',
  notes: null,
  items: [],
  ...overrides,
});

const makeGroup = (overrides = {}) => new TransactionGroup(baseGroup(overrides));

const failWith = (result, code, field) => {
  assert.equal(result.ok, false);
  assert.equal(result.error.code, code);
  if (field !== undefined) {
    assert.equal(result.error.field, field);
  }
};

const okGroup = (result) => {
  assert.equal(result.ok, true);
  assert.equal(result.value instanceof TransactionGroup, true);
  return result.value;
};

describe('formatGroupDisplayId', () => {
  test('minimal tiga digit dengan awalan TRX-', () => {
    assert.equal(formatGroupDisplayId(1), 'TRX-001');
    assert.equal(formatGroupDisplayId(14), 'TRX-014');
    assert.equal(formatGroupDisplayId(1000), 'TRX-1000');
  });

  test('displayNo yang bukan safe integer positif melempar RangeError', () => {
    for (const bad of [0, -1, 1.5, '1', null, NaN]) {
      assert.throws(() => formatGroupDisplayId(bad), RangeError);
    }
  });
});

describe('validateTransactionGroupInput: data valid', () => {
  test('grup valid tanpa item', () => {
    const result = validateTransactionGroupInput(baseGroup());
    assert.equal(result.ok, true);
    assert.equal(result.value.unallocatedAmount, 300_000);
    assert.equal(result.value.items.length, 0);
    assert.equal(result.value.displayNo, null);
    assert.equal(result.value.createdAt, null);
    assert.equal(result.value.updatedAt, null);
  });

  test('skenario 1: rincian 150k + 100k + 50k dari 300k pas, sisa 0', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ items: [item(1, 150_000, 'Transportasi'), item(2, 100_000), item(3, 50_000, 'Hiburan')] })
    );
    assert.equal(result.ok, true);
    assert.equal(result.value.unallocatedAmount, 0);
  });

  test('skenario 2: rincian 150k + 100k dari 300k menyisakan 50k', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ items: [item(1, 150_000, 'Transportasi'), item(2, 100_000)] })
    );
    assert.equal(result.ok, true);
    assert.equal(result.value.unallocatedAmount, 50_000);
  });

  test('judul dan catatan dinormalisasi, catatan spasi saja menjadi null', () => {
    const result = validateTransactionGroupInput(baseGroup({ title: '  Makan   siang ', notes: '   ' }));
    assert.equal(result.value.title, 'Makan siang');
    assert.equal(result.value.notes, null);
    assert.equal(validateTransactionGroupInput(baseGroup({ notes: ' catatan  penting ' })).value.notes, 'catatan penting');
  });

  test('jenis income dengan kategori income diterima', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ type: 'income', title: 'Pemasukan', items: [item(1, 100_000, 'Gaji')] })
    );
    assert.equal(result.ok, true);
  });

  test('displayNo dan timestamp diteruskan', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ displayNo: 14, createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-18T00:00:00Z' })
    );
    assert.equal(result.value.displayNo, 14);
    assert.equal(result.value.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(result.value.updatedAt, '2026-12-18T00:00:00Z');
  });
});

describe('validateTransactionGroupInput: field grup', () => {
  test('payload bukan objek ditolak dengan group_invalid', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      failWith(validateTransactionGroupInput(bad), 'group_invalid', 'group');
    }
  });

  test('id bukan UUID ditolak', () => {
    for (const bad of ['abc', '', 5, null, undefined]) {
      failWith(validateTransactionGroupInput(baseGroup({ id: bad })), 'id_invalid', 'id');
    }
  });

  test('jenis selain income dan expense ditolak', () => {
    for (const bad of ['transfer', 'Income', '', null, undefined, 5]) {
      failWith(validateTransactionGroupInput(baseGroup({ type: bad })), 'type_invalid', 'type');
    }
  });

  test('nominal utama: Lampiran B', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity, '300', null, undefined]) {
      failWith(validateTransactionGroupInput(baseGroup({ totalAmount: bad })), 'amount_invalid', 'totalAmount');
    }
    failWith(validateTransactionGroupInput(baseGroup({ totalAmount: MAX + 1 })), 'amount_out_of_range', 'totalAmount');
    assert.equal(validateTransactionGroupInput(baseGroup({ totalAmount: MAX })).ok, true);
    assert.equal(validateTransactionGroupInput(baseGroup({ totalAmount: 1 })).ok, true);
  });

  test('tanggal harus tanggal kalender nyata', () => {
    for (const bad of ['2026-02-30', '2026-2-3', '', null, undefined, 20261217]) {
      failWith(validateTransactionGroupInput(baseGroup({ transactionDate: bad })), 'date_invalid', 'transactionDate');
    }
    assert.equal(validateTransactionGroupInput(baseGroup({ transactionDate: '2028-02-29' })).ok, true);
  });

  test('judul kosong, terlalu panjang, dan berkarakter kontrol ditolak', () => {
    failWith(validateTransactionGroupInput(baseGroup({ title: '   ' })), 'text_empty', 'title');
    failWith(validateTransactionGroupInput(baseGroup({ title: null })), 'text_empty', 'title');
    failWith(validateTransactionGroupInput(baseGroup({ title: 'a\nb' })), 'text_control_character', 'title');
    failWith(validateTransactionGroupInput(baseGroup({ title: 'a'.repeat(101) })), 'text_too_long', 'title');
    assert.equal(validateTransactionGroupInput(baseGroup({ title: 'a'.repeat(100) })).ok, true);
  });

  test('catatan: 500 diterima, 501 ditolak, karakter kontrol ditolak', () => {
    assert.equal(validateTransactionGroupInput(baseGroup({ notes: 'n'.repeat(500) })).ok, true);
    failWith(validateTransactionGroupInput(baseGroup({ notes: 'n'.repeat(501) })), 'text_too_long', 'notes');
    failWith(validateTransactionGroupInput(baseGroup({ notes: 'a\nb' })), 'text_control_character', 'notes');
  });

  test('displayNo dan timestamp tidak valid ditolak', () => {
    for (const bad of [0, -1, 1.5, '1', NaN]) {
      failWith(validateTransactionGroupInput(baseGroup({ displayNo: bad })), 'display_no_invalid', 'displayNo');
    }
    for (const bad of ['', '   ', 5]) {
      failWith(validateTransactionGroupInput(baseGroup({ createdAt: bad })), 'timestamp_invalid', 'createdAt');
      failWith(validateTransactionGroupInput(baseGroup({ updatedAt: bad })), 'timestamp_invalid', 'updatedAt');
    }
  });

  test('items harus berupa array', () => {
    for (const bad of [undefined, null, 'x', {}, 5]) {
      failWith(validateTransactionGroupInput(baseGroup({ items: bad })), 'group_invalid', 'items');
    }
  });
});

describe('validateTransactionGroupInput: item dalam grup', () => {
  test('galat item membawa jalur field items[n]', () => {
    const result = validateTransactionGroupInput(baseGroup({ items: [item(1, 100), item(2, 0)] }));
    failWith(result, 'amount_invalid', 'items[1].amount');
    failWith(
      validateTransactionGroupInput(baseGroup({ items: [{ ...item(1, 100), id: 'abc' }] })),
      'id_invalid',
      'items[0].id'
    );
    failWith(validateTransactionGroupInput(baseGroup({ items: [null] })), 'item_invalid', 'items[0]');
  });

  test('skenario 18: kategori tidak sesuai jenis ditolak', () => {
    failWith(
      validateTransactionGroupInput(baseGroup({ items: [item(1, 100, 'Gaji')] })),
      'category_invalid',
      'items[0].category'
    );
    failWith(
      validateTransactionGroupInput(baseGroup({ type: 'income', items: [item(1, 100, 'Makanan')] })),
      'category_invalid',
      'items[0].category'
    );
  });

  test('kategori dicocokkan persis termasuk huruf besar-kecil', () => {
    failWith(
      validateTransactionGroupInput(baseGroup({ items: [item(1, 100, 'makanan')] })),
      'category_invalid',
      'items[0].category'
    );
  });

  test('UUID item ganda ditolak, termasuk beda huruf besar-kecil', () => {
    failWith(
      validateTransactionGroupInput(baseGroup({ items: [item(1, 100), item(1, 200)] })),
      'duplicate_item_id',
      'items[1].id'
    );
    const upper = { ...item(1, 100), id: uuid(1).toUpperCase().replace('X', 'x') };
    failWith(
      validateTransactionGroupInput(baseGroup({ items: [item(1, 100), upper] })),
      'duplicate_item_id',
      'items[1].id'
    );
  });

  test('skenario 3: 150k + 100k + 100k dari 300k melebihi 50k', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ items: [item(1, 150_000, 'Transportasi'), item(2, 100_000), item(3, 100_000)] })
    );
    failWith(result, 'items_exceed_total', 'items');
    assert.equal(result.error.excessAmount, 50_000);
  });

  test('kelebihan dihitung dari seluruh item setelah melewati nominal utama', () => {
    const result = validateTransactionGroupInput(
      baseGroup({ totalAmount: 100, items: [item(1, 80), item(2, 50), item(3, 30)] })
    );
    failWith(result, 'items_exceed_total');
    assert.equal(result.error.excessAmount, 60);
  });

  test('skenario 92: kelebihan yang tidak aman dihentikan dengan amount_out_of_range', () => {
    const items = [item(1, MAX), item(2, MAX), item(3, MAX)];
    failWith(validateTransactionGroupInput(baseGroup({ totalAmount: MAX, items })), 'amount_out_of_range', 'items');
    const dua = validateTransactionGroupInput(baseGroup({ totalAmount: MAX, items: items.slice(0, 2) }));
    failWith(dua, 'items_exceed_total');
    assert.equal(dua.error.excessAmount, MAX);
  });

  test('item dengan nominal tepat MAX pada total MAX diterima', () => {
    const result = validateTransactionGroupInput(baseGroup({ totalAmount: MAX, items: [item(1, MAX)] }));
    assert.equal(result.ok, true);
    assert.equal(result.value.unallocatedAmount, 0);
  });
});

describe('TransactionGroup: konstruktor dan getter', () => {
  test('membaca seluruh properti', () => {
    const group = makeGroup({
      displayNo: 14,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
      items: [item(1, 150_000, 'Transportasi'), item(2, 100_000)],
    });
    assert.equal(group.id, GROUP_ID);
    assert.equal(group.displayNo, 14);
    assert.equal(group.displayId, 'TRX-014');
    assert.equal(group.type, 'expense');
    assert.equal(group.totalAmount, 300_000);
    assert.equal(group.transactionDate, '2026-12-17');
    assert.equal(group.title, 'Pengeluaran');
    assert.equal(group.notes, null);
    assert.equal(group.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(group.updatedAt, '2026-12-18T00:00:00Z');
    assert.equal(group.items.length, 2);
    assert.equal(group.itemsTotal, 250_000);
    assert.equal(group.unallocatedAmount, 50_000);
  });

  test('grup yang belum disimpan tidak punya displayNo dan displayId', () => {
    const group = makeGroup();
    assert.equal(group.displayNo, null);
    assert.equal(group.displayId, null);
  });

  test('grup boleh tanpa item dan seluruh nominal menjadi sisa', () => {
    const group = makeGroup();
    assert.equal(group.items.length, 0);
    assert.equal(group.itemsTotal, 0);
    assert.equal(group.unallocatedAmount, 300_000);
  });

  test('urutan item dipertahankan', () => {
    const group = makeGroup({ items: [item(3, 10), item(1, 10), item(2, 10)] });
    assert.deepEqual(group.items.map((entry) => entry.id), [uuid(3), uuid(1), uuid(2)]);
  });

  test('field privat, beku, dan tidak dapat diubah dari luar', () => {
    const group = makeGroup({ items: [item(1, 100)] });
    assert.deepEqual(Object.keys(group), []);
    assert.equal(Object.isFrozen(group), true);
    assert.throws(() => {
      group.totalAmount = 1;
    }, TypeError);
    assert.throws(() => {
      group.type = 'income';
    }, TypeError);
    assert.equal(group.totalAmount, 300_000);
    assert.equal(group.type, 'expense');
  });

  test('items mengembalikan salinan sehingga koleksi tidak dapat diubah dari luar', () => {
    const group = makeGroup({ items: [item(1, 100)] });
    const salinan = group.items;
    salinan.push(salinan[0]);
    salinan.length = 0;
    assert.equal(group.items.length, 1);
  });

  test('data tidak valid melempar error berisi code dan field', () => {
    assert.throws(
      () => makeGroup({ totalAmount: 0 }),
      (error) => error.code === 'amount_invalid' && error.field === 'totalAmount'
    );
    assert.throws(
      () => makeGroup({ type: 'transfer' }),
      (error) => error.code === 'type_invalid' && error.field === 'type'
    );
    assert.throws(
      () => makeGroup({ items: [item(1, 400_000)] }),
      (error) => error.code === 'items_exceed_total' && error.excessAmount === 100_000
    );
    assert.throws(
      () => new TransactionGroup(),
      (error) => error.code === 'group_invalid'
    );
  });
});

describe('TransactionGroup: toDraft dan toJSON', () => {
  const group = () =>
    makeGroup({
      displayNo: 14,
      createdAt: '2026-12-17T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
      notes: 'catatan',
      items: [{ ...item(1, 150_000, 'Transportasi'), displayNo: 41 }],
    });

  test('toDraft hanya memuat field draft dan tanpa data milik server', () => {
    const draft = group().toDraft();
    assert.deepEqual(Object.keys(draft).sort(), [
      'id', 'items', 'notes', 'title', 'totalAmount', 'transactionDate', 'type',
    ]);
    assert.deepEqual(draft.items, [item(1, 150_000, 'Transportasi')]);
    assert.equal(draft.id, GROUP_ID);
    assert.equal(draft.notes, 'catatan');
  });

  test('toJSON memuat read model dengan item bersarang', () => {
    const json = group().toJSON();
    assert.equal(json.displayNo, 14);
    assert.equal(json.createdAt, '2026-12-17T00:00:00Z');
    assert.equal(json.items[0].displayNo, 41);
    assert.equal(json.items.length, 1);
    assert.equal(JSON.stringify(group()), JSON.stringify(json));
  });

  test('draft yang valid dapat dijadikan grup kembali', () => {
    const hasil = TransactionGroup.fromJSON(group().toDraft());
    const baru = okGroup(hasil);
    assert.equal(baru.displayNo, null);
    assert.equal(baru.items[0].displayNo, null);
    assert.deepEqual(baru.toDraft(), group().toDraft());
  });
});

describe('TransactionGroup: fromJSON', () => {
  test('data valid menghasilkan instance TransactionGroup', () => {
    const result = TransactionGroup.fromJSON(baseGroup({ items: [item(1, 100)] }));
    assert.equal(okGroup(result).items.length, 1);
  });

  test('data tidak valid mengembalikan hasil gagal tanpa melempar exception', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}]) {
      assert.doesNotThrow(() => TransactionGroup.fromJSON(bad));
      assert.equal(TransactionGroup.fromJSON(bad).ok, false);
    }
    failWith(TransactionGroup.fromJSON({}), 'id_invalid', 'id');
    failWith(TransactionGroup.fromJSON(baseGroup({ totalAmount: 0 })), 'amount_invalid', 'totalAmount');
  });

  test('toJSON lalu fromJSON menghasilkan grup yang sama', () => {
    const asal = makeGroup({
      displayNo: 14,
      createdAt: '2026-12-17T00:00:00Z',
      items: [{ ...item(1, 150_000, 'Transportasi'), displayNo: 41 }, { ...item(2, 100_000), displayNo: 42 }],
    });
    const hasil = okGroup(TransactionGroup.fromJSON(asal.toJSON()));
    assert.deepEqual(hasil.toJSON(), asal.toJSON());
  });
});

describe('TransactionGroup: addItem', () => {
  test('menambah item dan menghasilkan grup baru, grup asal tidak berubah', () => {
    const asal = makeGroup();
    const baru = okGroup(asal.addItem(item(1, 150_000, 'Transportasi')));
    assert.notEqual(baru, asal);
    assert.equal(baru.items.length, 1);
    assert.equal(baru.unallocatedAmount, 150_000);
    assert.equal(baru.totalAmount, 300_000);
    assert.equal(asal.items.length, 0);
    assert.equal(asal.unallocatedAmount, 300_000);
  });

  test('skenario 1 dan 17: item terakhir boleh tepat menghabiskan sisa', () => {
    let group = makeGroup();
    group = okGroup(group.addItem(item(1, 150_000, 'Transportasi')));
    group = okGroup(group.addItem(item(2, 100_000)));
    group = okGroup(group.addItem(item(3, 50_000, 'Hiburan')));
    assert.equal(group.unallocatedAmount, 0);
    assert.equal(group.items.length, 3);
  });

  test('skenario 3: melebihi sisa ditolak dengan excessAmount, grup tidak berubah', () => {
    const group = okGroup(makeGroup().addItem(item(1, 250_000)));
    const result = group.addItem(item(2, 100_000));
    failWith(result, 'items_exceed_total', 'items[1].amount');
    assert.equal(result.error.excessAmount, 50_000);
    assert.equal(group.items.length, 1);
  });

  test('skenario 18: kategori tidak sesuai jenis ditolak', () => {
    failWith(makeGroup().addItem(item(1, 100, 'Gaji')), 'category_invalid', 'items[0].category');
    failWith(makeGroup({ type: 'income' }).addItem(item(1, 100, 'Makanan')), 'category_invalid');
  });

  test('UUID item ganda ditolak', () => {
    const group = okGroup(makeGroup().addItem(item(1, 100)));
    failWith(group.addItem(item(1, 100)), 'duplicate_item_id', 'items[1].id');
  });

  test('data item tidak valid ditolak dengan jalur field items[n]', () => {
    failWith(makeGroup().addItem({ ...item(1, 0) }), 'amount_invalid', 'items[0].amount');
    failWith(makeGroup().addItem({ ...item(1, 100), description: '  ' }), 'text_empty', 'items[0].description');
    failWith(makeGroup().addItem({ ...item(1, 100), id: 'abc' }), 'id_invalid', 'items[0].id');
    failWith(makeGroup().addItem(null), 'item_invalid', 'items[0]');
  });

  test('field milik server pada item baru diabaikan', () => {
    const group = okGroup(makeGroup().addItem({ ...item(1, 100), displayNo: 99, createdAt: 'x' }));
    assert.equal(group.items[0].displayNo, null);
    assert.equal(group.items[0].createdAt, null);
  });

  test('item baru ditambahkan di akhir dan deskripsinya dinormalisasi', () => {
    let group = okGroup(makeGroup().addItem(item(1, 100)));
    group = okGroup(group.addItem({ ...item(2, 100), description: '  Makan   siang ' }));
    assert.equal(group.items[1].id, uuid(2));
    assert.equal(group.items[1].description, 'Makan siang');
  });
});

describe('TransactionGroup: updateItem', () => {
  const group = () =>
    makeGroup({
      items: [
        { ...item(1, 150_000, 'Transportasi'), displayNo: 41 },
        item(2, 100_000),
      ],
    });

  test('skenario 15: mengubah deskripsi, nominal, dan kategori; id dan displayNo tetap', () => {
    const baru = okGroup(
      group().updateItem(uuid(1), { description: 'Bensin motor', amount: 180_000, category: 'Kebutuhan Pribadi' })
    );
    const diubah = baru.items[0];
    assert.equal(diubah.id, uuid(1));
    assert.equal(diubah.displayNo, 41);
    assert.equal(diubah.description, 'Bensin motor');
    assert.equal(diubah.amount, 180_000);
    assert.equal(diubah.category, 'Kebutuhan Pribadi');
    assert.equal(baru.totalAmount, 300_000);
    assert.equal(baru.unallocatedAmount, 20_000);
  });

  test('grup asal tidak berubah', () => {
    const asal = group();
    okGroup(asal.updateItem(uuid(1), { amount: 200_000 }));
    assert.equal(asal.items[0].amount, 150_000);
    assert.equal(asal.unallocatedAmount, 50_000);
  });

  test('skenario 16: nominal baru melebihi sisa ditolak', () => {
    const result = group().updateItem(uuid(1), { amount: 250_000 });
    failWith(result, 'items_exceed_total', 'items[0].amount');
    assert.equal(result.error.excessAmount, 50_000);
  });

  test('nominal baru boleh tepat menghabiskan sisa dan boleh diturunkan', () => {
    const penuh = okGroup(group().updateItem(uuid(1), { amount: 200_000 }));
    assert.equal(penuh.unallocatedAmount, 0);
    const turun = okGroup(group().updateItem(uuid(1), { amount: 10 }));
    assert.equal(turun.unallocatedAmount, 199_990);
  });

  test('kategori yang tidak sesuai jenis ditolak', () => {
    failWith(group().updateItem(uuid(1), { category: 'Gaji' }), 'category_invalid', 'items[0].category');
  });

  test('item yang tidak ada ditolak dengan not_found', () => {
    failWith(group().updateItem(uuid(9), { amount: 1 }), 'not_found', 'itemId');
  });

  test('nilai tidak valid ditolak dan null bukan berarti tidak diubah', () => {
    failWith(group().updateItem(uuid(1), { amount: -5 }), 'amount_invalid', 'items[0].amount');
    failWith(group().updateItem(uuid(1), { amount: null }), 'amount_invalid', 'items[0].amount');
    failWith(group().updateItem(uuid(1), { description: '   ' }), 'text_empty', 'items[0].description');
  });

  test('patch yang bukan objek ditolak dengan item_invalid', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      failWith(group().updateItem(uuid(1), bad), 'item_invalid', 'patch');
    }
  });

  test('id dan displayNo pada patch diabaikan', () => {
    const baru = okGroup(group().updateItem(uuid(1), { id: uuid(9), displayNo: 99, amount: 160_000 }));
    assert.equal(baru.items[0].id, uuid(1));
    assert.equal(baru.items[0].displayNo, 41);
  });

  test('patch kosong menghasilkan grup yang sama nilainya', () => {
    const asal = group();
    const baru = okGroup(asal.updateItem(uuid(1), {}));
    assert.notEqual(baru, asal);
    assert.deepEqual(baru.toJSON(), asal.toJSON());
  });
});

describe('TransactionGroup: removeItem', () => {
  const group = () =>
    makeGroup({
      items: [item(1, 150_000, 'Transportasi'), item(2, 100_000), item(3, 50_000, 'Hiburan')],
    });

  test('skenario 4: nominal utama tetap dan sisa bertambah', () => {
    const baru = okGroup(group().removeItem(uuid(1)));
    assert.equal(baru.totalAmount, 300_000);
    assert.equal(baru.itemsTotal, 150_000);
    assert.equal(baru.unallocatedAmount, 150_000);
    assert.deepEqual(baru.items.map((entry) => entry.id), [uuid(2), uuid(3)]);
  });

  test('skenario 5: menghapus semua item tidak menghapus grup', () => {
    let baru = okGroup(group().removeItem(uuid(1)));
    baru = okGroup(baru.removeItem(uuid(2)));
    baru = okGroup(baru.removeItem(uuid(3)));
    assert.equal(baru.items.length, 0);
    assert.equal(baru.totalAmount, 300_000);
    assert.equal(baru.unallocatedAmount, 300_000);
  });

  test('item yang tidak ada atau sudah dibuang ditolak dengan not_found', () => {
    failWith(group().removeItem(uuid(9)), 'not_found', 'itemId');
    const baru = okGroup(group().removeItem(uuid(1)));
    failWith(baru.removeItem(uuid(1)), 'not_found');
  });

  test('grup asal tidak berubah', () => {
    const asal = group();
    okGroup(asal.removeItem(uuid(1)));
    assert.equal(asal.items.length, 3);
  });

  test('skenario 17: sisa hasil penghapusan dapat diisi item baru sampai pas', () => {
    let baru = okGroup(group().removeItem(uuid(1)));
    baru = okGroup(baru.addItem(item(4, 150_000, 'Transportasi')));
    assert.equal(baru.unallocatedAmount, 0);
  });
});

describe('TransactionGroup: updateTotalAmount', () => {
  const group = () => makeGroup({ items: [item(1, 150_000, 'Transportasi'), item(2, 100_000)] });

  test('menaikkan nominal utama menambah sisa', () => {
    const baru = okGroup(group().updateTotalAmount(400_000));
    assert.equal(baru.totalAmount, 400_000);
    assert.equal(baru.unallocatedAmount, 150_000);
    assert.equal(baru.items.length, 2);
  });

  test('menurunkan sampai tepat sama dengan total rincian diterima', () => {
    const baru = okGroup(group().updateTotalAmount(250_000));
    assert.equal(baru.unallocatedAmount, 0);
  });

  test('skenario TX-5: lebih kecil dari total rincian ditolak dengan excessAmount', () => {
    const result = group().updateTotalAmount(200_000);
    failWith(result, 'items_exceed_total', 'totalAmount');
    assert.equal(result.error.excessAmount, 50_000);
  });

  test('nominal tidak valid ditolak', () => {
    for (const bad of [0, -1, 1.5, NaN, '300000', null, undefined]) {
      failWith(group().updateTotalAmount(bad), 'amount_invalid', 'totalAmount');
    }
    failWith(group().updateTotalAmount(MAX + 1), 'amount_out_of_range', 'totalAmount');
    okGroup(group().updateTotalAmount(MAX));
  });

  test('grup asal tidak berubah', () => {
    const asal = group();
    okGroup(asal.updateTotalAmount(400_000));
    assert.equal(asal.totalAmount, 300_000);
  });
});