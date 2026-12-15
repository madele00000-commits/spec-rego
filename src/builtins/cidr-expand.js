// L084-cidr-expand: net.cidr_expand. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/cidr.go: the set of every address of the network, the network and broadcast ends included, in
// rising order — IPv4 text as dotted quads, IPv6 compressed as Go's netip writes it.

import { num } from '../core/number.js';
import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString, setOf } from '../core/value.js';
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



function ipText(bits, value) {
  if (bits === 32) {
    return [24, 16, 8, 0].map((s) => String((value >> BigInt(s)) & 0xffn)).join('.');
  }
  const groups = [];
  for (let i = 7; i >= 0; i -= 1) groups.push((value >> BigInt(i * 16)) & 0xffffn);
  // longest zero run of at least two groups compresses to ::
  let bestStart = -1;
  let bestLen = 0;
  let cur = -1;
  let len = 0;
  for (let i = 0; i < 8; i += 1) {
    if (groups[i] === 0n) {
      if (cur < 0) { cur = i; len = 0; }
      len += 1;
      if (len > bestLen) { bestLen = len; bestStart = cur; }
    } else cur = -1;
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen >= 2) {
    const left = hex.slice(0, bestStart).join(':');
    const right = hex.slice(bestStart + bestLen).join(':');
    return `${left}::${right}`.replace(/^:([^:])/, ':$1').replace(/([^:]):$/, '$1:') || '::';
  }
  return hex.join(':');
}

defineBuiltin('net.cidr_expand', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('net.cidr_expand', 1, v, 'string');
    const c = parseCidr(v);
    if (c === null || !v.includes('/')) throw builtinError('net.cidr_expand', `invalid CIDR address: ${v}`);
    const host = BigInt(c.bits) - c.prefix;
    if (host > 16n) throw builtinError('net.cidr_expand', 'network too large');
    const start = (c.value >> host) << host;
    const count = 1n << host;
    const out = [];
    for (let i = 0n; i < count; i += 1n) out.push(ipText(c.bits, start + i));
    return setOf(out);
  },
});
