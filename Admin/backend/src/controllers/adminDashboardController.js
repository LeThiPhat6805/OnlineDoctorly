import { Appointment, Doctor, Specialty, User, WorkShift } from '../models/index.js'

export const getAdminDashboard = async (_req, res) => {
  const [
    doctorCount,
    pendingDoctorCount,
    patientCount,
    specialtyCount,
    pendingShiftCount,
    appointmentCount,
    pendingAppointmentCount,
    recentAppointments,
  ] = await Promise.all([
    Doctor.count(),
    Doctor.count({ where: { approvalStatus: 'pending' } }),
    User.count({ where: { role: 'user' } }),
    Specialty.count(),
    WorkShift.count({ where: { status: 'pending' } }),
    Appointment.count(),
    Appointment.count({ where: { status: 'pending' } }),
    Appointment.findAll({
      attributes: ['id', 'code', 'appointmentDate', 'startTime', 'status', 'fee'],
      include: [
        { model: User, as: 'patient', attributes: ['id', 'fullName'] },
        {
          model: Doctor,
          as: 'doctor',
          attributes: ['id', 'degree'],
          include: [{ model: User, as: 'user', attributes: ['fullName'] }],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit: 8,
    }),
  ])

  res.json({
    stats: {
      doctorCount,
      pendingDoctorCount,
      patientCount,
      specialtyCount,
      pendingShiftCount,
      appointmentCount,
      pendingAppointmentCount,
    },
    recentAppointments,
  })
}
