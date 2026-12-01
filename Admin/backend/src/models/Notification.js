/**
 * Model: Thông báo cho bệnh nhân
 */
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const Notification = sequelize.define(
  'Notification',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    type: {
      // appointment_confirmed | appointment_cancelled | appointment_completed
      // appointment_rescheduled | reminder_24h | reminder_2h
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    title: { type: DataTypes.STRING(150), allowNull: false },
    content: { type: DataTypes.STRING(500), allowNull: false },
    isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Liên kết lịch hẹn (nullable để có thể dùng cho thông báo khác)
    appointmentId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  },
  { tableName: 'notifications', timestamps: true, updatedAt: false }
)

export default Notification
