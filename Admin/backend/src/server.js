import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { connectDB, sequelize } from './config/data.js'
import './models/index.js'
import authRoute from './routes/authRoute.js'
import adminAuthRoute from './routes/adminAuthRoute.js'
import adminDashboardRoute from './routes/adminDashboardRoute.js'
import specialtyRoute from './routes/specialtyRoute.js'
import doctorAdminRoute from './routes/doctorAdminRoute.js'
import doctorSelfRoute from './routes/doctorSelfRoute.js'
import patientAdminRoute from './routes/patientAdminRoute.js'
import { doctorShiftRouter, adminShiftRouter } from './routes/shiftRoute.js'
import { patientRouter, doctorApptRouter, adminApptRouter } from './routes/appointmentRoute.js'
import { specialtyPublicRouter, doctorPublicRouter } from './routes/publicRoute.js'
import profileRoute from './routes/profileRoute.js'
import notificationRoute from './routes/notificationRoute.js'
import aiRoute from './routes/aiRoute.js'
import { startReminderCrons } from './utils/cron.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000
const authRateLimitMax = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 100)

if (!Number.isSafeInteger(authRateLimitMax) || authRateLimitMax < 1) {
  throw new Error('AUTH_RATE_LIMIT_MAX must be a positive integer')
}

// ─── Bảo mật cơ bản ─────────────────────────
app.use(helmet())

// CORS: cho phép nguồn từ .env (CORS_ORIGIN), mặc định mở để dev dễ test
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : true // true = mọi origin (chỉ dùng lúc dev)
app.use(cors({ origin: allowedOrigins, credentials: true }))

// Rate limit cho các endpoint nhạy cảm
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Quá nhiều yêu cầu, vui lòng thử lại sau 15 phút' },
})

app.use(express.json())

// ─── Routes admin / bác sĩ (không đổi) ─────
app.use('/api/admin/specialties', specialtyRoute)
app.use('/api/admin/dashboard', adminDashboardRoute)
app.use('/api/admin/doctors', doctorAdminRoute)
app.use('/api/doctor/shifts', doctorShiftRouter)
app.use('/api/admin/shifts', adminShiftRouter)
app.use('/api/doctor', doctorSelfRoute)
app.use('/api/admin/patients', patientAdminRoute)
app.use('/api/appointments', patientRouter)
app.use('/api/doctor/appointments', doctorApptRouter)
app.use('/api/admin/appointments', adminApptRouter)

// ─── Routes auth (áp rate limit) ────────────
app.use('/api/auth', authLimiter, authRoute)             // Flutter (user)
app.use('/api/admin/auth', authLimiter, adminAuthRoute)   // Web admin

// ─── Routes công khai bệnh nhân (Nhóm 1) ────
app.use('/api/specialties', specialtyPublicRouter)
app.use('/api/doctors', doctorPublicRouter)

// ─── Hồ sơ người thân (Nhóm 3) ──────────────
app.use('/api/profiles', profileRoute)

// ─── Thông báo (Nhóm 5) ─────────────────────
app.use('/api/notifications', notificationRoute)
app.use('/api/ai', aiRoute)

app.use((req, res) => {
  res.status(404).json({ message: 'Không tìm thấy đường dẫn' })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ message: err.message || 'Lỗi server' })
})

async function start() {
  await connectDB()
  if (process.env.DB_SYNC_ALTER === 'true') {
    await sequelize.sync({ alter: true })
    console.warn('DB_SYNC_ALTER=true: Sequelize đã được cho phép chỉnh sửa schema.')
  } else {
    console.log('Bỏ qua tự động chỉnh sửa schema; cơ sở dữ liệu được giữ nguyên.')
  }

  // Khởi động cron nhắc lịch hẹn (Nhóm 5)
  startReminderCrons()

  app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`)
  })
}

start()