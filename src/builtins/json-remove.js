// L063-json-remove: json.remove. Its row is in DESIGN.md "Leaves". Paths read as JSON pointers of one string
// with segments split on `/` (`~1` a slash, `~0` a tilde), objects indexed by key text, arrays by decimal index.

import { operandError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { arrayOf, isArray, isNumber, isObject, isSet, isString, objectOf, typeName } from '../core/value.js';

function segmentsOf(path) {
  if (isArray(path)) return path.map((s) => (isString(s) ? s : isNumber(s) ? s.text : String(s)));
  if (!isString(path)) return null;
  return path.split('/').map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));
}

function readPaths(name, v) {
  if (!isArray(v) && !isSet(v)) throw operandTypeError(name, 2, v, 'set', 'array');
  const out = [];
  for (const p of isArray(v) ? v : v.values()) {
    const segs = segmentsOf(p);
    if (segs === null) {
      throw operandError(name, 2, `must be one of {set, array} containing string paths or array of path segments but got ${typeName(p)}`);
    }
    out.push(segs);
  }
  return out;
}

function filterValue(node, paths, depth) {
  const childPaths = new Map();
  for (const segs of paths) {
    if (segs.length === depth) return node;
    const head = segs[depth];
    if (!childPaths.has(head)) childPaths.set(head, []);
    childPaths.get(head).push(segs);
  }
  if (isObject(node)) {
    const out = [];
    for (const [k, v] of node.entries()) {
      if (isString(k) && childPaths.has(k)) out.push([k, filterValue(v, childPaths.get(k), depth + 1)]);
    }
    return objectOf(out);
  }
  if (isArray(node)) {
    const items = [];
    let max = -1;
    const picked = new Map();
    for (const [key, sub] of childPaths.entries()) {
      const idx = /^[0-9]+$/.test(key) ? Number(key) : -1;
      if (idx >= 0 && idx < node.length) {
        picked.set(idx, filterValue(node[idx], sub, depth + 1));
        max = Math.max(max, idx);
      }
    }
    for (let i = 0; i <= max; i += 1) {
      if (picked.has(i)) items.push(picked.get(i));
    }
    return arrayOf(items);
  }
  return node;
}

function removeValue(node, paths, depth) {
  const childPaths = new Map();
  const dropKeys = new Set();
  for (const segs of paths) {
    const head = segs[depth];
    if (segs.length === depth + 1) dropKeys.add(head);
    else {
      if (!childPaths.has(head)) childPaths.set(head, []);
      childPaths.get(head).push(segs);
    }
  }
  if (isObject(node)) {
    const out = [];
    for (const [k, v] of node.entries()) {
      if (!isString(k)) { out.push([k, v]); continue; }
      if (dropKeys.has(k)) continue;
      if (childPaths.has(k)) out.push([k, removeValue(v, childPaths.get(k), depth + 1)]);
      else out.push([k, v]);
    }
    return objectOf(out);
  }
  if (isArray(node)) {
    const items = [];
    for (let i = 0; i < node.length; i += 1) {
      const key = String(i);
      if (dropKeys.has(key)) continue;
      if (childPaths.has(key)) items.push(removeValue(node[i], childPaths.get(key), depth + 1));
      else items.push(node[i]);
    }
    return arrayOf(items);
  }
  return node;
}

const REMOVED = Symbol('removed');

defineBuiltin('json.remove', {
  fn: ([obj, paths]) => {
    if (!isObject(obj)) throw operandTypeError('json.remove', 1, obj, 'object');
    return removeValue(obj, readPaths('json.remove', paths), 0);
  },
});
