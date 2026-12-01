/**
 * Model: OTP quên mật khẩu
 * Lưu hash OTP + thời gian hết hạn, không lưu OTP thô.
 */
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const PasswordResetToken = sequelize.define(
  'PasswordResetToken',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    // Lưu hash của OTP, không bao giờ lưu OTP gốc
    tokenHash: { type: DataTypes.STRING(255), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    // Đánh dấu đã dùng để tránh replay attack
    used: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'password_reset_tokens', timestamps: false }
)

export default PasswordResetToken
