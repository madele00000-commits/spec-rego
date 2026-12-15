// L067-json-unmarshal: json.unmarshal, json.is_valid. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/json.go: json.unmarshal parses the one string operand as JSON — numbers keep the text they
// were written in, a duplicated object key keeps its last value — and any parse failure is the builtin error
// quoting the input. json.is_valid is the boolean form of the same parse.

import { builtinError, operandTypeError } from '../core/operands.js';
import { num } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { arrayOf, isString, objectOf } from '../core/value.js';

const UNDEFINED_NUMBER = new Error('number-out-of-range');

function parse(text) {
  let i = 0;
  const ws = () => { while (i < text.length && ' \t\n\r'.includes(text[i])) i += 1; };
  function value() {
    ws();
    const ch = text[i];
    if (ch === '{') {
      i += 1;
      const pairs = [];
      ws();
      if (text[i] === '}') { i += 1; return objectOf(pairs); }
      for (;;) {
        ws();
        if (text[i] !== '"') throw new Error('key');
        const k = string();
        ws();
        if (text[i] !== ':') throw new Error('colon');
        i += 1;
        const v = value();
        const existing = pairs.findIndex(([pk]) => pk === k);
        if (existing >= 0) pairs[existing] = [k, v];
        else pairs.push([k, v]);
        ws();
        if (text[i] === ',') { i += 1; continue; }
        if (text[i] === '}') { i += 1; return objectOf(pairs); }
        throw new Error('object');
      }
    }
    if (ch === '[') {
      i += 1;
      const items = [];
      ws();
      if (text[i] === ']') { i += 1; return arrayOf(items); }
      for (;;) {
        items.push(value());
        ws();
        if (text[i] === ',') { i += 1; continue; }
        if (text[i] === ']') { i += 1; return arrayOf(items); }
        throw new Error('array');
      }
    }
    if (ch === '"') return string();
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      const start = i;
      if (text[i] === '-') i += 1;
      while (i < text.length && text[i] >= '0' && text[i] <= '9') i += 1;
      if (text[i] === '.') {
        i += 1;
        while (i < text.length && text[i] >= '0' && text[i] <= '9') i += 1;
      }
      if (text[i] === 'e' || text[i] === 'E') {
        i += 1;
        if (text[i] === '+' || text[i] === '-') i += 1;
        while (i < text.length && text[i] >= '0' && text[i] <= '9') i += 1;
      }
      const t = text.slice(start, i);
      if (!/^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(t)) throw new Error('number');
      // OPA's JSON number reader: an exponent outside roughly +/-30102 is out of its exact range
      // (probe: 1e30102 parses, 1e30103 is undefined), and the parse is undefined whole.
      const em = /[eE]([+-]?)([0-9]+)$/.exec(t);
      if (em && BigInt(em[2]) > 30102n) throw UNDEFINED_NUMBER;
      return num(t);
    }
    if (text.startsWith('true', i)) { i += 4; return true; }
    if (text.startsWith('false', i)) { i += 5; return false; }
    if (text.startsWith('null', i)) { i += 4; return null; }
    throw new Error('value');
  }
  function string() {
    if (text[i] !== '"') throw new Error('string');
    i += 1;
    let out = '';
    for (;;) {
      if (i >= text.length) throw new Error('unterminated');
      const ch = text[i];
      if (ch === '"') { i += 1; return out.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd'); }
      if (ch === '\\') {
        const esc = text[i + 1];
        const simple = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
        if (esc === 'u') {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16));
          i += 6;
        } else if (simple[esc] !== undefined) {
          out += simple[esc];
          i += 2;
        } else throw new Error('escape');
      } else {
        out += ch;
        i += 1;
      }
    }
  }
  const v = value();
  ws();
  if (i !== text.length) throw new Error('trailing');
  return v;
}

defineBuiltin('json.unmarshal', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('json.unmarshal', 1, v, 'string');
    try {
      return parse(v);
    } catch (e) {
      if (e === UNDEFINED_NUMBER) return undefined;
      throw builtinError('json.unmarshal', `unable to parse JSON: ${v}`);
    }
  },
});

defineBuiltin('json.is_valid', {
  fn: ([v]) => {
    if (!isString(v)) return false;
    try {
      parse(v);
      return true;
    } catch {
      return false;
    }
  },
});
