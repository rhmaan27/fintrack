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

function createProfileError(error) {
  const err = new Error(`Invalid UserProfile (${error.field}: ${error.code})`);
  return Object.assign(err, error);
}

export class UserProfile {
  #displayName;
  #openingBalance;
  #trackingStartDate;
  #onboardedAt;

  constructor(params) {
    const check = validateUserProfileInput(params);
    if (!check.ok) {
      throw createProfileError(check.error);
    }

    const value = check.value;

    this.#displayName = value.displayName;
    this.#openingBalance = value.openingBalance;
    this.#trackingStartDate = value.trackingStartDate;
    this.#onboardedAt = value.onboardedAt;

    Object.freeze(this);
  }

  get displayName() {
    return this.#displayName;
  }

  get openingBalance() {
    return this.#openingBalance;
  }

  get trackingStartDate() {
    return this.#trackingStartDate;
  }

  get onboardedAt() {
    return this.#onboardedAt;
  }

  get isOnboarded() {
    return this.#onboardedAt !== null;
  }

  toJSON() {
    return {
      displayName: this.#displayName,
      openingBalance: this.#openingBalance,
      trackingStartDate: this.#trackingStartDate,
      onboardedAt: this.#onboardedAt,
    };
  }

  static fromJSON(raw) {
    const check = validateUserProfileInput(raw);
    if (!check.ok) {
      return check;
    }

    return { ok: true, value: new UserProfile(check.value) };
  }
}