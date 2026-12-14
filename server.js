/* TUDO EM UM SÓ: este servidor entrega o jogo (/) e a rede multiplayer (/mqtt) no mesmo endereço, de graça no Render.
   Começa vazio: sem bots nem jogadores falsos. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const aedes = require('aedes')({ maxClientsIdLength: 40, connectTimeout: 15000 });
const ws = require('websocket-stream');

const PREFIXO = 'fireblocks-mp1/';
const MAX_MSG = 64 * 1024;
const MAX_CLIENTES = 1500;

aedes.authenticate = (client, user, pass, cb) => cb(null, aedes.connectedClients < MAX_CLIENTES);
aedes.authorizePublish = (client, packet, cb) => {
  if (!String(packet.topic).startsWith(PREFIXO)) return cb(new Error('tópico não permitido'));
  if (packet.payload && packet.payload.length > MAX_MSG) return cb(new Error('mensagem grande demais'));
  cb(null);
};
aedes.authorizeSubscribe = (client, sub, cb) => cb(null, String(sub.topic).startsWith(PREFIXO) ? sub : null);

const arquivo = path.join(__dirname, 'public', 'index.html');
let bruto = null, gz = null;
const carregar = () => {
  if (!bruto) { bruto = fs.readFileSync(arquivo); gz = zlib.gzipSync(bruto, { level: 9 }); }
};

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/saude') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, conectados: aedes.connectedClients }));
  }
  if (url === '/' || url === '/index.html') {
    try { carregar(); } catch (e) { res.writeHead(500); return res.end('index.html não encontrado em /public'); }
    const aceitaGz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const h = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' };
    if (aceitaGz) h['content-encoding'] = 'gzip';
    res.writeHead(200, h);
    return res.end(aceitaGz ? gz : bruto);
  }
  res.writeHead(404); res.end('não encontrado');
});
ws.createServer({ server }, aedes.handle);

const porta = process.env.PORT || 8080;
server.listen(porta, () => console.log('No ar na porta ' + porta + ' — 0 jogadores conectados'));
