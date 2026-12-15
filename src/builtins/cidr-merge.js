// L085-cidr-merge: net.cidr_merge. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/cidr.go: the minimal set of networks covering exactly the input networks — overlapping and
// adjacent networks of one family merge while they can, and the answer sorts as the networks sort.

import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isSet, isString, setOf } from '../core/value.js';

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



function cidrText(c) {
  if (c.bits === 32) {
    return [24, 16, 8, 0].map((s) => String((c.value >> BigInt(s)) & 0xffn)).join('.') + '/' + c.prefix.toString();
  }
  const groups = [];
  for (let i = 7; i >= 0; i -= 1) groups.push((c.value >> BigInt(i * 16)) & 0xffffn);
  const hex = groups.map((g) => g.toString(16));
  return hex.join(':') + '/' + c.prefix.toString();
}

function keyOfCidr(c) {
  const host = BigInt(c.bits) - c.prefix;
  const start = (c.value >> host) << host;
  return { start, end: start + (1n << host) - 1n, prefix: c.prefix, bits: c.bits, hostBits: host };
}

defineBuiltin('net.cidr_merge', {
  fn: ([v]) => {
    if (!isArray(v) && !isSet(v)) throw operandTypeError('net.cidr_merge', 1, v, 'set', 'array');
    const nets = [];
    for (const item of isArray(v) ? v : v.values()) {
      if (!isString(item)) throw operandTypeError('net.cidr_merge', 1, v, 'set', 'array');
      const c = parseCidr(item);
      if (c === null || !item.includes('/')) throw builtinError('net.cidr_merge', `invalid CIDR address: ${item}`);
      nets.push(c);
    }
    const out = [];
    for (const bits of [32, 128]) {
      let spans = nets.filter((c) => c.bits === bits).map(keyOfCidr).sort((a, b) => (a.start < b.start ? -1 : 1));
      let changed = true;
      while (changed) {
        changed = false;
        const merged = [];
        const used = new Array(spans.length).fill(false);
        for (let i = 0; i < spans.length; i += 1) {
          if (used[i]) continue;
          let cur = spans[i];
          for (let j = i + 1; j < spans.length; j += 1) {
            if (used[j]) continue;
            const other = spans[j];
            const overlap = cur.start <= other.end && other.start <= cur.end;
            const adjacent = cur.end + 1n === other.start || other.end + 1n === cur.start;
            if (overlap) {
              cur = { start: cur.start < other.start ? cur.start : other.start, end: cur.end > other.end ? cur.end : other.end, prefix: 0n, bits, hostBits: 0n };
              used[j] = true;
              changed = true;
            } else if (adjacent && cur.prefix === other.prefix && cur.prefix > 0n) {
              cur = { start: cur.start < other.start ? cur.start : other.start, end: cur.end > other.end ? cur.end : other.end, prefix: cur.prefix - 1n, bits, hostBits: cur.hostBits + 1n };
              used[j] = true;
              changed = true;
            }
          }
          merged.push(cur);
        }
        spans = merged;
      }
      for (const s of spans) {
        const host = BigInt(bits) - s.prefix;
        out.push({ bits, value: (s.start >> host) << host === s.start && s.prefix > 0n ? s.start : s.start, prefix: s.prefix });
      }
    }
    const texts = out.map((c) => cidrText({ bits: c.bits, value: c.value, prefix: c.prefix }));
    return setOf(texts);
  },
});
