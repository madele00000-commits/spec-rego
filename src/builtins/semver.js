// L081-semver: semver.compare. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/semver.go: strict semver — no leading zeros in numeric fields, a prerelease or build after the
// patch — compared numerically field by field, a prerelease below the release it names, its identifiers read
// as numbers when they are.

import { isInteger, num, toBigInt } from '../core/number.js';
import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const SEMVER = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-((?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

function parseSemver(v) {
  const m = SEMVER.exec(v);
  if (!m) return null;
  return { nums: [BigInt(m[1]), BigInt(m[2]), BigInt(m[3])], pre: m[4] ?? null };
}

function comparePre(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const xa = a.split('.');
  const xb = b.split('.');
  for (let i = 0; i < Math.max(xa.length, xb.length); i += 1) {
    if (i >= xa.length) return -1;
    if (i >= xb.length) return 1;
    const pa = xa[i];
    const pb = xb[i];
    const na = /^[0-9]+$/.test(pa);
    const nb = /^[0-9]+$/.test(pb);
    if (na && nb) {
      const d = BigInt(pa) - BigInt(pb);
      if (d !== 0n) return d < 0n ? -1 : 1;
    } else if (na) return -1;
    else if (nb) return 1;
    else if (pa !== pb) return pa < pb ? -1 : 1;
  }
  return 0;
}

defineBuiltin('semver.compare', {
  fn: ([a, b]) => {
    if (!isString(a)) throw operandTypeError('semver.compare', 1, a, 'string');
    if (!isString(b)) throw operandTypeError('semver.compare', 2, b, 'string');
    const va = parseSemver(a);
    if (va === null) throw builtinError('semver.compare', `operand 1: string "${a}" is not a valid SemVer`);
    const vb = parseSemver(b);
    if (vb === null) throw builtinError('semver.compare', `operand 2: string "${b}" is not a valid SemVer`);
    for (let i = 0; i < 3; i += 1) {
      if (va.nums[i] !== vb.nums[i]) return num(va.nums[i] < vb.nums[i] ? -1n : 1n);
    }
    return num(BigInt(comparePre(va.pre, vb.pre)));
  },
});

defineBuiltin('semver.is_valid', {
  fn: ([v]) => isString(v) && parseSemver(v) !== null,
});
