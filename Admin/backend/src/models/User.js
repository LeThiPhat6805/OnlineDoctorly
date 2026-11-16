import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    fullName: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
      set(value) {
        // Luôn lưu email chữ thường để không bị trùng A@gmail.com / a@gmail.com
        this.setDataValue('email', String(value).trim().toLowerCase())
      },
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
      unique: true,
    },
    passwordHash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    role: {
        type: DataTypes.ENUM('user',  'doctor', 'admin'),
        allowNull: false,
        defaultValue: 'user',
    },
    gender: {
      type: DataTypes.ENUM('male', 'female', 'other'),
      allowNull: true,
    },
    dateOfBirth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    address: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    avatarUrl: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'locked'),
      allowNull: false,
      defaultValue: 'active',
    },
  },
  {
    tableName: 'users',
    timestamps: true, // tự thêm created_at, updated_at
  }
)

// Không bao giờ trả passwordHash ra ngoài API
User.prototype.toSafeJSON = function () {
  const { passwordHash, ...safe } = this.toJSON()
  return safe
}

export default User