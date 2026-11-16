import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import { connectDB, sequelize } from './config/data.js'
import './models/index.js'
import authRoute from './routes/authRoute.js'
import adminAuthRoute from './routes/adminAuthRoute.js'
import specialtyRoute from './routes/specialtyRoute.js'
import doctorAdminRoute from './routes/doctorAdminRoute.js'
import doctorSelfRoute from './routes/doctorSelfRoute.js'
import patientAdminRoute from './routes/patientAdminRoute.js'
import { doctorShiftRouter, adminShiftRouter } from './routes/shiftRoute.js'
import { patientRouter, doctorApptRouter, adminApptRouter } from './routes/appointmentRoute.js'




dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use('/api/admin/specialties', specialtyRoute)
app.use('/api/admin/doctors', doctorAdminRoute)
app.use('/api/doctor/shifts', doctorShiftRouter)
app.use('/api/admin/shifts', adminShiftRouter)
app.use('/api/doctor', doctorSelfRoute)
app.use('/api/admin/patients', patientAdminRoute)
app.use('/api/appointments', patientRouter)
app.use('/api/doctor/appointments', doctorApptRouter)   
app.use('/api/admin/appointments', adminApptRouter)

app.use('/api/auth', authRoute)            // Flutter (user)
app.use('/api/admin/auth', adminAuthRoute) // Web admin

app.use((req, res) => {
  res.status(404).json({ message: 'Không tìm thấy đường dẫn' })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ message: err.message || 'Lỗi server' })
})

async function start() {
  await connectDB()
  await sequelize.sync()
  console.log('Đã đồng bộ bảng dữ liệu')

  app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`)
  })
}

start()