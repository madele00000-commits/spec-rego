// L093-time-arith: time.add_date, time.diff. Its row in DESIGN.md "Leaves".
//
// OPA's topdown/time.go: AddDate is Go's calendar arithmetic — days pin to the month's end then overflow into
// the next month — and diff is the calendar decomposition of the interval in UTC, signs always uniform.

import { builtinError, operandError } from '../core/operands.js';
import { isInteger, num, toBigInt } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { isNumber } from '../core/value.js';

const MIN_NS = -9223372036854775808n;
const MAX_NS = 9223372036854775807n;

function floorDiv(a, b) {
  let q = a / b;
  if ((a % b !== 0n) && ((a < 0n) !== (b < 0n))) q -= 1n;
  return q;
}

function civilParts(ns) {
  const secs = floorDiv(ns, 1000000000n);
  const days = floorDiv(secs, 86400n);
  let rem = secs - days * 86400n;
  const hour = Number(floorDiv(rem, 3600n));
  rem -= BigInt(hour) * 3600n;
  const minute = Number(floorDiv(rem, 60n));
  const second = Number(rem - BigInt(minute) * 60n);
  const z = days + 719468n;
  const era = floorDiv(z, 146097n);
  const doe = z - era * 146097n;
  const yoe = (doe - doe / 1460n + doe / 36524n - doe / 146096n) / 365n;
  const y = yoe + era * 400n;
  const doy = doe - (365n * yoe + yoe / 4n - yoe / 100n);
  const mp = (5n * doy + 2n) / 153n;
  const d = doy - (153n * mp + 2n) / 5n + 1n;
  const mth = mp + (mp < 10n ? 3n : -9n);
  const year = y + (mth <= 2n ? 1n : 0n);
  return { year: Number(year), month: Number(mth), day: Number(d), hour, minute, second, days, nanoRem: ns - secs * 1000000000n };
}

function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = floorDiv(BigInt(yy), 400n);
  const yoe = BigInt(yy) - era * 400n;
  const mp = BigInt(m > 2 ? m - 3 : m + 9);
  const doy = (153n * mp + 2n) / 5n + BigInt(d) - 1n;
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy;
  return era * 146097n + doe - 719468n;
}

function daysInMonth(y, m) {
  const lens = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lens[m - 1];
}

function intOperand(name, idx, v) {
  if (!isNumber(v) || !isInteger(v)) {
    throw operandError(name, idx, 'must be integer number but got floating-point number');
  }
  return toBigInt(v);
}

function addDateNs(nsBig, yearsBig, monthsBig, daysBig) {
  const c = civilParts(nsBig);
  // Go: year+month arithmetic first, day pinned into the resulting month, then day count added with overflow
  let y = c.year + Number(yearsBig);
  let m = c.month + Number(monthsBig);
  while (m > 12) { m -= 12; y += 1; }
  while (m < 1) { m += 12; y -= 1; }
  const days = daysFromCivil(y, m, 1) + BigInt(c.day) - 1n + daysBig;
  const result = days * 86400n * 1000000000n
    + BigInt(c.hour * 3600 + c.minute * 60 + c.second) * 1000000000n + c.nanoRem;
  if (result < MIN_NS || result > MAX_NS) {
    throw builtinError('time.add_date', 'time outside of valid range');
  }
  return result;
}

defineBuiltin('time.add_date', {
  fn: ([nsV, yV, mV, dV]) => {
    const ns = toBigInt(nsV);
    if (ns < MIN_NS || ns > MAX_NS) throw builtinError('time.add_date', 'time outside of valid range');
    const y = intOperand('time.add_date', 2, yV);
    const mo = intOperand('time.add_date', 3, mV);
    const dd = intOperand('time.add_date', 4, dV);
    return num(addDateNs(ns, y, mo, dd).toString());
  },
});

defineBuiltin('time.diff', {
  fn: ([aV, bV]) => {
    // calendar difference b - a as [years, months, days, hours, minutes, seconds] in UTC
    const a = toBigInt(aV);
    const b = toBigInt(bV);
    const neg = a < b;
    const [lo, hi] = neg ? [a, b] : [b, a];
    const ca = civilParts(lo);
    const cb = civilParts(hi);
    let years = cb.year - ca.year;
    let months = cb.month - ca.month;
    let days = cb.day - ca.day;
    let hours = cb.hour - ca.hour;
    let minutes = cb.minute - ca.minute;
    let seconds = cb.second - ca.second;
    let nanos = Number(cb.nanoRem - ca.nanoRem);
    if (nanos < 0) { seconds -= 1; nanos += 1000000000; }
    if (seconds < 0) { minutes -= 1; seconds += 60; }
    if (minutes < 0) { hours -= 1; minutes += 60; }
    if (hours < 0) { days -= 1; hours += 24; }
    if (days < 0) {
      months -= 1;
      // borrow the length of the month before b's month
      let by = cb.year;
      let bm = cb.month - 1;
      if (bm < 1) { bm = 12; by -= 1; }
      days += daysInMonth(by, bm);
    }
    if (months < 0) { years -= 1; months += 12; }
    return [years, months, days, hours, minutes, seconds].map((v) => num(v));
  },
});
