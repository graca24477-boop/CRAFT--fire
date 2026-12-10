'use strict';

const http = require('http');
const express = require('express');
const aedes = require('aedes')();
const websocketStream = require('websocket-stream');

const app = express();
app.disable('x-powered-by');

// Serve o jogo no mesmo endereço do servidor.
app.use(express.static(__dirname, { extensions: ['html'] }));

app.get('/status', (_req, res) => {
  res.json({
    jogo: 'Ruby Fire',
    servidor: 'online',
    multiplayer: 'MQTT sobre WebSocket',
    status: 'funcionando'
  });
});

app.get('/health', (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
websocketStream.createServer({ server, path: '/mqtt' }, aedes.handle);

const port = Number(process.env.PORT) || 3000;
server.listen(port, '0.0.0.0', () => {
  console.log(`Ruby Fire HTTP + MQTT/WebSocket ativo na porta ${port}`);
});

aedes.on('clientError', (client, err) => {
  console.warn('Erro de cliente MQTT:', client && client.id, err.message);
});

aedes.on('connectionError', (_client, err) => {
  console.warn('Erro de conexão MQTT:', err.message);
});

function shutdown() {
  aedes.close(() => server.close(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
