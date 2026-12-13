import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import bookRoutes from './routes/books.js';
import annotationRoutes from './routes/annotations.js';
import messageRoutes from './routes/messages.js';
import presenceRoutes from './routes/presence.js';
import dictionaryRoutes from './routes/dictionary.js';
import exportRoutes from './routes/export.js';
import { optionalAuth } from './middleware/auth.js';
import { requireBookAccess } from './middleware/bookAccess.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Always read .env from the app folder, whatever directory Passenger starts us in
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// A crash on shared hosting just means a cold restart; log why instead of dying silently
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err));

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

// Passenger / Plesk sit behind a proxy; without this every visitor shares one IP
app.set('trust proxy', 1);

// Security & parsing
app.use(helmet({ contentSecurityPolicy: false }));
// The app is ~2 MB of JS/WASM; gzip makes the first load far faster on a shared host.
// Event streams must not be buffered by the compressor.
app.use(compression({
  filter: (req, res) =>
    !String(res.getHeader('Content-Type') || '').includes('text/event-stream') &&
    compression.filter(req, res)
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN || true,
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting. Each open reader polls several times a minute, so the general
// limit is generous; sign-in gets its own strict one.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3000,
  message: { error: 'Too many requests, please slow down' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many sign-in attempts, try again later' }
});
app.use('/api/', limiter);
app.use(['/api/auth/login', '/api/auth/register'], authLimiter);

// Every /api/books/:id/... request must be allowed to see that book
app.use('/api/books/:id', optionalAuth, requireBookAccess);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/books', annotationRoutes);
app.use('/api/books', messageRoutes);
app.use('/api/books', presenceRoutes);
app.use('/api/dictionary', dictionaryRoutes);
app.use('/api/books', exportRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Unknown API paths must not fall through to index.html
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Serve frontend static files in production
const distPath = path.join(__dirname, '..', 'dist');
// Vite file names contain a content hash, so they can be cached for a year;
// index.html must always be re-checked so new deploys show up.
app.use(express.static(distPath, {
  index: false,
  setHeaders: (res, file) => {
    if (file.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'Not found' });
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.status < 500 ? err.message : 'Internal server error'
  });
});

// Under Passenger the port is replaced by its own socket, so this works there too
app.listen(PORT, () => {
  console.log(`Reading Together server running on port ${PORT}`);
});
