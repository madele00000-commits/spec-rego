// L077-regex-template: regex.template_match. Its row in DESIGN.md "Leaves".
//
// OPA's topdown/regex.go: the template's literal text matchable exactly, each delimiter pair enclosing a
// pattern the interior text must match — the whole string consumed.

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


defineBuiltin('regex.template_match', {
  fn: ([template, value, startDelim, endDelim]) => {
    if (!isString(template) || !isString(value)) return undefined;
    const parts = [];
    let rest = template;
    let reSrc = '^';
    while (rest.length > 0) {
      const si = rest.indexOf(startDelim);
      if (si < 0) {
        reSrc += rest.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        rest = '';
        break;
      }
      reSrc += rest.slice(0, si).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const ei = rest.indexOf(endDelim, si + startDelim.length);
      if (ei < 0) return false;
      const pat = rest.slice(si + startDelim.length, ei);
      reSrc += `(?:${pat})`;
      rest = rest.slice(ei + endDelim.length);
    }
    reSrc += '$';
    try {
      return new RegExp(reSrc, 's').test(value);
    } catch {
      return undefined;
    }
  },
});
