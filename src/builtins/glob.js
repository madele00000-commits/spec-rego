// L079-glob: glob.match, glob.quote_meta. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/glob.go wrapping gobwas/glob: `*` never crosses a delimiter, `**` crosses everything, `?` one
// non-delimiter character, brackets with `!` negation and ranges, braces alternation, backslash escapes.

import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isString } from '../core/value.js';

function escapeRe(ch) {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileGlob(pattern, delims) {
  const delimSet = delims === null ? null : new Set(delims);
  const delimRe = delimSet && delimSet.size > 0
    ? escapeRe([...delimSet].join('')) : null;
  const notDelim = delimRe ? `[^${delimRe}]` : '[\\s\\S]';
  const notDelimStar = delimRe ? `[^${delimRe}]*` : '[\\s\\S]*';

  function parseGroup(str, i) {
    // parse until '}' — alternation of sequences
    const alts = [];
    let cur = '';
    while (i < str.length) {
      const ch = str[i];
      if (ch === ',') { alts.push(cur); cur = ''; i += 1; continue; }
      if (ch === '}') { alts.push(cur); return [alts, i + 1]; }
      const [piece, ni] = parseSeq(str, i, '}');
      cur += piece;
      i = ni;
      if (str[i - 1] === '}') { alts.push(cur); return [alts, i]; }
      // continue accumulating — parseSeq stops at , or }
      if (i >= str.length) break;
      if (str[i] === ',') { alts.push(cur); cur = ''; i += 1; continue; }
      if (str[i] === '}') { alts.push(cur); return [alts, i + 1]; }
    }
    throw new Error('unclosed brace');
  }

  function parseSeq(str, i, stop) {
    let out = '';
    while (i < str.length) {
      const ch = str[i];
      if (ch === stop || ch === ',') return [out, i];
      if (ch === '\\') {
        out += escapeRe(str[i + 1] ?? '');
        i += 2;
      } else if (ch === '*') {
        if (str[i + 1] === '*') {
          out += '[\\s\\S]*';
          i += 2;
          while (str[i] === '*') i += 1;
        } else {
          out += notDelimStar;
          i += 1;
        }
      } else if (ch === '?') {
        out += notDelim;
        i += 1;
      } else if (ch === '[') {
        let j = i + 1;
        let neg = false;
        if (str[j] === '!') { neg = true; j += 1; }
        let cls = '';
        while (j < str.length && str[j] !== ']') {
          const c = str[j];
          if (c === '\\') { cls += escapeRe(str[j + 1] ?? ''); j += 2; } else { cls += escapeRe(c); j += 1; }
        }
        j += 1;
        out += `[${neg ? '^' : ''}${cls}]`;
        i = j;
      } else if (ch === '{') {
        const [alts, ni] = parseGroup(str, i + 1);
        out += `(?:${alts.join('|')})`;
        i = ni;
      } else {
        out += escapeRe(ch);
        i += 1;
      }
    }
    return [out, i];
  }

  const [body] = parseSeq(pattern, 0, '');
  return new RegExp(`^${body}$`, 's');
}

function globMatch(pattern, delimiters, value) {
  let delims = null;
  if (isArray(delimiters)) {
    // OPA: an empty delimiters array means the default "." separator set
    const eff = delimiters.length === 0 ? ['.'] : delimiters;
    delims = eff.map((d) => {
      if (!isString(d) || [...d].length !== 1) throw builtinError('glob.match', 'operand 2 must be array of single-character strings');
      return d;
    });
  }
  let re;
  try {
    re = compileGlob(pattern, delims);
  } catch (e) {
    throw builtinError('glob.match', `failed to compile pattern: ${e.message}`);
  }
  return re.test(value);
}

defineBuiltin('glob.match', {
  fn: ([pattern, delimiters, value]) => globMatch(pattern, delimiters, value),
});

defineBuiltin('glob.quote_meta', {
  fn: ([v]) => v.replace(/[*?[\]{}\\,]/g, (ch) => `\\${ch}`),
});
