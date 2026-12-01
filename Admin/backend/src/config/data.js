import dotenv from 'dotenv'
import { Sequelize } from 'sequelize'

dotenv.config()

const {
  DB_HOST = 'localhost',
  DB_PORT = 3306,
  DB_USER = 'root',
  DB_PASSWORD = '',
  DB_NAME = 'doctorly',
} = process.env

export const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
  host: DB_HOST,
  port: Number(DB_PORT),
  dialect: 'mysql',
  logging: false,
  timezone: '+07:00',
  define: { underscored: true },
})

export async function connectDB() {
  try {
    await sequelize.authenticate()
    console.log(`Đã kết nối database thành công: ${DB_HOST}:${DB_PORT}/${DB_NAME}`)
  } catch (error) {
    console.error('Kết nối database thất bại:', error.message)
    process.exit(1)
  }
}