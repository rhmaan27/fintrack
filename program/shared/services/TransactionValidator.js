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

  return collectForbidden(draft, '');
}