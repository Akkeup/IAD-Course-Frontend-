import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const staticRoot = path.join(root, 'dist');
const host = process.env.HTTPS_HOST || '0.0.0.0';
const port = Number(process.env.HTTPS_PORT || 8443);
const certPath = process.env.HTTPS_CERT || path.join(root, 'certs', 'localhost.pem');
const keyPath = process.env.HTTPS_KEY || path.join(root, 'certs', 'localhost-key.pem');
const apiTarget = new URL(process.env.API_TARGET || 'http://127.0.0.1:8080');
const s3Target = new URL(process.env.S3_TARGET || 'http://127.0.0.1:9000');

const mime = new Map([
  ['.css', 'text/css; charset=utf-8'], ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'], ['.png', 'image/png'], ['.mp4', 'video/mp4'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
]);

function proxy(request, response, target, stripPrefix = '') {
  const incoming = new URL(request.url || '/', 'https://local.invalid');
  const pathname = stripPrefix && incoming.pathname.startsWith(stripPrefix)
    ? incoming.pathname.slice(stripPrefix.length) || '/'
    : incoming.pathname;
  const options = {
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port,
    method: request.method,
    path: `${pathname}${incoming.search}`,
    headers: { ...request.headers, host: target.host, 'x-forwarded-proto': 'https' },
  };
  const upstream = http.request(options, (upstreamResponse) => {
    response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
    upstreamResponse.pipe(response);
  });
  upstream.on('error', (error) => {
    response.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ message: `Reverse proxy: ${error.message}` }));
  });
  request.pipe(upstream);
}

function sendFile(response, requestedPath) {
  const relative = requestedPath === '/' ? 'index.html' : decodeURIComponent(requestedPath).replace(/^\/+/, '');
  const candidate = path.resolve(staticRoot, relative);
  const safePath = candidate.startsWith(`${staticRoot}${path.sep}`) ? candidate : path.join(staticRoot, 'index.html');
  const filePath = fs.existsSync(safePath) && fs.statSync(safePath).isFile() ? safePath : path.join(staticRoot, 'index.html');
  response.writeHead(200, {
    'content-type': mime.get(path.extname(filePath)) || 'application/octet-stream',
    'cache-control': path.basename(filePath) === 'index.html' ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(filePath).pipe(response);
}

if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
  console.error(`HTTPS certificate not found. Expected:\n  ${certPath}\n  ${keyPath}`);
  process.exit(1);
}
if (!fs.existsSync(path.join(staticRoot, 'index.html'))) {
  console.error('dist/index.html not found. Run npm run build first.');
  process.exit(1);
}

https.createServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, (request, response) => {
  const pathname = new URL(request.url || '/', 'https://local.invalid').pathname;
  if (pathname === '/api' || pathname.startsWith('/api/')) return proxy(request, response, apiTarget);
  if (pathname === '/s3' || pathname.startsWith('/s3/')) return proxy(request, response, s3Target, '/s3');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' }); response.end(); return;
  }
  sendFile(response, pathname);
}).listen(port, host, () => {
  console.log(`Andromeda HTTPS proxy: https://${host}:${port}`);
  console.log(`API -> ${apiTarget}; S3 -> ${s3Target}`);
});
