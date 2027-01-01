import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  VALIDATION_STATUS,
  TransactionValidator,
  findForbiddenFields,
  validate,
  validateGroupFields,
  validateItems,
} from '../../shared/services/TransactionValidator.js';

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

describe('validateGroupFields: tanggal transaksi', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('tanggal kalender nyata diterima tanpa konteks', () => {
    for (const date of ['2026-12-17', '2028-02-29', '2099-01-01']) {
      const result = validateGroupFields(baseDraft({ transactionDate: date }));
      assert.deepEqual(result.errors, []);
      assert.equal(result.values.transactionDate, date);
    }
  });

  test('skenario 87 dan Lampiran B: format longgar dan non-kalender ditolak dengan date_invalid', () => {
    for (const bad of ['2026-02-30', '2026-2-3', '17-12-2026', '', null, undefined, 20261217]) {
      const errors = validateGroupFields(baseDraft({ transactionDate: bad }), context).errors;
      assert.equal(errors.length, 1);
      assert.equal(errors[0].code, 'date_invalid');
      assert.equal(errors[0].field, 'transactionDate');
    }
  });

  test('D-4: tanggal setelah hari ini ditolak, hari ini diterima', () => {
    const future = validateGroupFields(baseDraft({ transactionDate: '2026-12-18' }), context).errors;
    assert.equal(future[0].code, 'date_in_future');
    assert.equal(future[0].field, 'transactionDate');
    assert.deepEqual(validateGroupFields(baseDraft({ transactionDate: '2026-12-17' }), context).errors, []);
  });

  test('D-5: tanggal sebelum tanggal mulai pencatatan ditolak, tanggal mulai diterima', () => {
    const early = validateGroupFields(baseDraft({ transactionDate: '2026-12-09' }), context).errors;
    assert.equal(early[0].code, 'date_before_tracking_start');
    assert.equal(early[0].field, 'transactionDate');
    assert.deepEqual(validateGroupFields(baseDraft({ transactionDate: '2026-12-10' }), context).errors, []);
  });

  test('konteks kosong atau null tidak membatasi rentang tanggal', () => {
    const draft = baseDraft({ transactionDate: '2099-01-01' });
    assert.deepEqual(validateGroupFields(draft).errors, []);
    assert.deepEqual(validateGroupFields(draft, null).errors, []);
    assert.deepEqual(validateGroupFields(draft, { today: null, trackingStartDate: null }).errors, []);
  });

  test('konteks yang tidak valid adalah kesalahan pemanggil dan melempar error', () => {
    assert.throws(
      () => validateGroupFields(baseDraft(), { today: '17-12-2026' }),
      (error) => error.code === 'date_invalid' && error.field === 'today'
    );
    assert.throws(
      () => validateGroupFields(baseDraft(), { trackingStartDate: 'x' }),
      (error) => error.code === 'date_invalid' && error.field === 'trackingStartDate'
    );
  });

  test('galat tanggal dikumpulkan bersama galat field lain secara berurutan', () => {
    const errors = validateGroupFields(baseDraft({ id: 'x', transactionDate: '2026-02-30' })).errors;
    assert.deepEqual(errors.map((entry) => entry.field), ['id', 'transactionDate']);
  });
});

describe('validateGroupFields: judul dan catatan', () => {
  test('judul dinormalisasi', () => {
    const result = validateGroupFields(baseDraft({ title: '  Makan   siang ' }));
    assert.deepEqual(result.errors, []);
    assert.equal(result.values.title, 'Makan siang');
  });

  test('judul kosong, spasi saja, null, dan bukan string ditolak dengan text_empty', () => {
    for (const bad of ['', '   ', null, undefined, 5]) {
      const errors = validateGroupFields(baseDraft({ title: bad })).errors;
      assert.equal(errors.length, 1);
      assert.equal(errors[0].code, 'text_empty');
      assert.equal(errors[0].field, 'title');
    }
  });

  test('judul berkarakter kontrol ditolak', () => {
    const errors = validateGroupFields(baseDraft({ title: 'Makan\nsiang' })).errors;
    assert.equal(errors[0].code, 'text_control_character');
    assert.equal(errors[0].field, 'title');
  });

  test('skenario 97 dan 101: batas 100 code point, emoji dihitung satu', () => {
    assert.deepEqual(validateGroupFields(baseDraft({ title: 'a'.repeat(100) })).errors, []);
    assert.deepEqual(validateGroupFields(baseDraft({ title: '😀'.repeat(100) })).errors, []);
    const errors = validateGroupFields(baseDraft({ title: 'a'.repeat(101) })).errors;
    assert.equal(errors[0].code, 'text_too_long');
    assert.equal(errors[0].field, 'title');
    assert.equal(errors[0].maxLength, 100);
    assert.equal(errors[0].actualLength, 101);
    assert.equal(validateGroupFields(baseDraft({ title: '😀'.repeat(101) })).errors[0].code, 'text_too_long');
  });

  test('skenario 102: catatan kosong, spasi saja, atau null menjadi null', () => {
    for (const empty of ['', '   ', null, undefined]) {
      const result = validateGroupFields(baseDraft({ notes: empty }));
      assert.deepEqual(result.errors, []);
      assert.equal(result.values.notes, null);
    }
  });

  test('catatan dinormalisasi dan dibatasi 500 code point', () => {
    assert.equal(validateGroupFields(baseDraft({ notes: ' catatan   penting ' })).values.notes, 'catatan penting');
    assert.deepEqual(validateGroupFields(baseDraft({ notes: 'n'.repeat(500) })).errors, []);
    const errors = validateGroupFields(baseDraft({ notes: 'n'.repeat(501) })).errors;
    assert.equal(errors[0].code, 'text_too_long');
    assert.equal(errors[0].field, 'notes');
    assert.equal(errors[0].maxLength, 500);
  });

  test('catatan berkarakter kontrol atau bukan string ditolak', () => {
    assert.equal(validateGroupFields(baseDraft({ notes: 'a\nb' })).errors[0].code, 'text_control_character');
    assert.equal(validateGroupFields(baseDraft({ notes: 5 })).errors[0].code, 'text_empty');
  });

  test('draft valid lengkap menghasilkan enam nilai tanpa galat', () => {
    const result = validateGroupFields(baseDraft({ notes: 'catatan' }));
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.values, {
      id: GROUP_ID,
      type: 'expense',
      totalAmount: 300_000,
      transactionDate: '2026-12-17',
      title: 'Pengeluaran',
      notes: 'catatan',
    });
  });

  test('seluruh galat grup dikumpulkan sekaligus sesuai urutan field', () => {
    const rusak = {
      id: 'x',
      type: 'z',
      totalAmount: 0,
      transactionDate: '2026-02-30',
      title: '',
      notes: 'n'.repeat(501),
    };
    const result = validateGroupFields(rusak);
    assert.deepEqual(
      result.errors.map((entry) => entry.field),
      ['id', 'type', 'totalAmount', 'transactionDate', 'title', 'notes']
    );
    assert.deepEqual(result.values, {});
  });

});

describe('validateItems: struktur array sesuai kontrak BL-01', () => {
  test('items bukan array ditolak dengan group_invalid', () => {
    for (const bad of [null, undefined, 'bukan-array', {}, 123]) {
      const result = validateItems(bad, { groupType: 'expense', totalAmount: 300_000 });
      assert.deepEqual(result.errors, [{ code: 'group_invalid', field: 'items' }]);
      assert.deepEqual(result.values, []);
      assert.equal(result.itemsTotal, null);
      assert.equal(result.unallocatedAmount, null);
      assert.equal(result.excessAmount, 0);
    }
  });

  test('items kosong diizinkan dan menghasilkan unallocatedAmount penuh', () => {
    const withTotal = validateItems([], { groupType: 'income', totalAmount: 5_000_000 });
    assert.deepEqual(withTotal.errors, []);
    assert.deepEqual(withTotal.values, []);
    assert.equal(withTotal.itemsTotal, 0);
    assert.equal(withTotal.unallocatedAmount, 5_000_000);
    assert.equal(withTotal.excessAmount, 0);

    const withoutTotal = validateItems([]);
    assert.deepEqual(withoutTotal.errors, []);
    assert.deepEqual(withoutTotal.values, []);
    assert.equal(withoutTotal.itemsTotal, 0);
    assert.equal(withoutTotal.unallocatedAmount, null);
    assert.equal(withoutTotal.excessAmount, 0);
  });

  test('lebih dari 50 item tetap diizinkan sesuai kontrak V-7', () => {
    const fiftyOne = Array.from({ length: 51 }, (_, index) => item(index + 1, 1));
    const result = validateItems(fiftyOne, {
      groupType: 'expense',
      totalAmount: 51,
    });
    assert.deepEqual(result.errors, []);
    assert.equal(result.values.length, 51);
    assert.equal(result.itemsTotal, 51);
    assert.equal(result.unallocatedAmount, 0);
    assert.equal(result.excessAmount, 0);
  });

  test('elemen items yang bukan objek biasa ditolak dengan item_invalid', () => {
    const result = validateItems([null, 'teks', [], 123], {
      groupType: 'expense',
      totalAmount: 300_000,
    });
    assert.equal(result.errors.length, 4);
    assert.deepEqual(
      result.errors.map((entry) => entry.code),
      ['item_invalid', 'item_invalid', 'item_invalid', 'item_invalid']
    );
    assert.deepEqual(
      result.errors.map((entry) => entry.field),
      ['items[0]', 'items[1]', 'items[2]', 'items[3]']
    );
    assert.deepEqual(result.values, []);
    assert.equal(result.itemsTotal, null);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, 0);
  });
});

describe('validateItems: id dan nominal item', () => {
  test('item valid menerima id UUID termasuk huruf besar dan nominal sampai MAX', () => {
    const single = validateItems([item(1, 300_000)], {
      groupType: 'expense',
      totalAmount: 300_000,
    });
    assert.deepEqual(single.errors, []);
    assert.equal(single.values[0].id, uuid(1));
    assert.equal(single.values[0].amount, 300_000);

    const upperMax = validateItems(
      [{ ...item(1, MAX), id: uuid(1).toUpperCase() }],
      { groupType: 'expense', totalAmount: MAX }
    );
    assert.deepEqual(upperMax.errors, []);
    assert.equal(upperMax.values[0].id, uuid(1).toUpperCase());
    assert.equal(upperMax.values[0].amount, MAX);
  });

  test('id item bukan UUID ditolak dengan id_invalid', () => {
    for (const bad of ['abc', '', 5, null, undefined]) {
      const errors = validateItems([{ ...item(1, 300_000), id: bad }], {
        groupType: 'expense',
        totalAmount: 300_000,
      }).errors;
      assert.deepEqual(errors, [{ code: 'id_invalid', field: 'items[0].id' }]);
    }
  });

  test('id item duplikat termasuk beda huruf besar/kecil ditolak dengan duplicate_item_id', () => {
    const items = [
      item(1, 100_000),
      { ...item(2, 200_000), id: uuid(1).toUpperCase() },
    ];
    const result = validateItems(items, {
      groupType: 'expense',
      totalAmount: 300_000,
    });
    assert.deepEqual(result.errors, [
      { code: 'duplicate_item_id', field: 'items[1].id' },
    ]);
    assert.equal(result.values[0].id, uuid(1));
    assert.equal('id' in result.values[1], false);
  });

  test('nominal item tidak valid ditolak dengan amount_invalid', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity, '100', null, undefined]) {
      const errors = validateItems([item(1, bad)], {
        groupType: 'expense',
        totalAmount: 100_000,
      }).errors;
      assert.equal(errors.length, 1);
      assert.equal(errors[0].code, 'amount_invalid');
      assert.equal(errors[0].field, 'items[0].amount');
    }
  });

  test('nominal item melebihi MAX ditolak dengan amount_out_of_range', () => {
    const errors = validateItems([item(1, MAX + 1)], {
      groupType: 'expense',
      totalAmount: MAX,
    }).errors;
    assert.equal(errors.length, 1);
    assert.equal(errors[0].code, 'amount_out_of_range');
    assert.equal(errors[0].field, 'items[0].amount');
  });
});

describe('validateItems: kategori item', () => {
  test('kategori valid sesuai groupType diterima dan masuk ke values', () => {
    const result = validateItems([item(1, 300_000, 'Makanan')], {
      groupType: 'expense',
      totalAmount: 300_000,
    });
    assert.deepEqual(result.errors, []);
    assert.equal(result.values[0].category, 'Makanan');
  });

  test('kategori tidak sesuai groupType atau tidak dikenal ditolak dengan category_invalid', () => {
    const wrongType = validateItems([item(1, 300_000, 'Makanan')], {
      groupType: 'income',
      totalAmount: 300_000,
    });
    assert.deepEqual(wrongType.errors, [
      { code: 'category_invalid', field: 'items[0].category' },
    ]);
    assert.equal('category' in wrongType.values[0], false);

    const unknown = validateItems([item(1, 300_000, 'KategoriAsal')], {
      groupType: 'expense',
      totalAmount: 300_000,
    });
    assert.deepEqual(unknown.errors, [
      { code: 'category_invalid', field: 'items[0].category' },
    ]);
    assert.equal('category' in unknown.values[0], false);
  });

  test('bila groupType tidak tersedia atau tidak valid, kategori string tidak kosong tetap diterima', () => {
    for (const ctx of [{}, { groupType: 'transfer' }, { groupType: null }]) {
      const result = validateItems([item(1, 300_000, 'KategoriBebas')], ctx);
      assert.deepEqual(result.errors, []);
      assert.equal(result.values[0].category, 'KategoriBebas');
    }
  });

  test('bila groupType tidak tersedia atau tidak valid, kategori kosong atau bukan string ditolak dengan category_invalid', () => {
    for (const bad of ['', '   ', null, undefined, 5]) {
      const result = validateItems([{ ...item(1, 300_000), category: bad }], { groupType: 'transfer' });
      assert.deepEqual(result.errors, [
        { code: 'category_invalid', field: 'items[0].category' },
      ]);
      assert.equal('category' in result.values[0], false);
    }
  });
});

describe('validateItems: deskripsi item', () => {
  test('deskripsi valid dinormalisasi (spasi dan NFC) lalu masuk ke values', () => {
    const result = validateItems(
      [{ ...item(1, 300_000), description: '  Makan   siang ' }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.values[0].description, 'Makan siang');

    const nfc = validateItems(
      [{ ...item(1, 300_000), description: 'cafe\u0301' }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.deepEqual(nfc.errors, []);
    assert.equal(nfc.values[0].description, 'caf\u00e9');
  });

  test('deskripsi kosong, spasi saja, null, undefined, dan bukan string ditolak dengan text_empty', () => {
    for (const bad of ['', '   ', null, undefined, 5]) {
      const result = validateItems(
        [{ ...item(1, 300_000), description: bad }],
        { groupType: 'expense', totalAmount: 300_000 }
      );
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0].code, 'text_empty');
      assert.equal(result.errors[0].field, 'items[0].description');
      assert.equal('description' in result.values[0], false);
    }
  });

  test('deskripsi berkarakter kontrol ditolak dengan text_control_character', () => {
    for (const bad of ['Makan\nsiang', 'Makan\tsiang']) {
      const result = validateItems(
        [{ ...item(1, 300_000), description: bad }],
        { groupType: 'expense', totalAmount: 300_000 }
      );
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0].code, 'text_control_character');
      assert.equal(result.errors[0].field, 'items[0].description');
      assert.equal('description' in result.values[0], false);
    }
  });

  test('batas 100 code point diterima (emoji dihitung satu) dan 101 ditolak dengan text_too_long', () => {
    const exactAscii = validateItems(
      [{ ...item(1, 300_000), description: 'a'.repeat(100) }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.deepEqual(exactAscii.errors, []);
    assert.equal(exactAscii.values[0].description.length, 100);

    const exactEmoji = validateItems(
      [{ ...item(1, 300_000), description: '😀'.repeat(100) }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.deepEqual(exactEmoji.errors, []);

    const overAscii = validateItems(
      [{ ...item(1, 300_000), description: 'a'.repeat(101) }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.equal(overAscii.errors.length, 1);
    assert.equal(overAscii.errors[0].code, 'text_too_long');
    assert.equal(overAscii.errors[0].field, 'items[0].description');
    assert.equal(overAscii.errors[0].maxLength, 100);
    assert.equal(overAscii.errors[0].actualLength, 101);
    assert.equal('description' in overAscii.values[0], false);

    const overEmoji = validateItems(
      [{ ...item(1, 300_000), description: '😀'.repeat(101) }],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.equal(overEmoji.errors.length, 1);
    assert.equal(overEmoji.errors[0].code, 'text_too_long');
    assert.equal(overEmoji.errors[0].field, 'items[0].description');
    assert.equal(overEmoji.errors[0].maxLength, 100);
    assert.equal(overEmoji.errors[0].actualLength, 101);
    assert.equal('description' in overEmoji.values[0], false);
  });
});

describe('validateItems: konsistensi nominal dan overflow', () => {
  test('BL-01 §10.1: jumlah item tepat sama dengan totalAmount menghasilkan unallocated 0', () => {
    const items = [
      item(1, 150_000, 'Transportasi'),
      item(2, 100_000, 'Makanan'),
      item(3, 50_000, 'Hiburan'),
    ];
    const result = validateItems(items, { groupType: 'expense', totalAmount: 300_000 });
    assert.deepEqual(result.errors, []);
    assert.equal(result.itemsTotal, 300_000);
    assert.equal(result.unallocatedAmount, 0);
    assert.equal(result.excessAmount, 0);
  });

  test('BL-01 §10.2 & Lampiran B: jumlah item kurang dari totalAmount menyisakan unallocatedAmount', () => {
    const remainder = validateItems(
      [item(1, 150_000, 'Transportasi'), item(2, 100_000, 'Makanan')],
      { groupType: 'expense', totalAmount: 300_000 }
    );
    assert.deepEqual(remainder.errors, []);
    assert.equal(remainder.itemsTotal, 250_000);
    assert.equal(remainder.unallocatedAmount, 50_000);
    assert.equal(remainder.excessAmount, 0);

    const lessByOne = validateItems([item(1, 99)], {
      groupType: 'expense',
      totalAmount: 100,
    });
    assert.deepEqual(lessByOne.errors, []);
    assert.equal(lessByOne.itemsTotal, 99);
    assert.equal(lessByOne.unallocatedAmount, 1);
    assert.equal(lessByOne.excessAmount, 0);
  });

  test('BL-01 §10.3 & Lampiran B: jumlah item melebihi totalAmount ditolak items_exceed_total', () => {
    const items = [
      item(1, 150_000, 'Transportasi'),
      item(2, 100_000, 'Makanan'),
      item(3, 100_000, 'Hiburan'),
    ];
    const result = validateItems(items, { groupType: 'expense', totalAmount: 300_000 });
    assert.deepEqual(result.errors, [
      { code: 'items_exceed_total', field: 'items', excessAmount: 50_000 },
    ]);
    assert.equal(result.itemsTotal, 350_000);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, 50_000);

    const overByOne = validateItems([item(1, 101)], {
      groupType: 'expense',
      totalAmount: 100,
    });
    assert.deepEqual(overByOne.errors, [
      { code: 'items_exceed_total', field: 'items', excessAmount: 1 },
    ]);
    assert.equal(overByOne.itemsTotal, 101);
    assert.equal(overByOne.unallocatedAmount, null);
    assert.equal(overByOne.excessAmount, 1);
  });

  test('Lampiran B: dua item MAX pada grup MAX ditolak items_exceed_total tanpa overflow excessAmount', () => {
    const result = validateItems([item(1, MAX), item(2, MAX)], {
      groupType: 'expense',
      totalAmount: MAX,
    });
    assert.deepEqual(result.errors, [
      { code: 'items_exceed_total', field: 'items', excessAmount: MAX },
    ]);
    assert.equal(result.itemsTotal, null);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, MAX);
  });

  test('tiga item MAX pada grup MAX berhenti dengan amount_out_of_range saat excessAmount overflow', () => {
    const result = validateItems([item(1, MAX), item(2, MAX), item(3, MAX)], {
      groupType: 'expense',
      totalAmount: MAX,
    });
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0].code, 'amount_out_of_range');
    assert.equal(result.errors[0].field, 'items');
    assert.equal(result.itemsTotal, null);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, null);
  });

  test('tanpa totalAmount valid atau bila ada nominal item rusak, unallocatedAmount bernilai null tanpa items_exceed_total', () => {
    const missingTotal = validateItems([item(1, 100_000)], { groupType: 'expense' });
    assert.deepEqual(missingTotal.errors, []);
    assert.equal(missingTotal.itemsTotal, 100_000);
    assert.equal(missingTotal.unallocatedAmount, null);
    assert.equal(missingTotal.excessAmount, 0);

    const invalidTotal = validateItems([item(1, 100_000)], {
      groupType: 'expense',
      totalAmount: 0,
    });
    assert.deepEqual(invalidTotal.errors, []);
    assert.equal(invalidTotal.itemsTotal, 100_000);
    assert.equal(invalidTotal.unallocatedAmount, null);
    assert.equal(invalidTotal.excessAmount, 0);

    const brokenItem = validateItems([item(1, 150_000), item(2, 'x')], {
      groupType: 'expense',
      totalAmount: 100_000,
    });
    assert.equal(brokenItem.errors.length, 1);
    assert.equal(brokenItem.errors[0].code, 'amount_invalid');
    assert.equal(brokenItem.errors[0].field, 'items[1].amount');
    assert.equal(brokenItem.itemsTotal, null);
    assert.equal(brokenItem.unallocatedAmount, null);
    assert.equal(brokenItem.excessAmount, 0);
  });
});

describe('validate: kerangka dan agregasi galat', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('draft bukan objek biasa menghasilkan INVALID group_invalid tanpa normalizedDraft', () => {
    for (const bad of [null, undefined, 5, 'x', []]) {
      assert.deepEqual(validate(bad, context), {
        status: VALIDATION_STATUS.INVALID,
        totalAmount: null,
        itemsTotal: null,
        unallocatedAmount: null,
        excessAmount: 0,
        errors: [{ code: 'group_invalid', field: 'draft' }],
        normalizedDraft: null,
      });
    }
  });

  test('items bukan array menghasilkan INVALID group_invalid pada field items', () => {
    const result = validate(baseDraft({ items: 'bukan-array' }), context);
    assert.equal(result.status, VALIDATION_STATUS.INVALID);
    assert.equal(result.totalAmount, 300_000);
    assert.equal(result.itemsTotal, null);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, 0);
    assert.deepEqual(result.errors, [{ code: 'group_invalid', field: 'items' }]);
    assert.equal(result.normalizedDraft, null);
  });

  test('field terlarang di grup atau item membuat draft INVALID meski field lain valid', () => {
    const result = validate(
      baseDraft({
        userId: 'u',
        items: [{ ...item(1, 300_000), displayNo: 5 }],
      }),
      context
    );
    assert.equal(result.status, VALIDATION_STATUS.INVALID);
    assert.equal(result.totalAmount, 300_000);
    assert.equal(result.itemsTotal, 300_000);
    assert.equal(result.unallocatedAmount, 0);
    assert.equal(result.excessAmount, 0);
    assert.deepEqual(result.errors, [
      { code: 'forbidden_field', field: 'userId' },
      { code: 'forbidden_field', field: 'items[0].displayNo' },
    ]);
    assert.equal(result.normalizedDraft, null);
  });

  test('BL-01 §10.3: rincian melebihi totalAmount menghasilkan INVALID dengan excessAmount dan normalizedDraft null', () => {
    const draft = baseDraft({
      items: [
        item(1, 150_000, 'Transportasi'),
        item(2, 100_000, 'Makanan'),
        item(3, 100_000, 'Hiburan'),
      ],
    });
    const result = validate(draft, context);
    assert.equal(result.status, VALIDATION_STATUS.INVALID);
    assert.equal(result.totalAmount, 300_000);
    assert.equal(result.itemsTotal, 350_000);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, 50_000);
    assert.deepEqual(result.errors, [
      { code: 'items_exceed_total', field: 'items', excessAmount: 50_000 },
    ]);
    assert.equal(result.normalizedDraft, null);
  });

  test('galat forbidden, grup, dan item dikumpulkan berurutan tanpa false-positive', () => {
    const result = validate(
      baseDraft({
        requestId: 'r',
        type: 'transfer',
        totalAmount: 0,
        items: [{ ...item(1, 100_000), category: 'KategoriBebas' }],
      }),
      context
    );
    assert.equal(result.status, VALIDATION_STATUS.INVALID);
    assert.equal(result.totalAmount, null);
    assert.equal(result.itemsTotal, 100_000);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, 0);
    assert.deepEqual(
      result.errors.map((entry) => entry.field),
      ['requestId', 'type', 'totalAmount']
    );
    assert.equal(result.normalizedDraft, null);

    const wrongCategory = validate(
      baseDraft({ type: 'expense', items: [item(1, 300_000, 'Gaji')] }),
      context
    );
    assert.equal(wrongCategory.status, VALIDATION_STATUS.INVALID);
    assert.deepEqual(wrongCategory.errors, [
      { code: 'category_invalid', field: 'items[0].category' },
    ]);
    assert.equal(wrongCategory.normalizedDraft, null);
  });

  test('Lampiran B: dua item MAX pada grup MAX menghasilkan INVALID items_exceed_total dengan excessAmount MAX', () => {
    const result = validate(
      baseDraft({ totalAmount: MAX, items: [item(1, MAX), item(2, MAX)] }),
      context
    );
    assert.equal(result.status, VALIDATION_STATUS.INVALID);
    assert.equal(result.totalAmount, MAX);
    assert.equal(result.itemsTotal, null);
    assert.equal(result.unallocatedAmount, null);
    assert.equal(result.excessAmount, MAX);
    assert.deepEqual(result.errors, [
      { code: 'items_exceed_total', field: 'items', excessAmount: MAX },
    ]);
    assert.equal(result.normalizedDraft, null);
  });

  test('konteks tanggal tidak valid tetap melempar error dari validate', () => {
    assert.throws(
      () => validate(baseDraft(), { today: '17-12-2026' }),
      (error) => error.code === 'date_invalid' && error.field === 'today'
    );
    assert.throws(
      () => validate(baseDraft(), { trackingStartDate: 'x' }),
      (error) => error.code === 'date_invalid' && error.field === 'trackingStartDate'
    );
  });
});

describe('validate: status VALID dan VALID_WITH_REMAINDER', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('BL-01 §10.1: rincian pas menghasilkan status VALID tanpa galat', () => {
    const items = [
      item(1, 150_000, 'Transportasi'),
      item(2, 100_000, 'Makanan'),
      item(3, 50_000, 'Hiburan'),
    ];
    const result = validate(baseDraft({ items }), context);
    assert.equal(result.status, VALIDATION_STATUS.VALID);
    assert.equal(result.totalAmount, 300_000);
    assert.equal(result.itemsTotal, 300_000);
    assert.equal(result.unallocatedAmount, 0);
    assert.equal(result.excessAmount, 0);
    assert.deepEqual(result.errors, []);
  });

  test('BL-01 §10.2 & §10.4: rincian kurang dan items kosong menghasilkan VALID_WITH_REMAINDER', () => {
    const remainder = validate(
      baseDraft({
        items: [item(1, 150_000, 'Transportasi'), item(2, 100_000, 'Makanan')],
      }),
      context
    );
    assert.equal(remainder.status, VALIDATION_STATUS.VALID_WITH_REMAINDER);
    assert.equal(remainder.totalAmount, 300_000);
    assert.equal(remainder.itemsTotal, 250_000);
    assert.equal(remainder.unallocatedAmount, 50_000);
    assert.equal(remainder.excessAmount, 0);
    assert.deepEqual(remainder.errors, []);

    const headerOnly = validate(
      baseDraft({
        type: 'income',
        totalAmount: 5_000_000,
        title: 'Pemasukan',
        items: [],
      }),
      context
    );
    assert.equal(headerOnly.status, VALIDATION_STATUS.VALID_WITH_REMAINDER);
    assert.equal(headerOnly.totalAmount, 5_000_000);
    assert.equal(headerOnly.itemsTotal, 0);
    assert.equal(headerOnly.unallocatedAmount, 5_000_000);
    assert.equal(headerOnly.excessAmount, 0);
    assert.deepEqual(headerOnly.errors, []);
  });
});

describe('validate: normalizedDraft', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('BL-01 §10.1, §10.2, §10.4: draft valid mengembalikan normalizedDraft bersih', () => {
    const items = [
      item(1, 150_000, 'Transportasi'),
      item(2, 100_000, 'Makanan'),
      item(3, 50_000, 'Hiburan'),
    ];
    const full = validate(baseDraft({ items }), context);
    assert.deepEqual(full.normalizedDraft, {
      id: GROUP_ID,
      type: 'expense',
      totalAmount: 300_000,
      transactionDate: '2026-12-17',
      title: 'Pengeluaran',
      notes: null,
      items,
    });

    const remainder = validate(
      baseDraft({
        items: [item(1, 150_000, 'Transportasi'), item(2, 100_000, 'Makanan')],
      }),
      context
    );
    assert.equal(remainder.normalizedDraft.items.length, 2);

    const headerOnly = validate(
      baseDraft({
        type: 'income',
        totalAmount: 5_000_000,
        title: 'Pemasukan',
        items: [],
      }),
      context
    );
    assert.deepEqual(headerOnly.normalizedDraft.items, []);
  });

  test('skenario 49: normalizedDraft menormalisasi teks dan terpisah dari objek draft asli', () => {
    const draft = baseDraft({
      title: '  Makan   siang ',
      notes: '   ',
      extraFlag: true,
      items: [
        {
          ...item(1, 300_000),
          description: '  cafe\u0301   bensin ',
          previewNo: 1,
        },
      ],
    });
    const result = validate(draft, context);
    assert.equal(result.normalizedDraft.title, 'Makan siang');
    assert.equal(result.normalizedDraft.notes, null);
    assert.equal(result.normalizedDraft.items[0].description, 'caf\u00e9 bensin');
    assert.equal('extraFlag' in result.normalizedDraft, false);
    assert.equal('previewNo' in result.normalizedDraft.items[0], false);

    result.normalizedDraft.title = 'Diubah';
    result.normalizedDraft.items[0].description = 'Berubah';
    result.normalizedDraft.items.push(item(2, 100));
    assert.equal(draft.title, '  Makan   siang ');
    assert.equal(draft.notes, '   ');
    assert.equal(draft.items.length, 1);
    assert.equal(draft.items[0].description, '  cafe\u0301   bensin ');
  });
});

describe('TransactionValidator: ekspor objek kontrak', () => {
  const context = { today: '2026-12-17', trackingStartDate: '2026-12-10' };

  test('TransactionValidator.validate identik dengan fungsi validate dan VALIDATION_STATUS sesuai kontrak', () => {
    assert.deepEqual(VALIDATION_STATUS, {
      VALID: 'VALID',
      VALID_WITH_REMAINDER: 'VALID_WITH_REMAINDER',
      INVALID: 'INVALID',
    });
    assert.equal(Object.isFrozen(VALIDATION_STATUS), true);
    assert.equal(Object.isFrozen(TransactionValidator), true);

    const draft = baseDraft({ items: [item(1, 300_000)] });
    assert.deepEqual(
      TransactionValidator.validate(draft, context),
      validate(draft, context)
    );
  });
});