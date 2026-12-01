/**
 * Model: Giữ chỗ tạm thời (slot hold) - hạn 5 phút
 */
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const SlotHold = sequelize.define(
  'SlotHold',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    patientId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    doctorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    appointmentDate: { type: DataTypes.DATEONLY, allowNull: false },
    startTime: { type: DataTypes.TIME, allowNull: false },
    // Unique cùng cơ chế với activeSlotKey trong appointments
    holdKey: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: 'slot_holds', timestamps: false }
)

export default SlotHold
