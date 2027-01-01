import { validateAmount } from '../utils/currency.js';
import { isValidTransactionType } from '../constants/categories.js';

const FORBIDDEN_FIELDS = Object.freeze([
  'userId',
  'user_id',
  'displayNo',
  'displayId',
  'requestId',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'unallocatedAmount',
]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function collectForbidden(target, prefix) {
  const errors = [];

  for (const name of FORBIDDEN_FIELDS) {
    if (target[name] !== undefined) {
      errors.push({ code: 'forbidden_field', field: `${prefix}${name}` });
    }
  }

  return errors;
}

export function findForbiddenFields(draft) {
  if (!isPlainObject(draft)) {
    return [];
  }

  const errors = collectForbidden(draft, '');

  if (Array.isArray(draft.items)) {
    draft.items.forEach((item, index) => {
      if (isPlainObject(item)) {
        errors.push(...collectForbidden(item, `items[${index}].`));
      }
    });
  }

  return errors;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function withField(error, field) {
  return { ...error, field };
}

export function validateGroupFields(draft) {
  if (!isPlainObject(draft)) {
    return {
      errors: [{ code: 'group_invalid', field: 'draft' }],
      values: {},
    };
  }

  const errors = [];
  const values = {};

  if (typeof draft.id === 'string' && UUID_REGEX.test(draft.id)) {
    values.id = draft.id;
  } else {
    errors.push({ code: 'id_invalid', field: 'id' });
  }

  if (isValidTransactionType(draft.type)) {
    values.type = draft.type;
  } else {
    errors.push({ code: 'type_invalid', field: 'type' });
  }

  const amountCheck = validateAmount(draft.totalAmount);
  if (amountCheck.ok) {
    values.totalAmount = amountCheck.value;
  } else {
    errors.push(withField(amountCheck.error, 'totalAmount'));
  }

  return { errors, values };
}