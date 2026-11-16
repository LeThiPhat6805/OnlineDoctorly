import { DataTypes } from 'sequelize'
import { sequelize } from '../config/data.js'

const Doctor = sequelize.define(
  'Doctor',
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Khóa ngoại tới users (khai báo quan hệ ở models/index.js)
    userId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      unique: true,
    },
    specialtyId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true, // bác sĩ mới đăng ký chưa chọn chuyên khoa
    },
    degree: {
      type: DataTypes.STRING(100), // ThS.BS, TS.BS, BSCKI...
      allowNull: true,
    },
    experienceYears: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    bio: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    consultationFee: {
      type: DataTypes.DECIMAL(10, 0),
      allowNull: false,
      defaultValue: 0,
    },
    clinicAddress: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    licenseNumber: {
      type: DataTypes.STRING(50), // số chứng chỉ hành nghề, admin dùng để xác minh
      allowNull: true,
    },
    // Admin duyệt hồ sơ trước khi bệnh nhân thấy bác sĩ
    approvalStatus: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      allowNull: false,
      defaultValue: 'pending',
    },
    rejectReason: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    ratingAvg: {
      type: DataTypes.DECIMAL(2, 1),
      allowNull: false,
      defaultValue: 0,
    },
    ratingCount: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
  },
  { tableName: 'doctors', timestamps: true }
)

export default Doctor