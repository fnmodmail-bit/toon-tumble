import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());

const candidateDists = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDist = candidateDists.find((p) => fs.existsSync(path.join(p, 'index.html'))) ?? candidateDists[0];
app.use(express.static(clientDist));

app.get('/health', (_req, res) => {
  res.json({ ok: true, game: 'Toon Tumble' });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager(io);
io.on('connection', (socket) => {
  roomManager.handleConnection(socket);
});

const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🎮 Toon Tumble sunucusu çalışıyor: http://localhost:${PORT}`);
});
