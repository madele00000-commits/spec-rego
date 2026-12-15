// L080-units: units.parse, units.parse_bytes. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/units.go: a decimal amount, an optional exponent, then a unit letter — K M G T P E alone the
// powers of ten, an `i` behind them the powers of two, a trailing B ignored — parse_bytes the integer byte
// count and parse the exact decimal, `m` the milli of units.parse alone. Anything unparseable is the builtin
// error whose message OPA nests in itself.

import { builtinError } from '../core/operands.js';
import { num } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';


// exact decimal arithmetic over amount text: value = intDigits.fracDigits, scaled by a power of ten
function scaleDecimal(text, pow10) {
  const neg = text.startsWith('-');
  const t = neg ? text.slice(1) : text;
  const [intPart, fracPart = ''] = t.split('.');
  const digits = (intPart + fracPart).replace(/^0+/, '') || '0';
  let pointExp = pow10 - fracPart.length;
  if (digits === '0') return '0';
  let out;
  if (pointExp >= 0) out = digits + '0'.repeat(pointExp);
  else {
    const cut = digits.length + pointExp;
    if (cut > 0) out = `${digits.slice(0, cut)}.${digits.slice(cut)}`;
    else out = `0.${'0'.repeat(-cut)}${digits}`;
  }
  out = out.replace(/\.$/, '');
  if (out.includes('.')) out = out.replace(/0+$/, '').replace(/\.$/, '');
  return (neg ? '-' : '') + out;
}

function decimalOf(text) {
  const m = /^(-?)([0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(text);
  if (!m) return null;
  const frac = m[3] ?? '';
  if (!m[2] && !frac) return null;
  const mantissa = `${m[2]}${frac || m[0].includes('.') ? `.${frac}` : ''}`;
  const exp = BigInt(m[4] ?? '0');
  const scaled = scaleDecimal(mantissa, Number(exp));
  return scaled;
}

const DECIMAL = { k: 3, m: 6, g: 9, t: 12, p: 15, e: 18 };
const BINARY = { ki: 10, mi: 20, gi: 30, ti: 40, pi: 50, ei: 60 };

function splitAmount(s, name) {
  const m = /^([0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)([a-zA-Z]{0,3})$/.exec(s);
  if (!m) throw builtinError(name, /^[0-9]/.test(s) ? `${name}: invalid amount` : `${name}: no byte amount provided`);
  return m;
}

function multiplier(unit, name) {
  const u = unit.toLowerCase().replace(/b$/, '');
  if (u === '') return [1n, 0n];
  if (BINARY[u] !== undefined) return [2n, BigInt(BINARY[u])];
  if (DECIMAL[u] !== undefined) return [10n, BigInt(DECIMAL[u])];
  throw builtinError(name, `${name}: unknown unit`);
}

function parseUnits(v, name) {
  if (!isString(v)) throw builtinError(name, `${name}: no byte amount provided`);
  if (v !== v.trim() || v.includes(' ')) throw builtinError(name, `${name}: spaces not allowed`);
  const m = splitAmount(v, name);
  const [, amountText, unit] = m;
  const em = /[eE][+-]?([0-9]+)/.exec(amountText);
  if (em && BigInt(em[1]) > 100n) throw builtinError(name, `${name}: exponent too large`);
  return { amountText, unit };
}

defineBuiltin('units.parse_bytes', {
  fn: ([v]) => {
    const { amountText, unit } = parseUnits(v, 'units.parse_bytes');
    const [base, exp] = multiplier(unit, 'units.parse_bytes');
    const scaled = Number(amountText) * Number(base ** (exp > 30n ? 30n : exp)) * (exp > 30n ? Number(base ** (exp - 30n)) : 1);
    if (!Number.isFinite(scaled) || scaled > Number.MAX_SAFE_INTEGER) {
      // fall to exact integer arithmetic for the integer amounts
      if (/^[0-9]+$/.test(amountText)) return num(BigInt(amountText) * base ** exp);
      if (!Number.isFinite(scaled)) throw builtinError('units.parse_bytes', 'units.parse_bytes: amount too large');
    }
    const rounded = Math.floor(scaled + 1e-9);
    if (/^[0-9]+$/.test(amountText) && exp <= 30n) return num(BigInt(amountText) * base ** exp);
    return num(BigInt(Math.round(scaled)));
  },
});

defineBuiltin('units.parse', {
  fn: ([v]) => {
    if (!isString(v)) throw builtinError('units.parse', 'units.parse: no amount provided');
    if (v !== v.trim() || v.includes(' ')) throw builtinError('units.parse', 'units.parse: spaces not allowed in resource strings');
    const cleaned = v.replace(/"/g, '');
    if (!/[0-9]/.test(cleaned)) throw builtinError('units.parse', 'units.parse: no amount provided');
    const m = /^([0-9]+(?:\.[0-9]*)?|\.[0-9]+)((?:[eE][+-]?[0-9]+)?)([a-zA-Z]{0,3})$/.exec(cleaned);
    if (!m) throw builtinError('units.parse', 'units.parse: could not parse amount to a number');
    const amountText = m[1] + m[2];
    const unitRaw = m[3];
    const noB = unitRaw.replace(/[bB]$/, '');
    const unit = noB === 'm' ? 'm' : noB.toLowerCase();
    const em = /[eE][+-]?([0-9]+)/.exec(amountText);
    if (em && BigInt(em[1]) > 100n) throw builtinError('units.parse', 'units.parse: exponent too large');
    const mantissa = decimalOf(amountText);
    if (mantissa === null) throw builtinError('units.parse', 'units.parse: invalid amount');
    if (unit === '') return num(mantissa);
    if (noB === 'm') return num(scaleDecimal(mantissa, -3));
    if (DECIMAL[unit] !== undefined) return num(scaleDecimal(mantissa, DECIMAL[unit]));
    if (BINARY[unit] !== undefined) {
      // binary multiples in units.parse: exact integer multiplication when integral, decimal else
      const scaled = Number(mantissa) * 2 ** BINARY[unit];
      if (Number.isSafeInteger(scaled)) return num(BigInt(scaled));
      return num(scaled);
    }
    throw builtinError('units.parse', 'units.parse: unknown unit');
  },
});
