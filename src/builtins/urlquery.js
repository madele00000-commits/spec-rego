// L071-urlquery: urlquery.encode, urlquery.decode, urlquery.encode_object, urlquery.decode_object. Its row is
// in DESIGN.md "Leaves".
//
// OPA's topdown/url.go: Go's url.QueryEscape and QueryUnescape — every byte outside [A-Za-z0-9-_.~] percent
// encoded upper-case, a space a plus — and the object forms join sorted keys with `&`, a list value repeating
// its key.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { compare, isArray, isObject, isSet, isString, objectOf } from '../core/value.js';

const UNRESERVED = /^[A-Za-z0-9\-_.~]$/;

function escape(s) {
  const bytes = [];
  for (const ch of s) {
    if (UNRESERVED.test(ch)) {
      bytes.push(ch);
    } else if (ch === ' ') {
      bytes.push('+');
    } else {
      for (const b of new TextEncoder().encode(ch)) {
        bytes.push('%' + b.toString(16).toUpperCase().padStart(2, '0'));
      }
    }
  }
  return bytes.join('');
}

function unescape(s, name) {
  const out = [];
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '%') {
      const hex = s.slice(i + 1, i + 3);
      if (!/^[0-9A-Fa-f]{2}$/.test(hex)) throw new Error('escape');
      out.push(parseInt(hex, 16));
      i += 2;
    } else if (ch === '+') out.push(32);
    else out.push(...new TextEncoder().encode(ch));
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(out));
}

defineBuiltin('urlquery.encode', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('urlquery.encode', 1, v, 'string');
    return escape(v);
  },
});

defineBuiltin('urlquery.decode', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('urlquery.decode', 1, v, 'string');
    try {
      return unescape(v, 'urlquery.decode');
    } catch (e) {
      throw operandTypeError('urlquery.decode', 1, v, 'string');
    }
  },
});

function pairsOf(v, name) {
  if (!isObject(v)) throw operandTypeError(name, 1, v, 'object');
  const keys = [...v.keys()].sort(compare);
  const out = [];
  for (const k of keys) {
    const val = v.get(k);
    const items = isArray(val) ? val : isSet(val) ? [...val.values()].sort(compare) : [val];
    for (const item of items) {
      out.push([isString(k) ? k : String(k), isString(item) ? item : String(item)]);
    }
  }
  return out;
}

defineBuiltin('urlquery.encode_object', {
  fn: ([v]) => pairsOf(v, 'urlquery.encode_object').map(([k, val]) => `${escape(k)}=${escape(val)}`).join('&'),
});

defineBuiltin('urlquery.decode_object', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('urlquery.decode_object', 1, v, 'string');
    const pairs = [];
    if (v !== '') {
      for (const part of v.split('&')) {
        const eq = part.indexOf('=');
        const k = eq < 0 ? part : part.slice(0, eq);
        const val = eq < 0 ? '' : part.slice(eq + 1);
        pairs.push([unescape(k), unescape(val)]);
      }
    }
    const grouped = new Map();
    for (const [k, val] of pairs) {
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k).push(val);
    }
    return objectOf([...grouped.entries()].map(([k, vals]) => [k, vals]));
  },
});
