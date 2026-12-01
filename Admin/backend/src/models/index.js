import User from './User.js'
import Specialty from './Specialty.js'
import Doctor from './Doctor.js'
import WorkShift from './WorkShift.js'
import Appointment from './Appointment.js'
import PatientProfile from './PatientProfile.js'
import PasswordResetToken from './PasswordResetToken.js'
import SlotHold from './SlotHold.js'
import Notification from './Notification.js'
import Review from './Review.js'

// User 1 - 1 Doctor
User.hasOne(Doctor, { foreignKey: 'userId', as: 'doctorProfile', onDelete: 'CASCADE' })
Doctor.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Specialty 1 - N Doctor
Specialty.hasMany(Doctor, { foreignKey: 'specialtyId', as: 'doctors' })
Doctor.belongsTo(Specialty, { foreignKey: 'specialtyId', as: 'specialty' })

Doctor.hasMany(WorkShift, { foreignKey: 'doctorId', as: 'shifts', onDelete: 'CASCADE' })
WorkShift.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor' })

User.hasMany(Appointment, { foreignKey: 'patientId', as: 'appointments' })
Appointment.belongsTo(User, { foreignKey: 'patientId', as: 'patient' })

Doctor.hasMany(Appointment, { foreignKey: 'doctorId', as: 'appointments' })
Appointment.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor' })

WorkShift.hasMany(Appointment, { foreignKey: 'shiftId', as: 'appointments' })
Appointment.belongsTo(WorkShift, { foreignKey: 'shiftId', as: 'shift' })

// Hồ sơ người thân
User.hasMany(PatientProfile, { foreignKey: 'userId', as: 'profiles', onDelete: 'CASCADE' })
PatientProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Hồ sơ người thân gắn với lịch hẹn (nullable)
PatientProfile.hasMany(Appointment, { foreignKey: 'profileId', as: 'appointments' })
Appointment.belongsTo(PatientProfile, { foreignKey: 'profileId', as: 'profile' })

// OTP quên mật khẩu
User.hasMany(PasswordResetToken, { foreignKey: 'userId', as: 'resetTokens', onDelete: 'CASCADE' })
PasswordResetToken.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Thông báo
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE' })
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Đánh giá
User.hasMany(Review, { foreignKey: 'patientId', as: 'reviews' })
Review.belongsTo(User, { foreignKey: 'patientId', as: 'patient' })
Appointment.hasOne(Review, { foreignKey: 'appointmentId', as: 'review', onDelete: 'CASCADE' })
Review.belongsTo(Appointment, { foreignKey: 'appointmentId', as: 'appointment' })
Doctor.hasMany(Review, { foreignKey: 'doctorId', as: 'reviews' })
Review.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor' })
export {
  User, Specialty, Doctor, WorkShift, Appointment,
  PatientProfile, PasswordResetToken, SlotHold, Notification, Review,
}
