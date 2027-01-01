import { validateAmount } from '../utils/currency.js';
import {
  isValidTransactionType,
  isCategoryForType,
} from '../constants/categories.js';
import { validateTransactionDate } from '../utils/date.js';
import {
  TEXT_LIMITS,
  normalizeOptionalText,
  normalizeRequiredText,
} from '../utils/textNormalizer.js';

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

const MAX_ITEMS_PER_GROUP = 50;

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

export function validateGroupFields(draft, context = {}) {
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

  const dateCheck = validateTransactionDate(draft.transactionDate, context);
  if (dateCheck.ok) {
    values.transactionDate = dateCheck.value;
  } else {
    errors.push(withField(dateCheck.error, 'transactionDate'));
  }
  
  const titleCheck = normalizeRequiredText(draft.title, TEXT_LIMITS.TITLE);
  if (titleCheck.ok) {
    values.title = titleCheck.value;
  } else {
    errors.push(withField(titleCheck.error, 'title'));
  }
  
  const notesCheck = normalizeOptionalText(draft.notes, TEXT_LIMITS.NOTES);
  if (notesCheck.ok) {
    values.notes = notesCheck.value;
  } else {
    errors.push(withField(notesCheck.error, 'notes'));
  }
  
  return { errors, values };
}

export function validateItems(items, context = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      errors: [{ code: 'items_required', field: 'items' }],
      values: [],
    };
  }

  const errors = [];
  if (items.length > MAX_ITEMS_PER_GROUP) {
    errors.push({
      code: 'items_too_many',
      field: 'items',
      maxItems: MAX_ITEMS_PER_GROUP,
      actualItems: items.length,
    });
  }

  const groupType = context?.groupType;
  const hasValidType = isValidTransactionType(groupType);
  const seenIds = new Set();
  const values = [];

  items.forEach((item, index) => {
    const prefix = `items[${index}]`;
    if (!isPlainObject(item)) {
      errors.push({ code: 'item_invalid', field: prefix });
      return;
    }

    const clean = {};

    if (typeof item.id === 'string' && UUID_REGEX.test(item.id)) {
      const lowered = item.id.toLowerCase();
      if (seenIds.has(lowered)) {
        errors.push({ code: 'duplicate_item_id', field: `${prefix}.id` });
      } else {
        seenIds.add(lowered);
        clean.id = item.id;
      }
    } else {
      errors.push({ code: 'id_invalid', field: `${prefix}.id` });
    }

    const descriptionCheck = normalizeRequiredText(
      item.description,
      TEXT_LIMITS.DESCRIPTION
    );
    if (descriptionCheck.ok) {
      clean.description = descriptionCheck.value;
    } else {
      errors.push(withField(descriptionCheck.error, `${prefix}.description`));
    }
    
    const amountCheck = validateAmount(item.amount);
    if (amountCheck.ok) {
      clean.amount = amountCheck.value;
    } else {
      errors.push(withField(amountCheck.error, `${prefix}.amount`));
    }

    if (hasValidType) {
      if (isCategoryForType(groupType, item.category)) {
        clean.category = item.category;
      } else {
        errors.push({ code: 'category_invalid', field: `${prefix}.category` });
      }
    } else if (typeof item.category === 'string' && item.category.trim().length > 0) {
      clean.category = item.category;
    } else {
      errors.push({ code: 'category_invalid', field: `${prefix}.category` });
    }

    values.push(clean);
  });

  return { errors, values };
}