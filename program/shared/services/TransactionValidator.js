import {
  validateAmount,
  safeAddAmounts,
  safeSubtractAmounts,
} from '../utils/currency.js';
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
  if (!Array.isArray(items)) {
    return {
      errors: [{ code: 'group_invalid', field: 'items' }],
      values: [],
      itemsTotal: null,
      unallocatedAmount: null,
      excessAmount: 0,
    };
  }

  const errors = [];
  const groupType = context?.groupType;
  const hasValidType = isValidTransactionType(groupType);
  const totalCheck = validateAmount(context?.totalAmount);
  const hasValidTotal = totalCheck.ok;
  const seenIds = new Set();
  const values = [];

  let itemsTotal = 0;
  let remaining = hasValidTotal ? totalCheck.value : 0;
  let excess = 0;
  let excessOverflowError = null;
  let hasInvalidAmount = false;

  items.forEach((item, index) => {
    const prefix = `items[${index}]`;
    if (!isPlainObject(item)) {
      errors.push({ code: 'item_invalid', field: prefix });
      hasInvalidAmount = true;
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

      if (itemsTotal !== null) {
        const sumCheck = safeAddAmounts(itemsTotal, amountCheck.value, { min: 0 });
        itemsTotal = sumCheck.ok ? sumCheck.value : null;
      }

      if (hasValidTotal) {
        if (amountCheck.value <= remaining) {
          remaining = safeSubtractAmounts(remaining, amountCheck.value).value;
        } else {
          const overage = safeSubtractAmounts(amountCheck.value, remaining).value;
          remaining = 0;
          if (!excessOverflowError) {
            const nextExcess = safeAddAmounts(excess, overage, { min: 0 });
            if (nextExcess.ok) {
              excess = nextExcess.value;
            } else {
              excessOverflowError = nextExcess.error;
              excess = null;
            }
          }
        }
      }
    } else {
      errors.push(withField(amountCheck.error, `${prefix}.amount`));
      hasInvalidAmount = true;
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

  if (hasInvalidAmount) {
    return {
      errors,
      values,
      itemsTotal: null,
      unallocatedAmount: null,
      excessAmount: 0,
    };
  }

  if (!hasValidTotal) {
    return {
      errors,
      values,
      itemsTotal,
      unallocatedAmount: null,
      excessAmount: 0,
    };
  }

  if (excessOverflowError) {
    errors.push(withField(excessOverflowError, 'items'));
    return {
      errors,
      values,
      itemsTotal: null,
      unallocatedAmount: null,
      excessAmount: null,
    };
  }

  if (excess > 0) {
    errors.push({
      code: 'items_exceed_total',
      field: 'items',
      excessAmount: excess,
    });
    return {
      errors,
      values,
      itemsTotal,
      unallocatedAmount: null,
      excessAmount: excess,
    };
  }

  return {
    errors,
    values,
    itemsTotal,
    unallocatedAmount: remaining,
    excessAmount: 0,
  };
}

export const VALIDATION_STATUS = Object.freeze({
  VALID: 'VALID',
  VALID_WITH_REMAINDER: 'VALID_WITH_REMAINDER',
  INVALID: 'INVALID',
});

export function validate(draft, context = {}) {
  if (!isPlainObject(draft)) {
    return {
      status: VALIDATION_STATUS.INVALID,
      totalAmount: null,
      itemsTotal: null,
      unallocatedAmount: null,
      excessAmount: 0,
      errors: [{ code: 'group_invalid', field: 'draft' }],
      normalizedDraft: null,
    };
  }

  const forbiddenErrors = findForbiddenFields(draft);
  const groupResult = validateGroupFields(draft, context);
  const itemResult = validateItems(draft.items, {
    groupType: groupResult.values.type,
    totalAmount: groupResult.values.totalAmount,
  });

  const errors = [
    ...forbiddenErrors,
    ...groupResult.errors,
    ...itemResult.errors,
  ];

  const totalAmount =
    'totalAmount' in groupResult.values ? groupResult.values.totalAmount : null;

  if (errors.length > 0) {
    return {
      status: VALIDATION_STATUS.INVALID,
      totalAmount,
      itemsTotal: itemResult.itemsTotal,
      unallocatedAmount: itemResult.unallocatedAmount,
      excessAmount: itemResult.excessAmount,
      errors,
      normalizedDraft: null,
    };
  }

  const status =
    itemResult.unallocatedAmount > 0
      ? VALIDATION_STATUS.VALID_WITH_REMAINDER
      : VALIDATION_STATUS.VALID;

  const normalizedDraft = {
    ...groupResult.values,
    items: itemResult.values,
  };

  return {
    status,
    totalAmount,
    itemsTotal: itemResult.itemsTotal,
    unallocatedAmount: itemResult.unallocatedAmount,
    excessAmount: itemResult.excessAmount,
    errors: [],
    normalizedDraft,
  };
}

export const TransactionValidator = Object.freeze({
  validate,
});