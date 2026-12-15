// L076-regex-replace: regex.replace. Its row in DESIGN.md "Leaves".
//
// OPA's topdown/regex.go: every match replaced by the template's expansion — $1..$9 the captures, $$ never a
// literal dollar in Go's Expand — with the operand order string, pattern, template.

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


defineBuiltin('regex.replace', {
  fn: ([value, pattern, template]) => {
    if (!isString(pattern) || !isString(value) || !isString(template)) return undefined;
    const re = compileRe2(pattern);
    if (re === null) return undefined;
    const g = new RegExp(re.source, 'gs');
    return value.replace(g, (...args) => {
      const groups = args.slice(1, -2);
      return template.replace(/\$(\d+|\$|\{([^}]*)\})/g, (whole, tok) => {
        if (tok === '$') return '$';
        const idx = Number(tok.replace(/[{}]/g, ''));
        return groups[idx - 1] ?? '';
      });
    });
  },
});
