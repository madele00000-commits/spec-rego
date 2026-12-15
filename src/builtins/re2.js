// L073-re2: regex.match, regex.is_valid. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/regex.go over Go's RE2: match is the unanchored search, a pattern RE2 cannot compile makes
// match undefined rather than erroneous, and is_valid reports compilability. RE2 has no backreferences and no
// lookahead, which the translation rejects before handing the rest to the host engine.

import { isString } from '../core/value.js';
import { defineBuiltin } from '../core/registry.js';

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

defineBuiltin('regex.match', {
  fn: ([pattern, value]) => {
    if (!isString(pattern)) return undefined;
    const re = compileRe2(pattern);
    if (re === null) return undefined;
    return re.test(value);
  },
});

defineBuiltin('regex.is_valid', {
  fn: ([pattern]) => isString(pattern) && compileRe2(pattern) !== null,
});
