import { validateAmount } from '../utils/currency.js';
import { validateIsoDate } from '../utils/date.js';
import { TEXT_LIMITS, normalizeOptionalText } from '../utils/textNormalizer.js';

function fail(code, field, reason) {
  return { ok: false, error: { code, field, reason } };
}

function withField(error, field) {
  return { ok: false, error: { ...error, field } };
}

export function validateUserProfileInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return fail('profile_invalid', 'profile', 'Data profil harus berupa objek.');
  }

  const balanceCheck = validateAmount(input.openingBalance, { min: 0 });
  if (!balanceCheck.ok) {
    return withField(balanceCheck.error, 'openingBalance');
  }

  const dateCheck = validateIsoDate(input.trackingStartDate);
  if (!dateCheck.ok) {
    return withField(dateCheck.error, 'trackingStartDate');
  }

  const displayNameCheck = normalizeOptionalText(input.displayName, TEXT_LIMITS.DISPLAY_NAME);
  if (!displayNameCheck.ok) {
    return withField(displayNameCheck.error, 'displayName');
  }

  let onboardedAt = null;
  if (input.onboardedAt !== undefined && input.onboardedAt !== null) {
    if (typeof input.onboardedAt !== 'string' || input.onboardedAt.trim() === '') {
      return fail('timestamp_invalid', 'onboardedAt', 'onboardedAt harus berupa string timestamp tidak kosong.');
    }
    onboardedAt = input.onboardedAt;
  }

  return {
    ok: true,
    value: {
      displayName: displayNameCheck.value,
      openingBalance: balanceCheck.value,
      trackingStartDate: dateCheck.value,
      onboardedAt,
    },
  };
}