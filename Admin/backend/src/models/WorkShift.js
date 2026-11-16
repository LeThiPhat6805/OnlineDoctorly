import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const WorkShift = sequelize.define(
  'WorkShift',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    doctorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    workDate: { type: DataTypes.DATEONLY, allowNull: false },
    startTime: { type: DataTypes.TIME, allowNull: false },
    endTime: { type: DataTypes.TIME, allowNull: false },
    slotMinutes: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 30 },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    },
    reviewedBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    reviewedAt: { type: DataTypes.DATE, allowNull: true },
    rejectReason: { type: DataTypes.STRING(255), allowNull: true },
  },
  { tableName: 'work_shifts', timestamps: true }
)

export default WorkShift