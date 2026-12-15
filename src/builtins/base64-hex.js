// L070-base64-hex: base64.encode, base64.decode, base64url.encode, base64url.decode, hex.encode, hex.decode.
// Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/encoding.go: base64 over the string's UTF-8 bytes, the url form with its own alphabet and no
// padding question, hex lower-case. A decode of bad input is the builtin error of the underlying decoder.

import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesOf(s) {
  const out = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return out;
}

function stringOf(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { out += String.fromCharCode(b); i += 1; }
    else if (b < 0xe0) { out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2; }
    else if (b < 0xf0) { out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3; }
    else {
      const cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      out += String.fromCodePoint(cp);
      i += 4;
    }
  }
  return out;
}

function encode64(bytes, alphabet) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63];
    out += i + 1 < bytes.length ? alphabet[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? alphabet[n & 63] : '=';
  }
  return out;
}

function decode64(s, alphabet, name) {
  const clean = s.replace(/=+$/, '');
  if (!new RegExp(`^[${alphabet.replace(/[+/]/g, '\\$&')}]*$`).test(clean)) {
    throw builtinError(name, 'illegal base64 data');
  }
  const bytes = [];
  let acc = 0;
  let bits = 0;
  for (const ch of clean) {
    acc = (acc << 6) | alphabet.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >> bits) & 0xff);
    }
  }
  return bytes;
}

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

defineBuiltin('base64.encode', { fn: ([v]) => encode64(bytesOf(stringOperand('base64.encode', 1, v)), B64) });
defineBuiltin('base64.decode', {
  fn: ([v]) => stringOf(decode64(stringOperand('base64.decode', 1, v), B64, 'base64.decode')),
});
defineBuiltin('base64url.encode', { fn: ([v]) => encode64(bytesOf(stringOperand('base64url.encode', 1, v)), B64URL) });
defineBuiltin('base64url.decode', {
  fn: ([v]) => stringOf(decode64(stringOperand('base64url.decode', 1, v), B64URL, 'base64url.decode')),
});

defineBuiltin('hex.encode', {
  fn: ([v]) => bytesOf(stringOperand('hex.encode', 1, v)).map((b) => b.toString(16).padStart(2, '0')).join(''),
});
defineBuiltin('hex.decode', {
  fn: ([v]) => {
    const s = stringOperand('hex.decode', 1, v);
    for (let i = 0; i < s.length; i += 1) {
      if (!/[0-9a-fA-F]/.test(s[i])) {
        const cp = s.codePointAt(i);
        throw builtinError('hex.decode', `encoding/hex: invalid byte: U+${cp.toString(16).toUpperCase().padStart(4, '0')} '${s[i]}'`);
      }
    }
    if (s.length % 2 !== 0) throw builtinError('hex.decode', 'encoding/hex: odd length hex string');
    const bytes = [];
    for (let i = 0; i < s.length; i += 2) bytes.push(parseInt(s.slice(i, i + 2), 16));
    return stringOf(bytes);
  },
});

defineBuiltin('base64.is_valid', {
  fn: ([v]) => {
    if (!isString(v)) return false;
    // Go's StdEncoding: alphabet chars, '=' padding only at the end at most two, total length a multiple of 4
    if (!/^[A-Za-z0-9+/]*(={0,2})$/.test(v)) return false;
    return v.length % 4 === 0;
  },
});


defineBuiltin('base64url.encode_no_pad', {
  fn: ([v]) => encode64(bytesOf(stringOperand('base64url.encode_no_pad', 1, v)), B64URL).replace(/=+$/, ''),
});
