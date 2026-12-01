import { Op } from 'sequelize'
import { Appointment, SlotHold } from '../models/index.js'

const hhmm = (time) => String(time).slice(0, 5)

export async function getBusySlotsByDate(doctorId, from, to) {
  const [appointments, holds] = await Promise.all([
    Appointment.findAll({
      where: {
        doctorId,
        appointmentDate: { [Op.between]: [from, to] },
        status: { [Op.in]: ['pending', 'confirmed'] },
      },
      attributes: ['appointmentDate', 'startTime'],
    }),
    SlotHold.findAll({
      where: {
        doctorId,
        appointmentDate: { [Op.between]: [from, to] },
        expiresAt: { [Op.gt]: new Date() },
      },
      attributes: ['appointmentDate', 'startTime'],
    }),
  ])

  const busyByDate = new Map()
  for (const item of [...appointments, ...holds]) {
    const date = String(item.appointmentDate).slice(0, 10)
    if (!busyByDate.has(date)) busyByDate.set(date, new Set())
    busyByDate.get(date).add(hhmm(item.startTime))
  }
  return busyByDate
}

export async function getBusySet(doctorId, date) {
  const busyByDate = await getBusySlotsByDate(doctorId, date, date)
  return busyByDate.get(date) ?? new Set()
}
