import compression from 'compression';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(compression());

const candidateDists = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDist = candidateDists.find((p) => fs.existsSync(path.join(p, 'index.html'))) ?? candidateDists[0];

// Cache static assets (models, audio, hashed bundles) for fast mobile reloads, keep index.html fresh
app.use(
  express.static(clientDist, {
    maxAge: '1d',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.get('/health', (_req, res) => {
  res.json({ ok: true, game: 'Toon Tumble' });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 30000,
  pingInterval: 10000,
  perMessageDeflate: false,
});

const roomManager = new RoomManager(io);
io.on('connection', (socket) => {
  roomManager.handleConnection(socket);
});

const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Toon Tumble sunucusu çalışıyor: http://localhost:${PORT}`);
});
