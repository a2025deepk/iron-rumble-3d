import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface OnlinePlayer {
  id: string;
  ws: WebSocket;
  name: string;
  photoUrl: string;
  robotId: string;
  roomCode: string | null;
  slot: 1 | 2 | null;
}

interface ArenaRoom {
  code: string;
  isPublic: boolean;
  stageNumber: number;
  p1: OnlinePlayer | null;
  p2: OnlinePlayer | null;
  createdAt: number;
}

const players = new Map<string, OnlinePlayer>();
const rooms = new Map<string, ArenaRoom>();
const publicQueue: string[] = [];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getLobbySnapshot() {
  const openRooms = Array.from(rooms.values())
    .filter((r) => r.isPublic && r.p1 && !r.p2)
    .slice(0, 12)
    .map((r) => ({
      code: r.code,
      hostName: r.p1?.name ?? 'FIGHTER',
      hostRobotId: r.p1?.robotId ?? 'steel-brawler',
      stageNumber: r.stageNumber,
    }));

  return {
    type: 'lobby_update',
    onlineCount: players.size,
    queueCount: publicQueue.length,
    openRooms,
  };
}

function broadcastLobby(): void {
  const snap = getLobbySnapshot();
  for (const p of players.values()) {
    if (!p.roomCode) {
      safeSend(p.ws, snap);
    }
  }
}

function removeFromQueue(playerId: string): void {
  const idx = publicQueue.indexOf(playerId);
  if (idx !== -1) publicQueue.splice(idx, 1);
}

function leaveCurrentRoom(player: OnlinePlayer): void {
  removeFromQueue(player.id);
  if (!player.roomCode) return;
  const room = rooms.get(player.roomCode);
  player.roomCode = null;
  player.slot = null;
  if (!room) return;

  const opponent = room.p1?.id === player.id ? room.p2 : room.p1;
  if (opponent) {
    opponent.roomCode = null;
    opponent.slot = null;
    safeSend(opponent.ws, {
      type: 'opponent_left',
      message: `${player.name} left the ring.`,
    });
  }
  rooms.delete(room.code);
  broadcastLobby();
}

function startRoomMatch(room: ArenaRoom): void {
  if (!room.p1 || !room.p2) return;
  const p1Info = {
    name: room.p1.name,
    photoUrl: room.p1.photoUrl,
    robotId: room.p1.robotId,
  };
  const p2Info = {
    name: room.p2.name,
    photoUrl: room.p2.photoUrl,
    robotId: room.p2.robotId,
  };

  safeSend(room.p1.ws, {
    type: 'match_start',
    roomCode: room.code,
    stageNumber: room.stageNumber,
    localSlot: 1,
    p1: p1Info,
    p2: p2Info,
  });

  safeSend(room.p2.ws, {
    type: 'match_start',
    roomCode: room.code,
    stageNumber: room.stageNumber,
    localSlot: 2,
    p1: p1Info,
    p2: p2Info,
  });
  broadcastLobby();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlinePlayers: players.size, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const player: OnlinePlayer = {
      id,
      ws,
      name: 'IRON FIGHTER',
      photoUrl: '',
      robotId: 'steel-brawler',
      roomCode: null,
      slot: null,
    };
    players.set(id, player);
    safeSend(ws, { ...getLobbySnapshot(), type: 'welcome', playerId: id });
    broadcastLobby();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'register') {
          player.name = String(msg.name || 'IRON FIGHTER').trim().slice(0, 28) || 'IRON FIGHTER';
          player.photoUrl = typeof msg.photoUrl === 'string' ? msg.photoUrl.slice(0, 512) : '';
          player.robotId = String(msg.robotId || 'steel-brawler').slice(0, 40);
          safeSend(ws, getLobbySnapshot());
          return;
        }

        if (msg.type === 'quick_match') {
          leaveCurrentRoom(player);
          // Try matching with another waiting player
          while (publicQueue.length > 0) {
            const otherId = publicQueue.shift()!;
            const other = players.get(otherId);
            if (other && other.id !== player.id && !other.roomCode && other.ws.readyState === WebSocket.OPEN) {
              const code = generateRoomCode();
              const stageNumber = Math.floor(Math.random() * 10) + 1;
              const room: ArenaRoom = {
                code,
                isPublic: true,
                stageNumber,
                p1: other,
                p2: player,
                createdAt: Date.now(),
              };
              rooms.set(code, room);
              other.roomCode = code;
              other.slot = 1;
              player.roomCode = code;
              player.slot = 2;
              startRoomMatch(room);
              return;
            }
          }
          // Otherwise join queue and also create an open public room so others see it
          publicQueue.push(player.id);
          safeSend(ws, { type: 'queue_joined', queueCount: publicQueue.length });
          broadcastLobby();
          return;
        }

        if (msg.type === 'create_room') {
          leaveCurrentRoom(player);
          const code = generateRoomCode();
          const stageNumber = Math.max(1, Math.min(10, Number(msg.stageNumber) || 1));
          const room: ArenaRoom = {
            code,
            isPublic: msg.isPublic !== false,
            stageNumber,
            p1: player,
            p2: null,
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          player.roomCode = code;
          player.slot = 1;
          safeSend(ws, {
            type: 'room_created',
            roomCode: code,
            stageNumber,
            isPublic: room.isPublic,
          });
          broadcastLobby();
          return;
        }

        if (msg.type === 'join_room') {
          const code = String(msg.roomCode || '').trim().toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            safeSend(ws, { type: 'room_error', message: `Room ${code} not found.` });
            return;
          }
          if (room.p2 || room.p1?.id === player.id) {
            safeSend(ws, { type: 'room_error', message: `Room ${code} is already full.` });
            return;
          }
          leaveCurrentRoom(player);
          room.p2 = player;
          player.roomCode = code;
          player.slot = 2;
          startRoomMatch(room);
          return;
        }

        if (msg.type === 'leave_room') {
          leaveCurrentRoom(player);
          safeSend(ws, getLobbySnapshot());
          return;
        }

        if (msg.type === 'combat_packet' && player.roomCode) {
          const room = rooms.get(player.roomCode);
          if (!room) return;
          const target = room.p1?.id === player.id ? room.p2 : room.p1;
          if (target) {
            safeSend(target.ws, {
              type: 'combat_packet',
              packet: msg.packet,
            });
          }
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(player);
      players.delete(id);
      broadcastLobby();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`IRON RUMBLE 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
