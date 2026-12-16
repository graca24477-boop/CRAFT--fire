// Servidor do jogo: entrega o index.html e o painel pela internet.
// O "online" de verdade (jogadores, painel, bans) fica no Supabase.
const express = require('express');
const compression = require('compression');
const path = require('path');

const app = express();
const PORTA = process.env.PORT || 3000;
const PASTA = __dirname; // os arquivos do jogo ficam na mesma pasta do server.js

app.disable('x-powered-by');
app.use(compression());

// Página de teste: abra /saude para ver se o servidor está vivo
app.get('/saude', (req, res) => res.json({ ok: true, hora: new Date().toISOString() }));

// Esconde os arquivos do servidor (ninguém consegue baixar)
const BLOQUEADOS = /^\/(server\.js|package(-lock)?\.json|render\.yaml|node_modules|\.)/i;
app.use((req, res, next) => (BLOQUEADOS.test(req.path) ? res.status(404).end() : next()));

app.use(express.static(PASTA, {
  dotfiles: 'deny',
  index: 'index.html',
  setHeaders(res, arquivo) {
    const nome = path.basename(arquivo).toLowerCase();
    // HTML e service worker: o navegador sempre confere se há versão nova
    if (nome.endsWith('.html') || nome === 'sw.js' || nome === 'manifest.json') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

// Qualquer outro endereço volta para o jogo
app.use((req, res) => res.sendFile(path.join(PASTA, 'index.html')));

app.listen(PORTA, '0.0.0.0', () => console.log('Jogo no ar na porta ' + PORTA));
