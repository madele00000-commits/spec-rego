// L074-regex-find: regex.find_n, regex.find_all_string_submatch_n. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/regex.go: find_n the leftmost-first matches up to n (-1 all, 0 none), the submatch variant the
// full match followed by each capture — unmatched captures the empty string — and n 0 the empty array.

import { num, isInteger, toBigInt } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

function re2Unsupported(pattern) {
  // constructs RE2 rejects but JS accepts: backreferences, lookahead/lookbehind, atomic groups, possessives
  if (/\\[1-9]/.test(pattern)) return true;
  if (/\(\?<?[=!]/.test(pattern)) return true;
  if (/\(\?>/.test(pattern)) return true;
  if (/[+*?]\+/.test(pattern.replace(/\{\d+(,\d*)?\}\+/g, ''))) {
    if (/[a-zA-Z)\]][+*?]\+|\}[+*?]\+/.test(pattern)) return true;
  }
  return false;
}

export function compileRe2(pattern) {
  if (re2Unsupported(pattern)) return null;
  let src = pattern;
  // RE2 (?P<name>...) syntax -> JS (?<name>...)
  src = src.replace(/\(\?P</g, '(?<');
  try {
    return new RegExp(src, 's');
  } catch {
    // RE2 runs in line mode where ^/$ are text anchors only by default; dot does not cross newlines
    try {
      return new RegExp(src);
    } catch {
      return null;
    }
  }
}


defineBuiltin('regex.find_n', {
  fn: ([pattern, value, nV]) => {
    if (!isString(pattern) || !isString(value)) return undefined;
    const re = compileRe2(pattern);
    if (re === null) return undefined;
    const n = Number(toBigInt(nV));
    if (n === 0) return [];
    const g = new RegExp(re.source, 'gs');
    const out = [];
    let m;
    while ((m = g.exec(value)) !== null) {
      out.push(m[0]);
      if (m[0] === '') g.lastIndex += 1;
      if (n > 0 && out.length >= n) break;
    }
    return out;
  },
});

defineBuiltin('regex.find_all_string_submatch_n', {
  fn: ([pattern, value, nV]) => {
    if (!isString(pattern) || !isString(value)) return undefined;
    const re = compileRe2(pattern);
    if (re === null) return undefined;
    const n = Number(toBigInt(nV));
    if (n === 0) return [];
    const g = new RegExp(re.source, 'gs');
    const out = [];
    let m;
    while ((m = g.exec(value)) !== null) {
      out.push(Array.from(m).map((s) => (s === undefined ? '' : s)));
      if (m[0] === '') g.lastIndex += 1;
      if (n > 0 && out.length >= n) break;
    }
    return out;
  },
});
