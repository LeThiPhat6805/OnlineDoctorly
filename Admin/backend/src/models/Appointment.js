import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const Appointment = sequelize.define(
  'Appointment',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    patientId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    doctorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    shiftId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    // Hồ sơ người thân (nullable để không phá dữ liệu cũ)
    profileId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    appointmentDate: { type: DataTypes.DATEONLY, allowNull: false },
    startTime: { type: DataTypes.TIME, allowNull: false },
    endTime: { type: DataTypes.TIME, allowNull: false },
    status: {
      type: DataTypes.ENUM('pending', 'confirmed', 'completed', 'cancelled', 'no_show'),
      allowNull: false,
      defaultValue: 'pending',
    },
    reason: { type: DataTypes.STRING(500), allowNull: true },
    doctorNote: { type: DataTypes.TEXT, allowNull: true },
    cancelReason: { type: DataTypes.STRING(255), allowNull: true },
    fee: { type: DataTypes.DECIMAL(10, 0), allowNull: false, defaultValue: 0 },
    // Có giá trị khi lịch còn hiệu lực, NULL khi đã hủy -> unique chặn đặt trùng
    activeSlotKey: { type: DataTypes.STRING(64), allowNull: true, unique: true },
  },
  { tableName: 'appointments', timestamps: true }
)

export default Appointment