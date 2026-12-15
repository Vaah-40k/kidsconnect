import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { sequelize } from './models/index.js';
import { seed } from './seed.js';
import authRoutes from './routes/auth.js';
import childRoutes from './routes/children.js';
import clubRoutes from './routes/clubs.js';
import enrollmentRoutes from './routes/enrollments.js';
import reviewRoutes from './routes/reviews.js';
import notificationRoutes from './routes/notifications.js';
import { migrateSchema } from './migrate.js';
import path from 'path';
import { fileURLToPath } from 'url';
dotenv.config();

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads'), {
  maxAge: '30d',
  immutable: true,
  etag: true,
  lastModified: true
}));
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: { directives: { frameSrc: ["'self'", 'https://www.openstreetmap.org'] } }
}));
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
app.get('/api/health', (req,res) => res.json({ status:'ok', service:'KidsConnect API' }));
app.use('/api/auth', authRoutes);
app.use('/api/children', childRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || (err.name === 'MulterError' ? 400 : 500)).json({ message: err.name === 'SequelizeValidationError' ? err.errors.map(x => x.message).join(', ') : (err.message?.includes('изображение') || err.name === 'MulterError' ? err.message : (err.status ? err.message : 'Внутренняя ошибка сервера')) });
});
const port = Number(process.env.PORT || 40000);
try {
  await sequelize.authenticate();
  await sequelize.sync();
  await migrateSchema();
  await seed();
  app.listen(port, () => console.log(`KidsConnect API: http://localhost:${port}`));
} catch (error) {
  console.error('Не удалось запустить сервер. Проверьте настройки MySQL в server/.env', error.message);
  process.exit(1);
}
