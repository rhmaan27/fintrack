import { safeAddAmounts, validateAmount } from '../utils/currency.js';
import { validateIsoDate } from '../utils/date.js';
import {
  TEXT_LIMITS,
  normalizeOptionalText,
  normalizeRequiredText,
} from '../utils/textNormalizer.js';
import { isCategoryForType, isValidTransactionType } from '../constants/categories.js';
import { TransactionItem } from './TransactionItem.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function formatGroupDisplayId(displayNo) {
  if (typeof displayNo !== 'number' || !Number.isSafeInteger(displayNo) || displayNo < 1) {
    throw new RangeError('displayNo harus berupa safe integer > 0.');
  }
  return `TRX-${String(displayNo).padStart(3, '0')}`;
}

function fail(code, field, reason, extra = {}) {
  return { ok: false, error: { code, field, reason, ...extra } };
}

function withField(error, field) {
  return { ok: false, error: { ...error, field } };
}

function itemField(index, field) {
  return field === 'item' ? `items[${index}]` : `items[${index}].${field}`;
}

function failItem(error, index) {
  return withField(error, itemField(index, error.field));
}

function checkTimestamp(value, field) {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return fail('timestamp_invalid', field, `${field} harus berupa string timestamp tidak kosong.`);
  }
  return { ok: true, value };
}

function calculateRemainder(totalAmount, items) {
  let remaining = totalAmount;
  let excessAmount = 0;

  for (const item of items) {
    if (item.amount <= remaining) {
      remaining -= item.amount;
    } else {
      const sum = safeAddAmounts(excessAmount, item.amount - remaining);
      if (!sum.ok) {
        return fail('amount_out_of_range', 'items', 'Selisih rincian melebihi batas aman.');
      }
      excessAmount = sum.value;
      remaining = 0;
    }
  }

  return { ok: true, remaining, excessAmount };
}

export function validateTransactionGroupInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return fail('group_invalid', 'group', 'Data grup transaksi harus berupa objek.');
  }

  if (typeof input.id !== 'string' || !UUID_REGEX.test(input.id)) {
    return fail('id_invalid', 'id', 'ID grup transaksi harus berupa UUID yang valid.');
  }

  if (!isValidTransactionType(input.type)) {
    return fail('type_invalid', 'type', 'Jenis transaksi harus income atau expense.');
  }

  const amountCheck = validateAmount(input.totalAmount);
  if (!amountCheck.ok) {
    return withField(amountCheck.error, 'totalAmount');
  }

  const dateCheck = validateIsoDate(input.transactionDate);
  if (!dateCheck.ok) {
    return withField(dateCheck.error, 'transactionDate');
  }

  const titleCheck = normalizeRequiredText(input.title, TEXT_LIMITS.TITLE);
  if (!titleCheck.ok) {
    return withField(titleCheck.error, 'title');
  }

  const notesCheck = normalizeOptionalText(input.notes, TEXT_LIMITS.NOTES);
  if (!notesCheck.ok) {
    return withField(notesCheck.error, 'notes');
  }

  let displayNo = null;
  if (input.displayNo !== undefined && input.displayNo !== null) {
    if (
      typeof input.displayNo !== 'number' ||
      !Number.isSafeInteger(input.displayNo) ||
      input.displayNo < 1
    ) {
      return fail('display_no_invalid', 'displayNo', 'displayNo harus berupa safe integer positif.');
    }
    displayNo = input.displayNo;
  }

  const createdAtCheck = checkTimestamp(input.createdAt, 'createdAt');
  if (!createdAtCheck.ok) {
    return createdAtCheck;
  }

  const updatedAtCheck = checkTimestamp(input.updatedAt, 'updatedAt');
  if (!updatedAtCheck.ok) {
    return updatedAtCheck;
  }

  if (!Array.isArray(input.items)) {
    return fail('group_invalid', 'items', 'items harus berupa array.');
  }

  const items = [];
  const usedIds = new Set();

  for (let index = 0; index < input.items.length; index += 1) {
    const itemCheck = TransactionItem.fromJSON(input.items[index]);
    if (!itemCheck.ok) {
      return failItem(itemCheck.error, index);
    }

    const item = itemCheck.value;

    if (!isCategoryForType(input.type, item.category)) {
      return fail(
        'category_invalid',
        itemField(index, 'category'),
        'Kategori tidak sesuai dengan jenis transaksi.'
      );
    }

    const idKey = item.id.toLowerCase();
    if (usedIds.has(idKey)) {
      return fail(
        'duplicate_item_id',
        itemField(index, 'id'),
        'ID item sudah dipakai item lain dalam grup.'
      );
    }

    usedIds.add(idKey);
    items.push(item);
  }

  const remainder = calculateRemainder(amountCheck.value, items);
  if (!remainder.ok) {
    return remainder;
  }

  if (remainder.excessAmount > 0) {
    return fail('items_exceed_total', 'items', 'Total rincian melebihi nominal utama.', {
      excessAmount: remainder.excessAmount,
    });
  }

  return {
    ok: true,
    value: {
      id: input.id,
      displayNo,
      type: input.type,
      totalAmount: amountCheck.value,
      transactionDate: dateCheck.value,
      title: titleCheck.value,
      notes: notesCheck.value,
      createdAt: createdAtCheck.value,
      updatedAt: updatedAtCheck.value,
      items,
      unallocatedAmount: remainder.remaining,
    },
  };
}

function createGroupError(error) {
  const err = new Error(`Invalid TransactionGroup (${error.field}: ${error.code})`);
  return Object.assign(err, error);
}

export class TransactionGroup {
  #id;
  #displayNo;
  #type;
  #totalAmount;
  #transactionDate;
  #title;
  #notes;
  #createdAt;
  #updatedAt;
  #items;
  #unallocatedAmount;

  constructor(params) {
    const check = validateTransactionGroupInput(params);
    if (!check.ok) {
      throw createGroupError(check.error);
    }

    const value = check.value;

    this.#id = value.id;
    this.#displayNo = value.displayNo;
    this.#type = value.type;
    this.#totalAmount = value.totalAmount;
    this.#transactionDate = value.transactionDate;
    this.#title = value.title;
    this.#notes = value.notes;
    this.#createdAt = value.createdAt;
    this.#updatedAt = value.updatedAt;
    this.#items = Object.freeze([...value.items]);
    this.#unallocatedAmount = value.unallocatedAmount;

    Object.freeze(this);
  }

  get id() {
    return this.#id;
  }

  get displayNo() {
    return this.#displayNo;
  }

  get displayId() {
    return this.#displayNo === null ? null : formatGroupDisplayId(this.#displayNo);
  }

  get type() {
    return this.#type;
  }

  get totalAmount() {
    return this.#totalAmount;
  }

  get transactionDate() {
    return this.#transactionDate;
  }

  get title() {
    return this.#title;
  }

  get notes() {
    return this.#notes;
  }

  get createdAt() {
    return this.#createdAt;
  }

  get updatedAt() {
    return this.#updatedAt;
  }

  get items() {
    return [...this.#items];
  }

  get unallocatedAmount() {
    return this.#unallocatedAmount;
  }

  get itemsTotal() {
    return this.#totalAmount - this.#unallocatedAmount;
  }

    addItem(rawItem) {
    const index = this.#items.length;
    const draftItem =
      rawItem && typeof rawItem === 'object'
        ? {
            id: rawItem.id,
            description: rawItem.description,
            amount: rawItem.amount,
            category: rawItem.category,
          }
        : rawItem;

    const itemCheck = TransactionItem.fromJSON(draftItem);
    if (!itemCheck.ok) {
      return failItem(itemCheck.error, index);
    }

    const item = itemCheck.value;

    if (!isCategoryForType(this.#type, item.category)) {
      return fail(
        'category_invalid',
        itemField(index, 'category'),
        'Kategori tidak sesuai dengan jenis transaksi.'
      );
    }

    const alreadyUsed = this.#items.some(
      (existing) => existing.id.toLowerCase() === item.id.toLowerCase()
    );
    if (alreadyUsed) {
      return fail(
        'duplicate_item_id',
        itemField(index, 'id'),
        'ID item sudah dipakai item lain dalam grup.'
      );
    }

    if (item.amount > this.#unallocatedAmount) {
      return fail(
        'items_exceed_total',
        itemField(index, 'amount'),
        'Nominal item melebihi sisa nominal utama.',
        { excessAmount: item.amount - this.#unallocatedAmount }
      );
    }

    return this.#rebuild([...this.#items, item]);
  }

  #rebuild(items) {
    return TransactionGroup.fromJSON({ ...this.toJSON(), items });
  }

  updateItem(itemId, patch) {
    const index = this.#items.findIndex((item) => item.id === itemId);
    if (index === -1) {
      return fail('not_found', 'itemId', 'Item tidak ditemukan.');
    }

    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return fail('item_invalid', 'patch', 'Patch pembaruan item harus berupa objek.');
    }

    const current = this.#items[index];
    const itemCheck = TransactionItem.fromJSON({
      id: current.id,
      displayNo: current.displayNo,
      description: patch.description !== undefined ? patch.description : current.description,
      amount: patch.amount !== undefined ? patch.amount : current.amount,
      category: patch.category !== undefined ? patch.category : current.category,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    });
    if (!itemCheck.ok) {
      return failItem(itemCheck.error, index);
    }

    const updated = itemCheck.value;

    if (!isCategoryForType(this.#type, updated.category)) {
      return fail(
        'category_invalid',
        itemField(index, 'category'),
        'Kategori tidak sesuai dengan jenis transaksi.'
      );
    }

    const available = this.#unallocatedAmount + current.amount;
    if (updated.amount > available) {
      return fail(
        'items_exceed_total',
        itemField(index, 'amount'),
        'Nominal item melebihi sisa nominal utama.',
        { excessAmount: updated.amount - available }
      );
    }

    const items = [...this.#items];
    items[index] = updated;
    return this.#rebuild(items);
  }

  removeItem(itemId) {
    const index = this.#items.findIndex((item) => item.id === itemId);
    if (index === -1) {
      return fail('not_found', 'itemId', 'Item tidak ditemukan.');
    }

    return this.#rebuild(this.#items.filter((item, position) => position !== index));
  }

  updateTotalAmount(newTotal) {
    const amountCheck = validateAmount(newTotal);
    if (!amountCheck.ok) {
      return withField(amountCheck.error, 'totalAmount');
    }

    if (amountCheck.value < this.itemsTotal) {
      return fail(
        'items_exceed_total',
        'totalAmount',
        'Nominal utama lebih kecil dari total rincian.',
        { excessAmount: this.itemsTotal - amountCheck.value }
      );
    }

    return TransactionGroup.fromJSON({ ...this.toJSON(), totalAmount: amountCheck.value });
  }

  toDraft() {
    return {
      id: this.#id,
      type: this.#type,
      totalAmount: this.#totalAmount,
      transactionDate: this.#transactionDate,
      title: this.#title,
      notes: this.#notes,
      items: this.#items.map((item) => item.toDraft()),
    };
  }

  toJSON() {
    return {
      id: this.#id,
      displayNo: this.#displayNo,
      type: this.#type,
      totalAmount: this.#totalAmount,
      transactionDate: this.#transactionDate,
      title: this.#title,
      notes: this.#notes,
      createdAt: this.#createdAt,
      updatedAt: this.#updatedAt,
      items: this.#items.map((item) => item.toJSON()),
    };
  }

  static fromJSON(raw) {
    const check = validateTransactionGroupInput(raw);
    if (!check.ok) {
      return check;
    }

    return { ok: true, value: new TransactionGroup(check.value) };
  }
}
