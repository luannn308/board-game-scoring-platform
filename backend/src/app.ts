import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import rateLimit from 'express-rate-limit';
import v1Routes from './routes/v1';
import { preventNoSqlInjection } from './middlewares/sanitize.middleware';

const app: Application = express();

// Trust reverse proxy (needed for req.ip to fetch the real client IP behind proxy)
app.set('trust proxy', 1);

// Rate limiter bảo vệ toàn bộ API (tối đa 150 requests / phút / IP)
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút.',
  },
});

// Rate limiter nghiêm ngặt cho Auth (tối đa 15 requests / phút / IP chống brute-force)
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Quá nhiều lần thử xác thực. Vui lòng thử lại sau ít phút.',
  },
});

// Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(preventNoSqlInjection);
app.use(morgan('dev'));

// Áp dụng Rate Limit
app.use('/api/', globalLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/forgot-password', authLimiter);

// Serve static files
app.use('/public', express.static(path.join(__dirname, '../public')));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).send('OK');
});

app.get('/api/v1/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK', message: 'Board Game Scoring API is running.' });
});

// API Routes
app.use('/api/v1', v1Routes);

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

export default app;
