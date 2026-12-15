// L090-time-rfc3339: time.parse_rfc3339_ns. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/time.go: nanoseconds since the Unix epoch of the RFC3339 text, a builtin error when the text
// is not RFC3339 or falls outside the int64 nanosecond span Go's time can carry.

import { builtinError } from '../core/operands.js';
import { num } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';

const MIN_NS = -9223372036854775808n;
const MAX_NS = 9223372036854775807n;

export function parseRfc3339Ns(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(text);
  if (!m) {
    throw builtinError('time.parse_rfc3339_ns', `failed to parse time: ${text}`);
  }
  const [, y, mo, d, h, mi, s, frac, tz] = m;
  const utcMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  if (Number.isNaN(utcMs)) {
    throw builtinError('time.parse_rfc3339_ns', `failed to parse time: ${text}`);
  }
  let ns = BigInt(utcMs) * 1000000n;
  if (frac) {
    const digits = frac.slice(1);
    const nanos = BigInt((digits + '000000000').slice(0, 9));
    ns += nanos;
  }
  if (tz !== 'Z') {
    const sign = tz[0] === '+' ? 1n : -1n;
    const th = BigInt(tz.slice(1, 3));
    const tm = BigInt(tz.slice(4, 6));
    ns -= sign * (th * 3600n + tm * 60n) * 1000000000n;
  }
  if (ns < MIN_NS || ns > MAX_NS) {
    throw builtinError('time.parse_rfc3339_ns', 'time outside of valid range');
  }
  return ns;
}

defineBuiltin('time.parse_rfc3339_ns', {
  fn: ([v]) => num(parseRfc3339Ns(v).toString()),
});
