
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);

const wss = new WebSocket.Server({
  noServer: true
});

// Abre os arquivos do jogo
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Verificação do servidor
app.get("/health", (req, res) => {
  res.json({
    online: true,
    game: "CRAFT FIRE"
  });
});

// Banco temporário em memória
let database = {};
const clients = new Set();

function get(p) {
  return p.split("/").filter(Boolean).reduce(
    (obj, key) =>
      obj && obj[key] !== undefined ? obj[key] : null,
    database
  );
}

function set(p, value) {
  const keys = p.split("/").filter(Boolean);

  if (!keys.length) {
    database = value || {};
    return;
  }

  let obj = database;

  for (const key of keys.slice(0, -1)) {
    if (!obj[key] || typeof obj[key] !== "object") {
      obj[key] = {};
    }
    obj = obj[key];
  }

  const last = keys[keys.length - 1];

  if (value === null) {
    delete obj[last];
  } else {
    obj[last] = value;
  }
}

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcast(data) {
  for (const client of clients) {
    send(client, data);
  }
}

wss.on("connection", ws => {
  const uid = crypto.randomUUID();
  ws.uid = uid;
  clients.add(ws);

  send(ws, {
    t: "connected",
    uid
  });

  ws.on("message", raw => {
    try {
      const m = JSON.parse(raw.toString());

      if (m.t === "hello") {
        send(ws, {
          t: "hi",
          uid,
          now: Date.now()
        });
      }

      if (m.t === "once" || m.t === "on") {
        send(ws, {
          t: "val",
          id: m.id,
          v: JSON.stringify(get(m.p)),
          ...(m.t === "once" ? { once: true } : {})
        });
      }

      if (m.t === "set" || m.t === "upd") {
        if (m.t === "set") {
          set(m.p, m.v);
        } else {
          const old = get(m.p) || {};
          set(m.p, { ...old, ...m.v });
        }

        send(ws, { t: "ack", id: m.id });
        broadcast({ t: "refresh", p: m.p });
      }

      if (m.t === "cas") {
        const old = JSON.stringify(get(m.p));

        if (old !== m.old) {
          send(ws, {
            t: "ack",
            id: m.id,
            conflict: true
          });
        } else {
          set(m.p, m.v);
          send(ws, { t: "ack", id: m.id });
          broadcast({ t: "refresh", p: m.p });
        }
      }

      if (m.t === "me" || m.t === "welcome") {
        broadcast({
          t: m.t,
          uid,
          mid: m.mid,
          n: m.n
        });
      }
    } catch (error) {
      console.error("Erro na mensagem:", error);
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
  });

  ws.on("error", error => {
    console.error("Erro WebSocket:", error);
  });
});

// Conexão WebSocket
server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/ws") {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, ws => {
    wss.emit("connection", ws, req);
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`CRAFT FIRE online na porta ${PORT}`);
});
