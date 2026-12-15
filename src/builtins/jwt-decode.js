// L088-jwt-decode: io.jwt.decode. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/tokens.go: the triple of decoded header object, decoded payload object, and the raw signature
// bytes hex-encoded — segments base64url without padding, a JWE's five segments its own error.

import { builtinError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { objectOf } from '../core/value.js';
import { num } from '../core/number.js';

function b64urlDecode(seg) {
  const clean = seg.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (clean.length % 4)) % 4;
  try {
    return Buffer.from(clean + '='.repeat(pad), 'base64');
  } catch {
    return null;
  }
}

function jsonToRego(v) {
  if (v === null) return null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return num(String(v));
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(jsonToRego);
  if (typeof v === 'object') {
    return objectOf(Object.entries(v).map(([k, val]) => [k, jsonToRego(val)]));
  }
  return null;
}

function decodePart(name, seg) {
  let badAt = -1;
  for (let i = 0; i < seg.length; i += 1) {
    if (!/[A-Za-z0-9_-]/.test(seg[i])) { badAt = i; break; }
  }
  if (badAt < 0 && seg.length % 4 === 1) badAt = seg.length - 1;
  if (badAt < 0) {
    // Go's RawURLEncoding rejects non-canonical trailing bits in the final quantum
    const rem = seg.length % 4;
    if (rem > 0) {
      const tail = seg.slice(-rem);
      const vals = { 2: 4, 3: 16 };
      const idx = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(tail[tail.length - 1]);
      const bits = rem === 2 ? 4 : 2;
      if (idx >= 0 && vals[rem] && idx % (2 ** bits) !== 0) badAt = seg.length - 1;
    }
  }
  if (badAt >= 0) {
    throw builtinError('io.jwt.decode', `JWT ${name} had invalid encoding: illegal base64 data at input byte ${badAt}`);
  }
  const buf = b64urlDecode(seg);
  if (buf === null) throw builtinError('io.jwt.decode', `JWT ${name} had invalid encoding`);
  return buf;
}

function decodeJwt(token) {
    if (!token.includes('.')) {
      throw builtinError('io.jwt.decode', 'encoded JWT had no period separators');
    }
    const parts = token.split('.');
    if (parts.length === 5) {
      throw builtinError('io.jwt.decode', 'JWT is a JWE object, which is not supported');
    }
    if (parts.length !== 3) {
      throw builtinError('io.jwt.decode', `encoded JWT must have 3 sections, found ${parts.length}`);
    }
    const headerBuf = decodePart('header', parts[0]);
    let header;
    try {
      header = JSON.parse(headerBuf.toString('utf8'));
    } catch {
      throw builtinError('io.jwt.decode', 'JWT header had invalid encoding');
    }
    if (header && typeof header === 'object' && 'enc' in header) {
      throw builtinError('io.jwt.decode', 'JWT is a JWE object, which is not supported');
    }
    const payloadBuf = decodePart('payload', parts[1]);
    let payload;
    try {
      payload = JSON.parse(payloadBuf.toString('utf8'));
    } catch {
      throw builtinError('io.jwt.decode', 'JWT payload had invalid encoding');
    }
    const sigBuf = decodePart('signature', parts[2]);
    if (header && typeof header === 'object' && header.cty === 'JWT'
        && typeof payload === 'string' && payload.split('.').length === 3) {
      try {
        return decodeJwt(payload);
      } catch {
        // fall through to the plain decode
      }
    }
    return [jsonToRego(header), jsonToRego(payload), sigBuf.toString('hex')];
}

defineBuiltin('io.jwt.decode', {
  fn: ([token]) => decodeJwt(token),
});
