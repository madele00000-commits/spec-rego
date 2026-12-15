// L075-regex-split: regex.split. Its row in DESIGN.md "Leaves".
//
// OPA's topdown/regex.go: the pieces between successive matches of the pattern, empty matches never advancing
// a split point, exactly Go's regexp.Split with n -1.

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


defineBuiltin('regex.split', {
  fn: ([pattern, value]) => {
    if (!isString(pattern) || !isString(value)) return undefined;
    const re = compileRe2(pattern);
    if (re === null) return undefined;
    const g = new RegExp(re.source, 'gs');
    const out = [];
    let last = 0;
    let m;
    const pieces = [];
    while ((m = g.exec(value)) !== null) {
      if (m[0] === '') { g.lastIndex += 1; continue; }
      pieces.push(value.slice(last, m.index));
      last = m.index + m[0].length;
    }
    pieces.push(value.slice(last));
    return pieces;
  },
});
