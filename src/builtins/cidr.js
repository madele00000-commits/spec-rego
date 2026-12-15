// L082-cidr: net.cidr_contains, net.cidr_intersects. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/cidr.go: addresses and networks parse as Go's net/netip reads them — IPv4 dotted quads and
// IPv6 in hex runs — a network's bits compared over its prefix length. Contains answers the inclusion of the
// second network or address in the first, intersects whether either contains the other's start.

import { builtinError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

export function parseIp(text) {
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

export function parseCidr(text) {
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

function networkStart(c) {
  const host = BigInt(c.bits) - c.prefix;
  return (c.value >> host) << host;
}

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

function parsedCidrStrict(name, pos, v) {
  const s = stringOperand(name, pos, v);
  if (!s.includes('/')) throw builtinError(name, `invalid CIDR address: ${s}`);
  const c = parseCidr(s);
  if (c === null) throw builtinError(name, `invalid CIDR address: ${s}`);
  return c;
}

function parsedLoose(name, pos, v) {
  const s = stringOperand(name, pos, v);
  const c = parseCidr(s);
  if (c === null) throw builtinError(name, `not a valid textual representation of an IP address or CIDR: ${s}`);
  return c;
}

defineBuiltin('net.cidr_contains', {
  fn: ([a, b]) => {
    const x = parsedCidrStrict('net.cidr_contains', 1, a);
    const y = parsedLoose('net.cidr_contains', 2, b);
    if (x.bits !== y.bits) return false;
    if (x.prefix > y.prefix) return false;
    const shift = BigInt(x.bits) - x.prefix;
    return (x.value >> shift) === (y.value >> shift);
  },
});

defineBuiltin('net.cidr_intersects', {
  fn: ([a, b]) => {
    const x = parsedCidrStrict('net.cidr_intersects', 1, a);
    const y = parsedCidrStrict('net.cidr_intersects', 2, b);
    if (x.bits !== y.bits) return false;
    const shorter = x.prefix < y.prefix ? x : y;
    const longer = x.prefix < y.prefix ? y : x;
    const shift = BigInt(x.bits) - shorter.prefix;
    return (shorter.value >> shift) === (longer.value >> shift);
  },
});

defineBuiltin('net.cidr_is_valid', {
  fn: ([v]) => {
    if (!isString(v) || !v.includes('/')) return false;
    return parseCidr(v) !== null;
  },
});
