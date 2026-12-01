/**
 * Model: Đánh giá lịch hẹn
 */
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const Review = sequelize.define(
  'Review',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    // Mỗi lịch hẹn chỉ được đánh giá 1 lần
    appointmentId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, unique: true },
    patientId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    doctorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    rating: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false }, // 1-5
    comment: { type: DataTypes.STRING(1000), allowNull: true },
    // Admin có thể ẩn review vi phạm
    isHidden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'reviews', timestamps: true }
)

export default Review
