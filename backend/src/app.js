import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { prisma } from './db.js';
import { ownerOnly, requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import productRoutes, { getProductImage } from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import settingRoutes from './routes/settings.js';
import transactionRoutes from './routes/transactions.js';
import cashRoutes from './routes/cashEntries.js';
import reportRoutes from './routes/reports.js';
import exportRoutes from './routes/exports.js';
import aiRoutes from './routes/ai.js';
import userRoutes from './routes/users.js';
import whatsappRoutes from './routes/whatsapp.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, credentials: true, exposedHeaders: ['Content-Disposition'] }));
  // Simpan body mentah untuk verifikasi signature webhook WhatsApp (X-Hub-Signature-256).
  // 1mb: endpoint foto menu menerima data URL base64 (maks 500 KB gambar).
  // Endpoint lain tetap divalidasi ketat per-field, jadi ruang ekstra ini tidak
  // menambah data yang bisa masuk.
  app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));

  app.get('/', (_req, res) => res.json({ name: 'Coffee Service API', version: 'v1', docs: '/api/v1/health' }));
  app.get('/api/v1/health', async (_req, res) => {
    let db = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'down';
    }
    res.status(db === 'ok' ? 200 : 503).json({ status: db === 'ok' ? 'success' : 'error', data: { api: 'ok', db, time: new Date().toISOString() } });
  });

  // Webhook WhatsApp: tanpa JWT (diverifikasi lewat signature Meta).
  app.use('/webhook', whatsappRoutes);

  const v1 = express.Router();
  v1.use('/auth', authRoutes);
  // Foto menu harus bisa dimuat <img src>, yang tidak bisa mengirim header
  // Authorization. Karena itu rutenya dipasang sebelum middleware auth.
  v1.get('/products/:id/image', ...getProductImage);
  v1.use('/products', requireAuth, productRoutes);
  v1.use('/categories', requireAuth, categoryRoutes);
  v1.use('/settings', requireAuth, settingRoutes);
  v1.use('/transactions', requireAuth, transactionRoutes);
  v1.use('/cash-entries', requireAuth, cashRoutes);
  v1.use('/reports', requireAuth, reportRoutes);
  v1.use('/exports', requireAuth, ownerOnly, exportRoutes);
  v1.use('/ai', requireAuth, aiRoutes);
  v1.use('/users', requireAuth, ownerOnly, userRoutes);
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
