// L094-duration: time.parse_duration_ns. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/time.go: Go's time.ParseDuration extended with a `d` day unit — signed decimal runs of number
// and unit summed exactly in nanoseconds, `ns us µs ms s m h d`, the day 24 hours.

import { operandTypeError } from '../core/operands.js';
import { num } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const UNIT_NS = {
  ns: 1n, us: 1000n, 'µs': 1000n, ms: 1000000n, s: 1000000000n, m: 60000000000n, h: 3600000000000n, d: 86400000000000n, w: 604800000000000n, y: 31536000000000000n,
};

// the exact nanoseconds of a decimal text times a unit, truncating below the nanosecond as Go's parser does
function scaleNs(text, unit) {
  const [intPart, fracPart = ''] = text.split('.');
  const unitNs = UNIT_NS[unit];
  let scaled = BigInt(intPart || '0') * unitNs;
  if (fracPart !== '') {
    // unit/ns as a decimal has at most 13 zeros; multiply the fraction digit by digit
    let place = unitNs;
    for (const digit of fracPart) {
      place /= 10n;
      if (place === 0n) break;
      scaled += BigInt(digit) * place;
    }
  }
  return scaled;
}

defineBuiltin('time.parse_duration_ns', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('time.parse_duration_ns', 1, v, 'string');
    let s = v;
    let sign = 1n;
    if (s.startsWith('-')) { sign = -1n; s = s.slice(1); }
    else if (s.startsWith('+')) s = s.slice(1);
    if (s === '') return undefined;
    let total = 0n;
    const re = /^([0-9]+(?:\.[0-9]+)?)(ns|us|µs|ms|s|m|h|d|w|y)/;
    while (s.length > 0) {
      const m = re.exec(s);
      if (!m) return undefined;
      total += scaleNs(m[1], m[2]);
      s = s.slice(m[0].length);
    }
    const result = sign * total;
    if (result > 9223372036854775807n || result < -9223372036854775808n) return undefined;
    return num(result);
  },
});
