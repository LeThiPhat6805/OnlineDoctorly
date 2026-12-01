/**
 * Model: Hồ sơ người thân của bệnh nhân
 */
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const PatientProfile = sequelize.define(
  'PatientProfile',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    fullName: { type: DataTypes.STRING(100), allowNull: false },
    relationship: {
      type: DataTypes.ENUM('self', 'parent', 'child', 'spouse', 'other'),
      allowNull: false,
      defaultValue: 'self',
    },
    gender: {
      type: DataTypes.ENUM('male', 'female', 'other'),
      allowNull: true,
    },
    dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
    phone: { type: DataTypes.STRING(20), allowNull: true },
    // Chỉ có 1 hồ sơ default cho mỗi user
    isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'patient_profiles', timestamps: true }
)

export default PatientProfile
