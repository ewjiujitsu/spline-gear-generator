// Minimal static server for the generator.
//
// ZERO DEPENDENCIES, deliberately: the whole app is one self-contained HTML file
// with no external scripts and no network calls, so the server only has to hand
// that file over. No npm install means nothing to audit, nothing to patch, and
// no supply-chain surface — the deploy cannot break because of someone else's
// package. Node's built-in http, zlib and crypto modules are all this needs.
//
// Railway (and most PaaS) inject the port to listen on via the PORT env var, and
// require binding to 0.0.0.0 rather than localhost, or the health check fails.
//
// v38 (15.12.2026) — the page is ~690 KB and was sent uncompressed, in full, on
// every open (2.1 s on the live site, measured 15.12). Now:
//   * gzip when the browser accepts it (the embedded fonts are base64 text,
//     which compresses well);
//   * an ETag (a hash of the file), so a browser that already holds this exact
//     version gets "304 Not Modified" and no body at all.
// Cache-Control stays no-cache: the browser still ASKS on every open, so a new
// deploy is picked up at once — it just no longer re-downloads an unchanged file.

const http   = require('http');
const fs     = require('fs');
const path   = require('path');
const zlib   = require('zlib');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js':   'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.png':  'image/png',
};
const COMPRESSIBLE = new Set(['.html', '.json', '.js', '.css', '.svg']);

// One entry per file, rebuilt when the file's size or mtime changes — the file is
// read, hashed and gzipped once per deploy, not once per request.
const cache = new Map();
function load(file, cb) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return cb(err || new Error('not a file'));
    const key = st.size + ':' + st.mtimeMs;
    const hit = cache.get(file);
    if (hit && hit.key === key) return cb(null, hit);
    fs.readFile(file, (err2, data) => {
      if (err2) return cb(err2);
      const ext  = path.extname(file).toLowerCase();
      const etag = '"' + crypto.createHash('sha1').update(data).digest('hex').slice(0, 20) + '"';
      const entry = { key, data, etag, ext, gz: null };
      if (COMPRESSIBLE.has(ext)) entry.gz = zlib.gzipSync(data, { level: 9 });
      cache.set(file, entry);
      cb(null, entry);
    });
  });
}

const server = http.createServer((req, res) => {
  // Path traversal guard: resolve, then confirm the result is still inside ROOT.
  let raw;
  try { raw = decodeURIComponent((req.url || '/').split('?')[0]); }
  catch (e) {                                   // a malformed %-escape used to throw here
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('Bad request');
  }
  const rel = raw === '/' ? 'index.html' : raw.replace(/^\/+/, '');
  const file = path.resolve(ROOT, rel);

  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, 'index.html')) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('Forbidden');
  }

  load(file, (err, f) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const headers = {
      'Content-Type': TYPES[f.ext] || 'application/octet-stream',
      // The app is one file that changes on every deploy — never let a browser
      // serve a stale copy, or users end up on an old version with no way to
      // tell. The in-page version badge is the check; caching would defeat it.
      // no-cache = "revalidate every time", which the ETag makes cheap.
      'Cache-Control': 'no-cache, must-revalidate',
      'ETag': f.etag,
      'X-Content-Type-Options': 'nosniff',
    };
    if (f.gz) headers['Vary'] = 'Accept-Encoding';
    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').some(t => t.trim().replace(/^W\//, '') === f.etag)) {
      res.writeHead(304, headers);
      return res.end();
    }
    const gzipOk = !!f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = gzipOk ? f.gz : f.data;
    if (gzipOk) headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Spline & gear generator listening on ' + PORT);
});
