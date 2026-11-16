import { Op } from 'sequelize'
import dayjs from 'dayjs'
import { Doctor, User, Specialty, WorkShift, Appointment } from '../models/index.js'
import { buildSlots, slotKey } from '../utils/slots.js'

const hhmm = (t) => String(t).slice(0, 5)

const genCode = () =>
  `LH${dayjs().format('YYMMDD')}${Math.random().toString(36).slice(2, 6).toUpperCase()}`

const listInclude = [
  { model: User, as: 'patient', attributes: ['id', 'fullName', 'email', 'phone'] },
  {
    model: Doctor,
    as: 'doctor',
    attributes: ['id', 'degree'],
    include: [
      { model: User, as: 'user', attributes: ['fullName'] },
      { model: Specialty, as: 'specialty', attributes: ['name'] },
    ],
  },
]

// ============ DÙNG CHUNG (bệnh nhân, sau này Flutter) ============

// GET /api/appointments/slots?doctorId=&date=YYYY-MM-DD
export const getAvailableSlots = async (req, res) => {
  const { doctorId, date } = req.query

  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const shifts = await WorkShift.findAll({
    where: { doctorId, workDate: date, status: 'approved' },
    order: [['startTime', 'ASC']],
  })

  const booked = await Appointment.findAll({
    where: { doctorId, appointmentDate: date, status: { [Op.in]: ['pending', 'confirmed'] } },
    attributes: ['startTime'],
  })
  const bookedSet = new Set(booked.map((b) => hhmm(b.startTime)))

  const now = dayjs()
  const slots = shifts.flatMap((sh) =>
    buildSlots(sh.startTime, sh.endTime, sh.slotMinutes).map((s) => ({
      ...s,
      shiftId: sh.id,
      available:
        !bookedSet.has(s.startTime) && dayjs(`${date} ${s.startTime}`).isAfter(now),
    }))
  )

  res.json({ date, fee: doctor.consultationFee, slots })
}

// POST /api/appointments  { doctorId, date, startTime, reason }   (role user)
export const createAppointment = async (req, res) => {
  const { doctorId, date, startTime, reason } = req.body

  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  // Khung giờ phải nằm trong một ca đã duyệt
  const shifts = await WorkShift.findAll({ where: { doctorId, workDate: date, status: 'approved' } })
  let found = null
  for (const sh of shifts) {
    const slot = buildSlots(sh.startTime, sh.endTime, sh.slotMinutes).find(
      (s) => s.startTime === hhmm(startTime)
    )
    if (slot) { found = { shift: sh, slot }; break }
  }
  if (!found) return res.status(400).json({ message: 'Khung giờ không hợp lệ hoặc bác sĩ không làm việc' })

  if (!dayjs(`${date} ${found.slot.startTime}`).isAfter(dayjs())) {
    return res.status(400).json({ message: 'Khung giờ này đã qua' })
  }

  try {
    const item = await Appointment.create({
      code: genCode(),
      patientId: req.user.id,
      doctorId,
      shiftId: found.shift.id,
      appointmentDate: date,
      startTime: found.slot.startTime,
      endTime: found.slot.endTime,
      reason,
      fee: doctor.consultationFee,
      activeSlotKey: slotKey(doctorId, date, found.slot.startTime),
    })
    res.status(201).json({ message: 'Đặt lịch thành công, chờ bác sĩ xác nhận', item })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Khung giờ này vừa có người đặt, vui lòng chọn giờ khác' })
    }
    throw err
  }
}

// GET /api/appointments/mine
export const myAppointments = async (req, res) => {
  const items = await Appointment.findAll({
    where: { patientId: req.user.id },
    include: listInclude,
    order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']],
  })
  res.json({ items })
}

// PATCH /api/appointments/:id/cancel   (bệnh nhân tự hủy)
export const patientCancel = async (req, res) => {
  const ap = await Appointment.findOne({ where: { id: req.params.id, patientId: req.user.id } })
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })
  return doCancel(ap, req.body.reason, res)
}

// ============ BÁC SĨ ============

// GET /api/doctor/appointments?status=&date=
export const doctorAppointments = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  const where = { doctorId: doctor.id }
  if (req.query.status) where.status = req.query.status
  if (req.query.date) where.appointmentDate = req.query.date

  const items = await Appointment.findAll({
    where,
    include: listInclude,
    order: [['appointmentDate', 'ASC'], ['startTime', 'ASC']],
  })
  res.json({ items })
}

// PATCH /api/doctor/appointments/:id/status  { status: confirmed|completed|no_show|cancelled, note?, reason? }
export const doctorUpdateStatus = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  const ap = doctor && (await Appointment.findOne({ where: { id: req.params.id, doctorId: doctor.id } }))
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })

  const { status, note, reason } = req.body
  if (status === 'cancelled') return doCancel(ap, reason, res)

  const allowed = {
    confirmed: ['pending'],
    completed: ['confirmed'],
    no_show: ['confirmed'],
  }
  if (!allowed[status]?.includes(ap.status)) {
    return res.status(400).json({ message: 'Không thể chuyển sang trạng thái này' })
  }

  await ap.update({
    status,
    ...(note !== undefined && { doctorNote: note }),
    // completed / no_show: nhả khung giờ không cần thiết, giữ key để không đặt lại giờ đã qua
  })
  res.json({ message: 'Đã cập nhật lịch hẹn', item: ap })
}

// ============ ADMIN ============

// GET /api/admin/appointments?status=&date=&doctorId=&search=&page=
export const adminAppointments = async (req, res) => {
  const { status, date, doctorId, search } = req.query
  const page = Math.max(Number(req.query.page) || 1, 1)
  const limit = 10

  const where = {}
  if (status) where.status = status
  if (date) where.appointmentDate = date
  if (doctorId) where.doctorId = doctorId
  if (search?.trim()) where.code = { [Op.like]: `%${search.trim()}%` }

  const { rows, count } = await Appointment.findAndCountAll({
    where,
    include: listInclude,
    order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  })
  res.json({ items: rows, total: count, page, totalPages: Math.ceil(count / limit) || 1 })
}

// PATCH /api/admin/appointments/:id/cancel  { reason }
export const adminCancel = async (req, res) => {
  const ap = await Appointment.findByPk(req.params.id)
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })
  return doCancel(ap, req.body.reason, res)
}

// ============ HỦY (dùng chung) ============
async function doCancel(ap, reason, res) {
  if (!['pending', 'confirmed'].includes(ap.status)) {
    return res.status(400).json({ message: 'Lịch hẹn này không thể hủy' })
  }
  await ap.update({
    status: 'cancelled',
    cancelReason: reason?.trim() || null,
    activeSlotKey: null, // nhả khung giờ để người khác đặt
  })
  return res.json({ message: 'Đã hủy lịch hẹn' })
}