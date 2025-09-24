import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server as IOServer } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import Datastore from 'nedb-promises';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const DB_DIR = path.join(__dirname, 'db');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR);

// NeDB databases (file-based)
const usersDB = Datastore.create({ filename: path.join(DB_DIR,'users.db'), autoload: true });
const pollsDB = Datastore.create({ filename: path.join(DB_DIR,'polls.db'), autoload: true });
const messagesDB = Datastore.create({ filename: path.join(DB_DIR,'messages.db'), autoload: true });

const SECRET = process.env.JWT_SECRET || 'supersecret_demo_change_me';
const OPENF1_BASE = process.env.OPENF1_BASE || 'https://api.openf1.org/v1';
const OPENF1_TOKEN = process.env.OPENF1_TOKEN || null;

// Helper to call OpenF1 with optional auth
async function openf1(endpointWithQuery){
  const url = `${OPENF1_BASE}${endpointWithQuery}`;
  const headers = OPENF1_TOKEN ? { 'Authorization': `Bearer ${OPENF1_TOKEN}` } : {};
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`OpenF1 ${res.status}`);
  return await res.json();
}

// Sample race (for home page)
const race = {
  id: 'race-demo-1',
  name: 'Communite HYD Screening (Demo)',
  track: 'Buddh International Circuit',
  date: '2025-11-15'
};

// ---------- AUTH ----------
async function createUser(username, password) {
  const existing = await usersDB.findOne({ username });
  if (existing) throw new Error('User exists');
  const hash = bcrypt.hashSync(password, 8);
  const user = { _id: uuidv4(), username, passwordHash: hash, createdAt: new Date() };
  await usersDB.insert(user);
  return { _id: user._id, username: user.username };
}
async function authenticate(username, password) {
  const user = await usersDB.findOne({ username });
  if (!user) throw new Error('Invalid credentials');
  const ok = bcrypt.compareSync(password, user.passwordHash);
  if (!ok) throw new Error('Invalid credentials');
  const token = jwt.sign({ sub: user._id, username: user.username }, SECRET, { expiresIn: '7d' });
  return { token, user: { _id: user._id, username: user.username } };
}
function authMiddleware(req, res, next) {
  const h = req.headers.authorization;
  if (!h) return res.status(401).json({ error: 'Missing auth' });
  const parts = h.split(' ');
  if (parts.length !== 2) return res.status(401).json({ error: 'Invalid auth' });
  const token = parts[1];
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ---------- API ----------
// Public
app.get('/api/race', (req, res) => res.json(race));

// OpenF1 proxies (basic)
// latest meeting sessions
app.get('/api/openf1/sessions/latest', async (req, res) => {
  try {
    const sessions = await openf1('/sessions?meeting_key=latest');
    res.json(sessions);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// drivers for a session
app.get('/api/openf1/drivers', async (req, res) => {
  try {
    const { session_key='latest' } = req.query;
    const data = await openf1(`/drivers?session_key=${encodeURIComponent(session_key)}`);
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// position stream (polled)
app.get('/api/openf1/position', async (req, res) => {
  try {
    const { session_key='latest' } = req.query;
    const data = await openf1(`/position?session_key=${encodeURIComponent(session_key)}`);
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// simple stats (compose from OpenF1 drivers endpoint)
app.get('/api/stats', async (req, res) => {
  try {
    const drivers = await openf1('/drivers?session_key=latest');
    // map basic info
    const mapped = drivers.map(d => ({
      id: d.driver_number,
      name: d.full_name || d.broadcast_name,
      team: d.team_name || '—',
      team_colour: d.team_colour || '999999'
    }));
    res.json({ drivers: mapped, source: 'openf1', session_key: 'latest' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Polls + Chat (same as before) ----------
app.get('/api/polls', async (req, res) => {
  const polls = await pollsDB.find({}).sort({ createdAt: -1 });
  res.json(polls);
});
app.post('/api/polls', authMiddleware, async (req, res) => {
  const { title, type, options } = req.body;
  if (!title || !options || !Array.isArray(options)) return res.status(400).json({ error: 'Invalid' });
  const p = { _id: uuidv4(), title, type, options: options.map((o,i)=>({ id: String(i+1), label: o, votes: 0 })), createdAt: new Date() };
  await pollsDB.insert(p);
  io && io.emit('newPoll', p);
  res.json(p);
});
app.post('/api/polls/:id/vote', authMiddleware, async (req, res) => {
  const pollId = req.params.id;
  const { optionId } = req.body;
  const userId = req.user.sub;
  const poll = await pollsDB.findOne({ _id: pollId });
  if (!poll) return res.status(404).json({ error: 'Poll not found' });
  poll.votes = poll.votes || [];
  if (poll.votes.find(v => v.user === userId)) return res.status(400).json({ error: 'Already voted' });
  const opt = poll.options.find(o => o.id === optionId);
  if (!opt) return res.status(400).json({ error: 'Option not found' });
  opt.votes = (opt.votes || 0) + 1;
  poll.votes.push({ user: userId, optionId });
  await pollsDB.update({ _id: pollId }, poll);
  io && io.to(pollId).emit('pollUpdated', poll);
  io && io.emit('pollUpdated', poll);
  res.json(poll);
});

// Auth routes
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
    const user = await createUser(username, password);
    res.json({ user });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const { token, user } = await authenticate(username, password);
    res.json({ token, user });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Serve client build if present
app.use(express.static(path.join(__dirname, '..', 'client', 'build')));
app.get('*', (req,res) => {
  res.sendFile(path.join(__dirname, '..', 'client', 'build', 'index.html'));
});

// ---------- SOCKETS ----------
const server = http.createServer(app);
const io = new IOServer(server, { cors: { origin: '*' } });

function socketVerifyToken(token) {
  try { return jwt.verify(token, SECRET); } catch { return null; }
}

io.on('connection', socket => {
  const token = socket.handshake?.auth?.token || null;
  const user = token ? socketVerifyToken(token) : null;
  socket.user = user;

  socket.on('joinPoll', async ({ pollId }) => {
    socket.join(pollId);
    const msgs = await messagesDB.find({ pollId }).sort({ createdAt: 1 });
    socket.emit('messages', msgs);
    io.to(pollId).emit('system', { text: `${user ? user.username : 'Guest'} joined the poll` });
  });

  socket.on('sendMessage', async ({ pollId, text }) => {
    const msg = { _id: uuidv4(), pollId, user: user ? user.username : 'Guest', text, createdAt: new Date() };
    await messagesDB.insert(msg);
    io.to(pollId).emit('newMessage', msg);
  });
});

// Poll OpenF1 position periodically and broadcast to clients (works for historical; for live, OPENF1_TOKEN recommended)
async function pollPositionsLoop() {
  try {
    const pos = await openf1('/position?session_key=latest');
    // Map to simplified telemetry { id, x, y, driver_number, name, team_colour }
    const drivers = await openf1('/drivers?session_key=latest');
    const byNumber = Object.fromEntries(drivers.map(d => [String(d.driver_number), d]));
    const payload = pos.map(p => ({
      driver_number: p.driver_number,
      x: p.x || p.x_pos || 0,
      y: p.y || p.y_pos || 0,
      name: byNumber[String(p.driver_number)]?.full_name || byNumber[String(p.driver_number)]?.broadcast_name || `#${p.driver_number}`,
      team_colour: byNumber[String(p.driver_number)]?.team_colour || '999999'
    }));
    io.emit('telemetry', { telemetry: payload, ts: Date.now(), source: 'openf1' });
  } catch (e) {
    // silent fail in demo
  } finally {
    setTimeout(pollPositionsLoop, 3000); // poll every 3s
  }
}
pollPositionsLoop();

const PORT = process.env.PORT || 4000;
server.listen(PORT, ()=> console.log('Server listening on', PORT));