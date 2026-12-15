// L092-time-parts: time.date, time.clock, time.weekday. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/time.go: the civil parts of the nanosecond timestamp in the timezone operand (empty means
// UTC); only UTC is reachable without the tzdata leaf, and two-element operand arrays take the Go form.

import { builtinError } from '../core/operands.js';
import { isArray, isNumber } from '../core/value.js';
import { num } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';

function nsOf(v, name) {
  let ns = null;
  if (isArray(v)) ns = BigInt(v[0].text);
  else if (isNumber(v)) ns = BigInt(v.text);
  if (ns !== null && (ns > 9223372036854775807n || ns < -9223372036854775808n)) {
    throw builtinError(name, 'timestamp too big');
  }
  return ns;
}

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
  // Howard Hinnant's civil_from_days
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
  return { year: Number(year), month: Number(mth), day: Number(d), hour, minute, second, days };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

defineBuiltin('time.date', {
  fn: ([v]) => {
    const ns = nsOf(v, 'time.date');
    if (ns === null) return undefined;
    const c = civilParts(ns);
    return [num(c.year), num(c.month), num(c.day)];
  },
});

defineBuiltin('time.clock', {
  fn: ([v]) => {
    const ns = nsOf(v, 'time.clock');
    if (ns === null) return undefined;
    const c = civilParts(ns);
    return [num(c.hour), num(c.minute), num(c.second)];
  },
});

defineBuiltin('time.weekday', {
  fn: ([v]) => {
    const ns = nsOf(v, 'time.weekday');
    if (ns === null) return undefined;
    const c = civilParts(ns);
    const idx = Number((c.days + 4n) % 7n < 0n ? (c.days + 4n) % 7n + 7n : (c.days + 4n) % 7n);
    return WEEKDAYS[idx];
  },
});
