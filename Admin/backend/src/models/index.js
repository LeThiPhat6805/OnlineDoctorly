import User from './User.js'
import Specialty from './Specialty.js'
import Doctor from './Doctor.js'
import WorkShift from './WorkShift.js'
import Appointment from './Appointment.js'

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

export { User, Specialty, Doctor, WorkShift, Appointment }
