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