// L091-time-layout: time.parse_ns, time.format. Its row in DESIGN.md "Leaves".
//
// OPA's topdown/time.go over Go's layout engine: the reference time Mon Jan 2 15:04:05.000000000 MST 2006
// spelled in the layout becomes the extraction pattern — fractional digits `.000` fixed-width, `.999`
// trimming — and RFC3339 itself fast-paths to the same nanosecond answer.

import { builtinError } from '../core/operands.js';
import { num, toBigInt } from '../core/number.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const MIN_NS = -9223372036854775808n;
const MAX_NS = 9223372036854775807n;

const NAMED_LAYOUTS = {
  RFC3339: '2006-01-02T15:04:05Z07:00',
  RFC822: '02 Jan 06 15:04 MST',
  RFC822Z: '02 Jan 06 15:04 -0700',
  RFC850: "Monday, 02-Jan-06 15:04:05 MST",
  RFC1123: 'Mon, 02 Jan 2006 15:04:05 MST',
  RFC1123Z: 'Mon, 02 Jan 2006 15:04:05 -0700',
  Kitchen: '3:04PM',
  Stamp: 'Jan _2 15:04:05',
  StampMilli: 'Jan _2 15:04:05.000',
  StampMicro: 'Jan _2 15:04:05.000000',
  StampNano: 'Jan _2 15:04:05.000000000',
  ANSIC: 'Mon Jan _2 15:04:05 2006',
  UnixDate: 'Mon Jan _2 15:04:05 MST 2006',
  RubyDate: 'Mon Jan 02 15:04:05 -0700 2006',
};

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

function layoutTokens(layout) {
  const tokens = [];
  let i = 0;
  while (i < layout.length) {
    const rest = layout.slice(i);
    let matched = null;
    for (const tok of ['January', 'Jan', '2006', '06', '01', '02', '15', '03', '04', '05', 'PM', 'pm', 'MST', 'Z07:00', 'Z0700', '-07:00', '-0700', '-07', '_2', '__2', '1', '2', '3', '4', '5']) {
      if (rest.startsWith(tok)) { matched = tok; break; }
    }
    if (!matched && rest[0] === '.') {
      const m = /^\.(0+|9+)/.exec(rest);
      if (m) { tokens.push({ type: 'frac', zeros: m[1][0] === '0', width: m[1].length }); i += m[0].length; continue; }
    }
    if (matched) {
      tokens.push({ type: 'tok', tok: matched });
      i += matched.length;
    } else {
      tokens.push({ type: 'lit', lit: rest[0] });
      i += 1;
    }
  }
  return tokens;
}

function parseWithLayout(layoutRaw, value) {
  const layout = NAMED_LAYOUTS[layoutRaw] || layoutRaw;
  const tokens = layoutTokens(layout);
  const parts = { year: 0, month: 1, day: 1, hour: 0, minute: 0, second: 0, nanos: 0n, tzOffsetMin: null, pm: false, hour12: false };
  let pos = 0;
  const readInt = (width) => {
    const s = value.slice(pos, width === null ? undefined : pos + width);
    const m = /^\d+/.exec(s);
    if (!m) return null;
    pos += m[0].length;
    return Number(m[0]);
  };
  for (const t of tokens) {
    if (t.type === 'lit') {
      if (value[pos] !== t.lit) return null;
      pos += 1;
      continue;
    }
    if (t.type === 'frac') {
      if (value[pos] === '.') {
        const m = /^\.\d+/.exec(value.slice(pos));
        if (!m) return null;
        const digits = m[0].slice(1);
        if (t.zeros && digits.length !== t.width) return null;
        pos += m[0].length;
        parts.nanos = BigInt((digits + '000000000').slice(0, 9));
      } else if (t.zeros) return null;
      continue;
    }
    const tok = t.tok;
    if (tok === '2006') { const v = readInt(4); if (v === null) return null; parts.year = v; } else if (tok === '06') { const v = readInt(2); if (v === null) return null; parts.year = 2000 + v; } else if (tok === '01') { const v = readInt(2); if (v === null) return null; parts.month = v; } else if (tok === '1') { const v = readInt(null); if (v === null) return null; parts.month = v; } else if (tok === '02') { const v = readInt(2); if (v === null) return null; parts.day = v; } else if (tok === '2' || tok === '_2' || tok === '__2') { if (tok !== '2' && value[pos] === ' ') pos += 1; const v = readInt(null); if (v === null) return null; parts.day = v; } else if (tok === '15') { const v = readInt(2); if (v === null) return null; parts.hour = v; } else if (tok === '03') { const v = readInt(2); if (v === null) return null; parts.hour = v; parts.hour12 = true; } else if (tok === '3') { const v = readInt(null); if (v === null) return null; parts.hour = v; parts.hour12 = true; } else if (tok === '04') { const v = readInt(2); if (v === null) return null; parts.minute = v; } else if (tok === '4') { const v = readInt(null); if (v === null) return null; parts.minute = v; } else if (tok === '05') { const v = readInt(2); if (v === null) return null; parts.second = v; if (value[pos] === '.') { const fm = /^\.\d+/.exec(value.slice(pos)); if (fm) { pos += fm[0].length; parts.nanos = BigInt((fm[0].slice(1) + '000000000').slice(0, 9)); } } } else if (tok === '5') { const v = readInt(null); if (v === null) return null; parts.second = v; if (value[pos] === '.') { const fm = /^\.\d+/.exec(value.slice(pos)); if (fm) { pos += fm[0].length; parts.nanos = BigInt((fm[0].slice(1) + '000000000').slice(0, 9)); } } } else if (tok === 'PM' || tok === 'pm') {
      const want = tok;
      const got = value.slice(pos, pos + 2);
      if (got.toUpperCase() !== want.toUpperCase()) return null;
      if (got.toUpperCase() === 'PM') parts.pm = true;
      pos += 2;
    } else if (tok === 'January' || tok === 'Jan') {
      const lower = value.slice(pos).toLowerCase();
      let hit = null;
      for (let mi = 0; mi < 12; mi += 1) {
        const name = tok === 'Jan' ? MONTHS[mi].slice(0, 3) : MONTHS[mi];
        if (lower.startsWith(name)) { hit = { len: name.length, month: mi + 1 }; break; }
      }
      if (!hit) return null;
      pos += hit.len;
      parts.month = hit.month;
    } else if (tok === 'MST') {
      const m = /^[A-Za-z]{2,5}/.exec(value.slice(pos));
      if (!m) return null;
      if (m[0] === 'UTC' || m[0] === 'Z') parts.tzOffsetMin = 0;
      pos += m[0].length;
    } else if (tok.startsWith('Z') || tok.startsWith('-')) {
      if (value[pos] === 'Z' && tok.startsWith('Z')) { parts.tzOffsetMin = 0; pos += 1; continue; }
      const m = /^([+-])(\d{2})(?::(\d{2}))?(\d{2})?/.exec(value.slice(pos));
      if (!m) return null;
      const hh = Number(m[2]);
      const mm = m[3] !== undefined ? Number(m[3]) : (m[4] !== undefined ? Number(m[4]) : 0);
      parts.tzOffsetMin = (m[1] === '+' ? 1 : -1) * (hh * 60 + mm);
      pos += m[0].length;
    }
  }
  if (pos !== value.length) return null;
  if (parts.hour12) {
    if (parts.hour === 12) parts.hour = 0;
    if (parts.pm) parts.hour += 12;
  }
  return parts;
}

function nsFromParts(parts) {
  const utcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  if (Number.isNaN(utcMs)) return null;
  let ns = BigInt(utcMs) * 1000000n + parts.nanos;
  if (parts.tzOffsetMin !== null) ns -= BigInt(parts.tzOffsetMin) * 60n * 1000000000n;
  return ns;
}

const RFC3339_LAYOUT = '2006-01-02T15:04:05Z07:00';

export function parseNsWithLayout(layout, value) {
  const parts = parseWithLayout(layout, value);
  if (parts === null) {
    throw builtinError('time.parse_ns', `parsing time "${value}" as "${layout}": cannot parse`);
  }
  const ns = nsFromParts(parts);
  if (ns === null || ns < MIN_NS || ns > MAX_NS) {
    throw builtinError('time.parse_ns', 'time outside of valid range');
  }
  return ns;
}

defineBuiltin('time.parse_ns', {
  fn: ([layout, value]) => {
    if (!isString(layout) || !isString(value)) return undefined;
    return num(parseNsWithLayout(layout, value).toString());
  },
});

function pad2(v) { return String(v).padStart(2, '0'); }

defineBuiltin('time.format', {
  fn: ([v]) => {
    let ns; let layout = RFC3339_LAYOUT;
    if (Array.isArray(v)) { ns = toBigInt(v[0]); if (v.length > 1 && isString(v[1])) layout = v[1]; } else ns = toBigInt(v);
    if (ns === null || ns < MIN_NS || ns > MAX_NS) throw builtinError('time.format', 'timestamp too big');
    const secs = ns / 1000000n;
    const ms = Number(secs);
    const d = new Date(ms);
    const nanos = ns - BigInt(ms) * 1000000n;
    const tokens = layoutTokens(layout);
    let out = '';
    for (const t of tokens) {
      if (t.type === 'lit') { out += t.lit; continue; }
      if (t.type === 'frac') {
        const digits = nanos.toString().padStart(9, '0');
        if (t.zeros) out += `.${digits.slice(0, t.width)}`;
        else {
          let w = digits.slice(0, t.width).replace(/0+$/, '');
          if (w) out += `.${w}`;
        }
        continue;
      }
      const tok = t.tok;
      if (tok === '2006') out += String(d.getUTCFullYear()).padStart(4, '0');
      else if (tok === '06') out += pad2(d.getUTCFullYear() % 100);
      else if (tok === '01') out += pad2(d.getUTCMonth() + 1);
      else if (tok === '1') out += String(d.getUTCMonth() + 1);
      else if (tok === '02') out += pad2(d.getUTCDate());
      else if (tok === '2') out += String(d.getUTCDate());
      else if (tok === '_2') out += String(d.getUTCDate()).padStart(2, ' ');
      else if (tok === '15') out += pad2(d.getUTCHours());
      else if (tok === '03') { const h = d.getUTCHours() % 12 || 12; out += pad2(h); }
      else if (tok === '3') { const h = d.getUTCHours() % 12 || 12; out += String(h); }
      else if (tok === '04') out += pad2(d.getUTCMinutes());
      else if (tok === '4') out += String(d.getUTCMinutes());
      else if (tok === '05') out += pad2(d.getUTCSeconds());
      else if (tok === '5') out += String(d.getUTCSeconds());
      else if (tok === 'PM') out += d.getUTCHours() < 12 ? 'AM' : 'PM';
      else if (tok === 'pm') out += d.getUTCHours() < 12 ? 'am' : 'pm';
      else if (tok === 'MST') out += 'UTC';
      else if (tok === 'January') out += MONTHS[d.getUTCMonth()][0].toUpperCase() + MONTHS[d.getUTCMonth()].slice(1);
      else if (tok === 'Jan') out += (MONTHS[d.getUTCMonth()][0].toUpperCase() + MONTHS[d.getUTCMonth()].slice(1)).slice(0, 3);
      else if (tok.startsWith('Z')) out += 'Z' + tok.slice(1).replace(/^0?7:?0?0?$/, '');
      else if (tok.startsWith('-')) out += '+00:00'.slice(0, tok.length + 3);
    }
    return out;
  },
});
