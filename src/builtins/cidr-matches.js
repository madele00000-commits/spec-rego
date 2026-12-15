// L083-cidr-matches: net.cidr_contains_matches. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/cidr.go: every network in operand 1 against every address-or-network in operand 2, the result
// the index pairs — or the string pairs when both operands are scalars — for which contains holds, a relation
// over the cross product in order.

import { builtinError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isSet, isString, setOf } from '../core/value.js';
import { num } from '../core/number.js';

function parseIp(text) {
  if (/^[0-9.]+$/.test(text)) {
    const parts = text.split('.');
    if (parts.length !== 4) return null;
    let v = 0n;
    for (const p of parts) {
      if (!/^[0-9]{1,3}$/.test(p) || Number(p) > 255 || (p.length > 1 && p[0] === '0')) return null;
      v = (v << 8n) | BigInt(p);
    }
    return { bits: 32, value: v };
  }
  if (!text.includes(':')) return null;
  let body = text;
  let v4tail = 0n;
  const v4m = /^(.*):([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)$/.exec(body);
  if (v4m) {
    const v4 = parseIp(v4m[2]);
    if (v4 === null) return null;
    v4tail = v4.value;
    body = `${v4m[1]}:0:0`;
  }
  const halves = body.split('::');
  if (halves.length > 2) return null;
  const readGroup = (g) => {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    return BigInt(`0x${g}`);
  };
  const left = halves[0] === '' ? [] : halves[0].split(':').map(readGroup);
  const right = halves.length === 2 ? (halves[1] === '' ? [] : halves[1].split(':').map(readGroup)) : [];
  if (left.includes(null) || right.includes(null)) return null;
  const total = left.length + right.length + (v4m ? 2 : 0);
  if (halves.length === 1 && total !== 8) return null;
  if (total > 8) return null;
  const missing = 8 - total;
  const groups = [...left, ...Array(missing).fill(0n), ...right];
  if (groups.length !== 8) return null;
  let v = 0n;
  for (const g of groups) v = (v << 16n) | g;
  if (v4m) v |= v4tail;
  return { bits: 128, value: v };
}

function parseCidr(text) {
  const slash = text.indexOf('/');
  if (slash < 0) {
    const ip = parseIp(text);
    if (ip === null) return null;
    return { ...ip, prefix: BigInt(ip.bits) };
  }
  const ip = parseIp(text.slice(0, slash));
  if (ip === null) return null;
  const ptext = text.slice(slash + 1);
  if (!/^[0-9]+$/.test(ptext)) return null;
  const prefix = BigInt(ptext);
  if (prefix > BigInt(ip.bits)) return null;
  return { ...ip, prefix };
}



function collectionOrScalar(v) {
  if (isArray(v)) return [...v];
  if (isSet(v)) return [...v.values()];
  return [v];
}

function containsPair(cidrText, targetText) {
  const c = parseCidr(cidrText);
  if (c === null || !cidrText.includes('/')) return null;
  const hostBits = BigInt(c.bits) - c.prefix;
  const start = (c.value >> hostBits) << hostBits;
  if (targetText.includes('/')) {
    const t = parseCidr(targetText);
    if (t === null || t.bits !== c.bits) return false;
    const thb = BigInt(t.bits) - t.prefix;
    const tstart = (t.value >> thb) << thb;
    const size = 1n << hostBits;
    return tstart >= start && tstart + (1n << thb) <= start + size;
  }
  const ip = parseIp(targetText);
  if (ip === null || ip.bits !== c.bits) return false;
  return ip.value >= start && ip.value <= start + (1n << hostBits) - 1n;
}

defineBuiltin('net.cidr_contains_matches', {
  fn: ([a, b]) => {
    if (isString(a) && isString(b)) {
      const r = containsPair(a, b);
      if (r === null || r === false) return undefined;
      return [[a, b]];
    }
    const lefts = collectionOrScalar(a);
    const rights = collectionOrScalar(b);
    const out = [];
    lefts.forEach((l, li) => {
      if (!isString(l)) return;
      rights.forEach((r, ri) => {
        if (!isString(r)) return;
        if (containsPair(l, r) === true) out.push([num(li), num(ri)]);
      });
    });
    if (out.length === 0) return undefined;
    return setOf(out.map((pair) => pair));
  },
});
