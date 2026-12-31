import { createServer } from 'node:http';
import { createReadStream, readFileSync, realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

const option = process.argv[2];
const port = Number(option === '--port' ? process.argv[3] : option?.replace(/^--port=/, '') ?? process.env.PORT ?? 5182);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid preview port');
const root = realpathSync(join(import.meta.dirname, 'dist'));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.ico': 'image/x-icon',
  '.vcf': 'text/vcard; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt', '.mp3': 'audio/mpeg'
};

// Only mirror the site's exact local PDF redirects, never arbitrary host rules.
const redirects = new Map();
try {
  const file = realpathSync(join(root, '_redirects'));
  if (!file.startsWith(root + sep)) throw new Error('Redirects must live in dist');
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const [from, to, status = '301'] = line.trim().split(/\s+/);
    if ([from, to].every(path => /^\/[\w.-]+(?:\/[\w.-]+)*\.pdf$/i.test(path)) &&
        /^(301|302|307|308)!?$/.test(status)) {
      redirects.set(from, { code: parseInt(status, 10), location: to });
    }
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

async function lookup(path) {
  try {
    const file = await realpath(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) return;
    return { file, info: await stat(file) };
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)) throw error;
  }
}

export async function serve(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, { Allow: 'GET, HEAD' }).end();

  const [raw] = req.url.split('?', 1);
  let path;
  try { path = decodeURIComponent(raw); }
  catch { return res.writeHead(400).end(); }
  if (!path.startsWith('/') || path.includes('//') || /[\\\x00-\x1f\x7f]/.test(path) ||
      path.split('/').some(s => s.startsWith('.') || /^_(headers|redirects)$/i.test(s))) {
    return res.writeHead(400).end();
  }

  const query = req.url.slice(raw.length);
  const redirect = redirects.get(path);
  if (redirect) return res.writeHead(redirect.code, { Location: redirect.location + query }).end();
  let entry = await lookup(path);
  if (entry?.info.isDirectory()) {
    if (!path.endsWith('/')) return res.writeHead(301, { Location: raw + '/' + query }).end();
    entry = await lookup(path + 'index.html');
  }
  let status = 200;
  if (!entry?.info.isFile()) {
    status = 404;
    entry = await lookup('404.html');
    if (!entry?.info.isFile()) return res.writeHead(404).end('Page not found');
  }

  const { file, info: { size } } = entry;
  res.setHeader('Content-Type', types[extname(file).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  let range;
  // Single byte ranges support seeking in the local demo video and PDF viewer.
  const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (match && status === 200 && req.method === 'GET' && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
    status = 206;
    range = { start, end };
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  }
  res.writeHead(status, { 'Content-Length': range ? range.end - range.start + 1 : size });
  if (req.method === 'HEAD') return res.end();
  await pipeline(createReadStream(file, range), res);
}

if (import.meta.main) {
const server = createServer((req, res) => {
  serve(req, res).catch(() => {
    if (res.headersSent) res.destroy();
    else res.writeHead(500).end('Preview error');
  });
});
server.listen(port, '127.0.0.1', () => {
  console.log('Local preview at http://127.0.0.1:' + server.address().port + '/');
});
}
