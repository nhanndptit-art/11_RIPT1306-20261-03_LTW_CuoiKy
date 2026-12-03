// File: backend/server.js
import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import apiRoutes from './routes/apiRoutes.js';
import { startGachaLogCleanupJob } from './jobs/gachaLogCleanup.js';
import { authenticateSocketToken } from './middleware/authMiddleware.js';

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;
const defaultFrontendOrigins = ['https://btl-ltw-ck-frontend.onrender.com'];
if (process.env.NODE_ENV !== 'production') {
  defaultFrontendOrigins.push('http://localhost:5173');
}
const configuredFrontendOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const frontendOrigins = [...new Set([...defaultFrontendOrigins, ...configuredFrontendOrigins])];
const io = new Server(httpServer, {
  cors: {
    origin: frontendOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.use(async (socket, next) => {
  try {
    const user = await authenticateSocketToken(socket.handshake.auth?.token);
    socket.data.user = user;
    next();
  } catch {
    next(new Error('Authentication failed.'));
  }
});

app.set('io', io);

app.use(
  cors({
    origin: frontendOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  })
);

app.use(express.json());
app.use(
  '/uploads/cards',
  express.static(fileURLToPath(new URL('./uploads/cards/', import.meta.url)), {
    fallthrough: false,
    index: false,
    maxAge: '1d',
  })
);
app.use(
  '/uploads/banners',
  express.static(fileURLToPath(new URL('./uploads/banners/', import.meta.url)), {
    fallthrough: false,
    index: false,
    maxAge: '1d',
  })
);

// Route kiểm tra nhanh trạng thái kết nối
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ONLINE', message: 'Backend đã kết nối thành công!' });
});

app.use('/api', apiRoutes);

startGachaLogCleanupJob();

httpServer.listen(PORT, () => {
  console.log(`[NEURAL SERVER] Đang lắng nghe trên cổng ${PORT}`);
});