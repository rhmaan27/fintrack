const TIME_ZONE = 'Asia/Jakarta';
const MS_PER_DAY = 86_400_000;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const jakartaFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function createDateError(code, message, field = 'date') {
  const err = new Error(message);
  err.code = code;
  err.field = field;
  return err;
}

// Pakai UTC tengah malam agar selisih hari bebas pergeseran zona waktu/DST.
function toUtcMs(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return date.getTime();
}

/**
 * Memeriksa apakah nilai berupa string tanggal kalender nyata berformat `YYYY-MM-DD`.
 * Menolak format longgar (mis. `2026-2-3`) dan tanggal non-kalender (mis. `2026-02-30`).
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const match = ISO_DATE_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Memvalidasi tanggal ISO `YYYY-MM-DD` tanpa melempar exception (BL-01 §6 D-1, D-2 & §7.4).
 *
 * @param {unknown} value
 * @returns {{ ok: true, value: string } | { ok: false, error: { code: 'date_invalid' } }}
 */
export function validateIsoDate(value) {
  if (!isValidIsoDate(value)) {
    return {
      ok: false,
      error: {
        code: 'date_invalid',
        reason: 'Tanggal harus berformat YYYY-MM-DD dan merupakan tanggal kalender yang valid.',
      },
    };
  }
  return { ok: true, value };
}

/**
 * Memastikan nilai adalah tanggal ISO valid; melempar Error dengan `code: 'date_invalid'` jika tidak.
 *
 * @param {unknown} value
 * @param {string} [field='date']
 * @returns {string}
 */
export function assertIsoDate(value, field = 'date') {
  if (!isValidIsoDate(value)) {
    throw createDateError(
      'date_invalid',
      `Tanggal tidak valid pada field "${field}" (wajib YYYY-MM-DD kalender nyata).`,
      field
    );
  }
  return value;
}

/**
 * Membandingkan dua tanggal ISO `YYYY-MM-DD` memakai perbandingan string (BL-01 D-7).
 * Mengembalikan -1 jika a < b, 0 jika sama, 1 jika a > b.
 *
 * @param {string} a
 * @param {string} b
 * @returns {-1 | 0 | 1}
 */
export function compareIsoDates(a, b) {
  assertIsoDate(a, 'a');
  assertIsoDate(b, 'b');
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Memvalidasi tanggal transaksi terhadap konteks `{ today, trackingStartDate }` (BL-01 D-4..D-7).
 * Tidak membaca jam perangkat sendiri agar fungsi tetap murni dan deterministik.
 *
 * @param {unknown} value
 * @param {{ today?: string | null, trackingStartDate?: string | null }} [context={}]
 * @returns {{ ok: true, value: string } | { ok: false, error: { code: 'date_invalid' | 'date_in_future' | 'date_before_tracking_start' } }}
 */
export function validateTransactionDate(value, context = {}) {
  const dateCheck = validateIsoDate(value);
  if (!dateCheck.ok) {
    return dateCheck;
  }

  const { today, trackingStartDate } = context ?? {};

  if (today !== undefined && today !== null) {
    assertIsoDate(today, 'today');
    if (dateCheck.value > today) {
      return {
        ok: false,
        error: {
          code: 'date_in_future',
          reason: 'Tanggal transaksi tidak boleh melebihi hari ini.',
        },
      };
    }
  }

  if (trackingStartDate !== undefined && trackingStartDate !== null) {
    assertIsoDate(trackingStartDate, 'trackingStartDate');
    if (dateCheck.value < trackingStartDate) {
      return {
        ok: false,
        error: {
          code: 'date_before_tracking_start',
          reason: 'Tanggal transaksi tidak boleh sebelum tanggal mulai pencatatan.',
        },
      };
    }
  }

  return { ok: true, value: dateCheck.value };
}

/**
 * Mengonversi waktu ke tanggal kalender Asia/Jakarta (`YYYY-MM-DD`).
 *
 * @param {Date | number | string} input
 * @returns {string}
 */
export function toJakartaDate(input) {
  const isValidType =
    input instanceof Date ||
    (typeof input === 'number' && Number.isFinite(input)) ||
    (typeof input === 'string' && input.trim() !== '');

  if (!isValidType) {
    throw createDateError('date_invalid', 'Waktu tidak valid.', 'date');
  }

  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw createDateError('date_invalid', 'Waktu tidak valid.', 'date');
  }

  const parts = Object.fromEntries(
    jakartaFormat.formatToParts(date).map((p) => [p.type, p.value])
  );
  return `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}`;
}

/**
 * Mengambil tanggal hari ini menurut zona Asia/Jakarta (BL-01 D-3).
 *
 * @param {Date | number | string} [now=new Date()]
 * @returns {string}
 */
export function todayJakarta(now = new Date()) {
  return toJakartaDate(now);
}

/**
 * Mengambil tanggal kemarin menurut zona Asia/Jakarta.
 *
 * @param {Date | number | string} [now=new Date()]
 * @returns {string}
 */
export function yesterdayJakarta(now = new Date()) {
  return addDays(todayJakarta(now), -1);
}

/**
 * Menambah atau mengurangi hari kalender pada tanggal ISO `YYYY-MM-DD`.
 *
 * @param {string} iso
 * @param {number} days
 * @returns {string}
 */
export function addDays(iso, days) {
  assertIsoDate(iso, 'date');
  if (typeof days !== 'number' || !Number.isSafeInteger(days)) {
    throw new RangeError('Jumlah hari harus berupa safe integer.');
  }

  const result = new Date(toUtcMs(iso) + days * MS_PER_DAY);
  if (Number.isNaN(result.getTime())) {
    throw createDateError('date_invalid', 'Hasil tanggal di luar rentang valid.', 'date');
  }

  const year = result.getUTCFullYear();
  if (year < 1 || year > 9999) {
    throw createDateError(
      'date_invalid',
      'Hasil tanggal di luar rentang 0001–9999.',
      'date'
    );
  }
  return result.toISOString().slice(0, 10);
}

/**
 * Menghitung selisih hari kalender (`later - earlier`) untuk tanggal `YYYY-MM-DD`.
 *
 * @param {string} later
 * @param {string} earlier
 * @returns {number}
 */
export function diffInDays(later, earlier) {
  assertIsoDate(later, 'later');
  assertIsoDate(earlier, 'earlier');
  return Math.round((toUtcMs(later) - toUtcMs(earlier)) / MS_PER_DAY);
}

/**
 * Mengembalikan indeks hari dalam seminggu (0 = Minggu .. 6 = Sabtu).
 *
 * @param {string} iso
 * @returns {number}
 */
export function dayOfWeek(iso) {
  assertIsoDate(iso, 'date');
  return new Date(toUtcMs(iso)).getUTCDay();
}