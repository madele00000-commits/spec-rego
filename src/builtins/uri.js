// L072-uri: uri.parse, uri.is_valid. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/url.go: the object carries only the parts Go's url.URL keeps — scheme, user, host, hostname,
// port, path, raw_path, raw_query, fragment — and an empty object when nothing parses out.

import { builtinError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString, objectOf } from '../core/value.js';

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*$/;

function goParseUrl(raw) {
  // approximate net/url.Parse closely enough for the leaf's surface
  const u = { rest: raw };
  const fragIdx = u.rest.indexOf('#');
  if (fragIdx >= 0) {
    u.fragment = u.rest.slice(fragIdx + 1);
    u.rest = u.rest.slice(0, fragIdx);
  }
  const colon = u.rest.indexOf(':');
  const slash = u.rest.indexOf('/');
  const q = u.rest.indexOf('?');
  if (colon > 0 && (slash < 0 || colon < slash) && (q < 0 || colon < q)) {
    const scheme = u.rest.slice(0, colon);
    if (SCHEME_RE.test(scheme)) {
      u.scheme = scheme;
      u.rest = u.rest.slice(colon + 1);
    }
  }
  if (u.rest.startsWith('//')) {
    let auth = u.rest.slice(2);
    let end = auth.length;
    for (const c of ['/', '?']) {
      const i = auth.indexOf(c);
      if (i >= 0 && i < end) end = i;
    }
    const authority = auth.slice(0, end);
    u.rest = auth.slice(end);
    const at = authority.lastIndexOf('@');
    let hostport = authority;
    if (at >= 0) {
      u.user = authority.slice(0, at);
      hostport = authority.slice(at + 1);
    }
    u.host = hostport;
    if (hostport.startsWith('[')) {
      const close = hostport.indexOf(']');
      if (close < 0) throw new Error('missing closing bracket');
      u.hostname = hostport.slice(1, close);
      const rest = hostport.slice(close + 1);
      if (rest.startsWith(':')) u.port = rest.slice(1);
    } else {
      const lastColon = hostport.lastIndexOf(':');
      if (lastColon >= 0 && hostport.indexOf(':') === lastColon) {
        u.hostname = hostport.slice(0, lastColon);
        u.port = hostport.slice(lastColon + 1);
      } else u.hostname = hostport;
    }
  }
  const qi = u.rest.indexOf('?');
  if (qi >= 0) {
    u.raw_query = u.rest.slice(qi + 1);
    u.rest = u.rest.slice(0, qi);
  }
  if (u.scheme && !u.host && u.rest && !u.rest.startsWith('/')) {
    u.opaque = u.rest;
  } else {
    u.raw_path = u.rest;
    try {
      u.path = decodeURIComponent(u.rest);
    } catch {
      u.path = u.rest;
    }
  }
  return u;
}


function urlError(raw) {
  const noFrag = raw.split('#')[0];
  const afterScheme = noFrag.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:/, '');
  if (afterScheme.startsWith('//')) {
    const auth = afterScheme.slice(2).split(/[/?]/)[0];
    const openBr = auth.indexOf('[');
    if (openBr >= 0 && auth.indexOf(']') < 0) return "missing ']' in host";
    const at = auth.lastIndexOf('@');
    if (at >= 0) {
      const ui = auth.slice(0, at);
      if (/[\x00-\x20<>{}|^`\\]/.test(ui)) return 'net/url: invalid userinfo';
    }
    const hostpart = at >= 0 ? auth.slice(at + 1) : auth;
    if (hostpart.includes(':') && openBr < 0) {
      const port = hostpart.slice(hostpart.lastIndexOf(':') + 1);
      if (port !== '' && !/^[0-9]+$/.test(port)) return `invalid port ":${port}" after host`;
    }
    if (openBr >= 0) {
      const closeB = auth.indexOf(']');
      const tail = auth.slice(closeB + 1);
      if (tail.startsWith(':')) {
        const bp = tail.slice(1);
        if (bp !== '' && !/^[0-9]+$/.test(bp)) return `invalid port ":${bp}" after host`;
      }
    }
    const scan = openBr >= 0 ? auth.slice(0, openBr) + auth.slice(auth.indexOf(']') + 1) : auth;
    const pct = scan.indexOf('%');
    if (pct >= 0) {
      const hex = scan.slice(pct + 1, pct + 3);
      if (hex.length === 2 && /^[0-9a-fA-F]{2}$/.test(hex)) return `invalid URL escape "%${hex}"`;
      return `invalid URL escape "%${hex}"`;
    }
  } else if (afterScheme.startsWith('[') && !afterScheme.includes(']')) return "missing ']' in host";
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i] === '%') {
      const hex = raw.slice(i + 1, i + 3);
      if (hex.length < 2 || !/^[0-9a-fA-F]{2}$/.test(hex)) return `invalid URL escape "%${hex}"`;
      i += 2;
    }
  }
  return null;
}


function goEscapePath(path) {
  let out = '';
  for (const ch of path) {
    const code = ch.codePointAt(0);
    if (/[A-Za-z0-9]/.test(ch) || ch === '-' || ch === '_' || ch === '.' || ch === '~' || ch === '/') {
      out += ch;
    } else {
      for (const b of new TextEncoder().encode(ch)) {
        out += '%' + b.toString(16).toUpperCase().padStart(2, '0');
      }
    }
  }
  return out;
}

function canonEq(a, b) {
  // percent-triplets compare case-insensitively, everything else exactly
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === '%' && b[i] === '%') {
      if (a.slice(i + 1, i + 3).toUpperCase() !== b.slice(i + 1, i + 3).toUpperCase()) return false;
      i += 2;
    } else if (a[i] !== b[i]) return false;
  }
  return true;
}

defineBuiltin('uri.parse', {
  fn: ([v]) => {
    const err = urlError(v);
    if (err !== null) throw builtinError('uri.parse', `parse "${v}": ${err}`);
    const pairs = [];
    const u = goParseUrl(v);
    if (u.scheme !== undefined) pairs.push(['scheme', u.scheme]);
    
    
    
    if (u.hostname !== undefined && u.hostname !== '') pairs.push(['hostname', u.hostname]);
    if (u.port !== undefined && u.port !== '') pairs.push(['port', u.port]);
    if (u.path !== undefined && u.path !== '') {
      pairs.push(['path', u.path]);
      pairs.push(['raw_path', canonEq(goEscapePath(u.path), u.raw_path) ? u.path : u.raw_path]);
    }
    if (u.raw_query !== undefined && u.raw_query !== '') pairs.push(['raw_query', u.raw_query]);
    if (u.fragment !== undefined && u.fragment !== '') pairs.push(['fragment', u.fragment]);
    return objectOf(pairs);
  },
});

defineBuiltin('uri.is_valid', {
  fn: ([v]) => {
    if (!isString(v) || v === '') return false;
    return urlError(v) === null;
  },
});
