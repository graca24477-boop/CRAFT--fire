// Servidor simples para o jogo (sem dependências).
// Entrega o index.html sempre como página (text/html), mesmo se o arquivo estiver em gzip.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const DIR = __dirname;
const FILE = path.join(DIR, 'index.html');

let raw = fs.readFileSync(FILE);
if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw); // arquivo veio compactado
const html = raw;
const htmlGz = zlib.gzipSync(html, { level: 9 }); // versão compactada para o navegador (carrega mais rápido)
console.log('Jogo carregado de', FILE, '(' + (html.length / 1048576).toFixed(1) + ' MB, ' + (htmlGz.length / 1048576).toFixed(1) + ' MB compactado)');

const MIME = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary'
};

function sendHome(req, res) {
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Vary': 'Accept-Encoding'
  };
  if (gz) { headers['Content-Encoding'] = 'gzip'; }
  const body = gz ? htmlGz : html;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/' || url === '/index.html') return sendHome(req, res);
  if (url === '/health') { res.writeHead(200); return res.end('ok'); }

  // outros arquivos da mesma pasta (imagens, sons...), se existirem
  const p = path.normalize(path.join(DIR, url));
  const base = path.basename(p);
  if (!p.startsWith(DIR + path.sep) || base === 'server.js' || base === 'package.json') {
    res.writeHead(404); return res.end('Not found');
  }
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('Rodando na porta', PORT));
