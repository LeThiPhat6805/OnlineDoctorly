/**
 * appointmentController.js — toàn bộ logic lịch hẹn
 * Nhóm 4: slot hold, reschedule, mine có filter
 * Nhóm 5: review, cập nhật rating bác sĩ
 * Nhóm 6: ẩn doctorNote với bệnh nhân khi chưa completed
 */
import { Op } from 'sequelize'
import dayjs from 'dayjs'
import { sequelize } from '../config/data.js'
import { Doctor, User, Specialty, WorkShift, Appointment, PatientProfile, SlotHold, Review } from '../models/index.js'
import { buildSlots, slotKey } from '../utils/slots.js'
import { getBusySet } from '../utils/availability.js'
import { createNotification, notifyConfirmed, notifyCancelled, notifyCompleted, notifyRescheduled } from '../utils/notify.js'

const hhmm = (t) => String(t).slice(0, 5)

const genCode = () =>
  `LH${dayjs().format('YYMMDD')}${Math.random().toString(36).slice(2, 6).toUpperCase()}`

// Include dùng cho bác sĩ / admin (có email, phone bệnh nhân)
const listIncludeAdmin = [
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

// Include dành cho bệnh nhân (không lộ email/phone bác sĩ)
const listIncludePatient = [
  {
    model: Doctor,
    as: 'doctor',
    attributes: ['id', 'degree', 'clinicAddress', 'consultationFee'],
    include: [
      { model: User, as: 'user', attributes: ['fullName', 'avatarUrl'] },
      { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
    ],
  },
  {
    model: PatientProfile,
    as: 'profile',
    attributes: ['id', 'fullName', 'relationship', 'gender', 'dateOfBirth', 'phone'],
  },
]

// ─── Dọn hold hết hạn (gọi khi cần) ──────────
async function cleanExpiredHolds() {
  await SlotHold.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } })
}

// ─────────────────────────────────────────────
// GET /api/appointments/slots?doctorId=&date=
// (Nhóm 4: trừ cả hold chưa hết hạn)
// ─────────────────────────────────────────────
export const getAvailableSlots = async (req, res) => {
  const { doctorId, date } = req.query

  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const shifts = await WorkShift.findAll({
    where: { doctorId, workDate: date, status: 'approved' },
    order: [['startTime', 'ASC']],
  })

  const busySet = await getBusySet(doctorId, date)
  const now = dayjs()

  const slots = shifts.flatMap((sh) =>
    buildSlots(sh.startTime, sh.endTime, sh.slotMinutes).map((s) => ({
      ...s,
      shiftId: sh.id,
      available: !busySet.has(s.startTime) && dayjs(`${date} ${s.startTime}`).isAfter(now),
    }))
  )

  res.json({ date, fee: doctor.consultationFee, slots })
}

// ─────────────────────────────────────────────
// POST /api/appointments/holds  (Nhóm 4)
// Body: { doctorId, date, startTime }
// ─────────────────────────────────────────────
export const createHold = async (req, res) => {
  const { doctorId, date, startTime } = req.body
  await cleanExpiredHolds()

  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  // Kiểm tra slot hợp lệ
  const shifts = await WorkShift.findAll({ where: { doctorId, workDate: date, status: 'approved' } })
  let found = false
  for (const sh of shifts) {
    if (buildSlots(sh.startTime, sh.endTime, sh.slotMinutes).some((s) => s.startTime === hhmm(startTime))) {
      found = true; break
    }
  }
  if (!found) return res.status(400).json({ message: 'Khung giờ không hợp lệ' })
  if (!dayjs(`${date} ${hhmm(startTime)}`).isAfter(dayjs())) {
    return res.status(400).json({ message: 'Khung giờ này đã qua' })
  }

  const hKey = slotKey(doctorId, date, startTime)

  // Kiểm tra đã có ai giữ hoặc đặt chưa
  const busySet = await getBusySet(doctorId, date)
  if (busySet.has(hhmm(startTime))) {
    return res.status(409).json({ message: 'Khung giờ này đã được giữ hoặc đặt' })
  }

  try {
    const hold = await SlotHold.create({
      patientId: req.user.id,
      doctorId,
      appointmentDate: date,
      startTime: hhmm(startTime),
      holdKey: hKey,
      expiresAt: dayjs().add(5, 'minute').toDate(),
    })
    res.status(201).json({
      message: 'Giữ chỗ thành công trong 5 phút',
      holdId: hold.id,
      expiresAt: hold.expiresAt,
    })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Khung giờ này vừa được giữ, vui lòng chọn giờ khác' })
    }
    throw err
  }
}

// ─────────────────────────────────────────────
// POST /api/appointments  (Nhóm 3: thêm profileId)
// Body: { doctorId, date, startTime, reason, profileId?, holdId? }
// ─────────────────────────────────────────────
export const createAppointment = async (req, res) => {
  const { doctorId, date, startTime, reason, profileId, holdId } = req.body

  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  // Kiểm tra profileId thuộc user đang đăng nhập (nếu có)
  if (profileId) {
    const profile = await PatientProfile.findOne({ where: { id: profileId, userId: req.user.id } })
    if (!profile) return res.status(400).json({ message: 'Hồ sơ không hợp lệ' })
  }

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

  const key = slotKey(doctorId, date, found.slot.startTime)

  try {
    const item = await sequelize.transaction(async (t) => {
      // Nếu dùng holdId: xoá hold đó (nhả để appointment giữ chỗ qua activeSlotKey)
      if (holdId) {
        const hold = await SlotHold.findOne({
          where: { id: holdId, patientId: req.user.id, holdKey: key, expiresAt: { [Op.gt]: new Date() } },
          transaction: t,
          lock: t.LOCK.UPDATE,
        })
        if (!hold) return res.status(400).json({ message: 'Mã giữ chỗ không hợp lệ hoặc đã hết hạn' })
        await hold.destroy({ transaction: t })
      }

      return Appointment.create(
        {
          code: genCode(),
          patientId: req.user.id,
          doctorId,
          shiftId: found.shift.id,
          profileId: profileId || null,
          appointmentDate: date,
          startTime: found.slot.startTime,
          endTime: found.slot.endTime,
          reason,
          fee: doctor.consultationFee,
          activeSlotKey: key,
        },
        { transaction: t }
      )
    })

    // Trả về item đơn giản (không dùng res bên trong transaction)
    return res.status(201).json({ message: 'Đặt lịch thành công, chờ bác sĩ xác nhận', item })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Khung giờ này vừa có người đặt, vui lòng chọn giờ khác' })
    }
    throw err
  }
}

// ─────────────────────────────────────────────
// GET /api/appointments/mine
// ?status= &from= &to= &page=   (Nhóm 4)
// ─────────────────────────────────────────────
export const myAppointments = async (req, res) => {
  const { status, from, to } = req.query
  const page  = Math.max(Number(req.query.page) || 1, 1)
  const limit = 10

  const where = { patientId: req.user.id }
  if (status) where.status = status
  if (from)   where.appointmentDate = { ...where.appointmentDate, [Op.gte]: from }
  if (to)     where.appointmentDate = { ...where.appointmentDate, [Op.lte]: to }

  const { rows, count } = await Appointment.findAndCountAll({
    where,
    include: listIncludePatient,
    order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  })

  // Ẩn doctorNote nếu chưa completed (Nhóm 6)
  const items = rows.map((ap) => {
    const j = ap.toJSON()
    if (j.status !== 'completed') delete j.doctorNote
    return j
  })

  res.json({ items, page, total: count })
}

// ─────────────────────────────────────────────
// PATCH /api/appointments/:id/cancel   (bệnh nhân tự hủy)
// ─────────────────────────────────────────────
export const patientCancel = async (req, res) => {
  const ap = await Appointment.findOne({ where: { id: req.params.id, patientId: req.user.id } })
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })
  return doCancel(ap, req.body.reason, req.user.id, 'bệnh nhân', res)
}

// ─────────────────────────────────────────────
// PATCH /api/appointments/:id/reschedule  (Nhóm 4)
// Body: { date, startTime }
// ─────────────────────────────────────────────
export const rescheduleAppointment = async (req, res) => {
  const ap = await Appointment.findOne({ where: { id: req.params.id, patientId: req.user.id } })
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })

  if (!['pending', 'confirmed'].includes(ap.status)) {
    return res.status(400).json({ message: 'Chỉ được đổi lịch khi đang chờ hoặc đã xác nhận' })
  }

  const { date, startTime } = req.body

  // Khung giờ mới phải của cùng bác sĩ
  const shifts = await WorkShift.findAll({
    where: { doctorId: ap.doctorId, workDate: date, status: 'approved' },
  })
  let found = null
  for (const sh of shifts) {
    const slot = buildSlots(sh.startTime, sh.endTime, sh.slotMinutes).find(
      (s) => s.startTime === hhmm(startTime)
    )
    if (slot) { found = { shift: sh, slot }; break }
  }
  if (!found) return res.status(400).json({ message: 'Khung giờ mới không hợp lệ hoặc bác sĩ không làm việc' })

  if (!dayjs(`${date} ${found.slot.startTime}`).isAfter(dayjs())) {
    return res.status(400).json({ message: 'Khung giờ mới đã qua' })
  }

  const newKey = slotKey(ap.doctorId, date, found.slot.startTime)
  if (newKey === ap.activeSlotKey) {
    return res.status(400).json({ message: 'Khung giờ mới trùng với giờ hiện tại' })
  }

  try {
    await sequelize.transaction(async (t) => {
      // Nhả giờ cũ, giữ giờ mới trong cùng transaction
      await ap.update(
        {
          appointmentDate: date,
          startTime: found.slot.startTime,
          endTime: found.slot.endTime,
          shiftId: found.shift.id,
          activeSlotKey: newKey,
        },
        { transaction: t }
      )
    })

    // Gửi thông báo đổi giờ
    await createNotification(notifyRescheduled(ap))

    res.json({ message: 'Đã đổi lịch hẹn thành công', item: ap })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Khung giờ mới vừa có người đặt, vui lòng chọn giờ khác' })
    }
    throw err
  }
}

// ─────────────────────────────────────────────
// POST /api/appointments/:id/review   (Nhóm 5)
// Body: { rating, comment }
// ─────────────────────────────────────────────
export const createReview = async (req, res) => {
  const ap = await Appointment.findOne({
    where: { id: req.params.id, patientId: req.user.id, status: 'completed' },
  })
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn hoàn tất' })

  const { rating, comment } = req.body

  try {
    const review = await sequelize.transaction(async (t) => {
      const r = await Review.create(
        { appointmentId: ap.id, patientId: req.user.id, doctorId: ap.doctorId, rating, comment },
        { transaction: t }
      )

      // Cập nhật ratingAvg và ratingCount của bác sĩ
      const [result] = await sequelize.query(
        `SELECT AVG(rating) as avg, COUNT(*) as cnt
         FROM reviews WHERE doctor_id = ? AND is_hidden = 0`,
        { replacements: [ap.doctorId], transaction: t, raw: true }
      )
      const { avg, cnt } = result[0]
      await Doctor.update(
        { ratingAvg: parseFloat(avg || 0).toFixed(1), ratingCount: Number(cnt) },
        { where: { id: ap.doctorId }, transaction: t }
      )

      return r
    })

    res.status(201).json({ message: 'Đã gửi đánh giá', item: review })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Lịch hẹn này đã được đánh giá' })
    }
    throw err
  }
}

// ─────────────────────────────────────────────
// GET /api/doctors/:id/reviews   (Nhóm 5)
// ─────────────────────────────────────────────
export const getDoctorReviews = async (req, res) => {
  const page  = Math.max(Number(req.query.page) || 1, 1)
  const limit = 10

  const doctor = await Doctor.findOne({ where: { id: req.params.id, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const { rows, count } = await Review.findAndCountAll({
    where: { doctorId: req.params.id, isHidden: false },
    include: [
      { model: Appointment, as: 'appointment', attributes: ['id', 'appointmentDate'] },
    ],
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  })

  // Ẩn patientId (privacy)
  const items = rows.map((r) => {
    const j = r.toJSON()
    delete j.patientId
    return j
  })

  res.json({ items, page, total: count })
}

// ─────────────────────────────────────────────
// ============ BÁC SĨ ========================
// ─────────────────────────────────────────────

// GET /api/doctor/appointments?status=&date=
export const doctorAppointments = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  const where = { doctorId: doctor.id }
  if (req.query.status) where.status = req.query.status
  if (req.query.date)   where.appointmentDate = req.query.date

  const items = await Appointment.findAll({
    where,
    include: listIncludeAdmin,
    order: [['appointmentDate', 'ASC'], ['startTime', 'ASC']],
  })
  res.json({ items })
}

// PATCH /api/doctor/appointments/:id/status
export const doctorUpdateStatus = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  const ap = doctor && (await Appointment.findOne({ where: { id: req.params.id, doctorId: doctor.id } }))
  if (!ap) return res.status(404).json({ message: 'Không tìm thấy lịch hẹn' })

  const { status, note, reason } = req.body
  if (status === 'cancelled') return doCancel(ap, reason, ap.patientId, 'bác sĩ', res)

  const allowed = {
    confirmed: ['pending'],
    completed: ['confirmed'],
    no_show:   ['confirmed'],
  }
  if (!allowed[status]?.includes(ap.status)) {
    return res.status(400).json({ message: 'Không thể chuyển sang trạng thái này' })
  }

  await ap.update({
    status,
    ...(note !== undefined && { doctorNote: note }),
  })

  // Gửi thông báo tương ứng
  if (status === 'confirmed') await createNotification(notifyConfirmed(ap))
  if (status === 'completed') await createNotification(notifyCompleted(ap))

  res.json({ message: 'Đã cập nhật lịch hẹn', item: ap })
}

// ─────────────────────────────────────────────
// ============ ADMIN ==========================
// ─────────────────────────────────────────────

// GET /api/admin/appointments?status=&date=&doctorId=&search=&page=
export const adminAppointments = async (req, res) => {
  const { status, date, doctorId, search } = req.query
  const page  = Math.max(Number(req.query.page) || 1, 1)
  const limit = 10

  const where = {}
  if (status)         where.status          = status
  if (date)           where.appointmentDate = date
  if (doctorId)       where.doctorId        = doctorId
  if (search?.trim()) where.code            = { [Op.like]: `%${search.trim()}%` }

  const { rows, count } = await Appointment.findAndCountAll({
    where,
    include: listIncludeAdmin,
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
  return doCancel(ap, req.body.reason, ap.patientId, 'admin', res)
}

// GET /api/admin/appointments/reviews?hidden=&page=
export const adminReviews = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1)
  const limit = 10
  const where = {}
  if (req.query.hidden !== undefined) where.isHidden = req.query.hidden === 'true'

  const { rows, count } = await Review.findAndCountAll({
    where,
    include: [
      { model: User, as: 'patient', attributes: ['id', 'fullName'] },
      { model: Appointment, as: 'appointment', attributes: ['id', 'code', 'appointmentDate'] },
      {
        model: Doctor,
        as: 'doctor',
        attributes: ['id'],
        include: [
          { model: User, as: 'user', attributes: ['fullName'] },
          { model: Specialty, as: 'specialty', attributes: ['name'] },
        ],
      },
    ],
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  })

  res.json({ items: rows, total: count, page, totalPages: Math.ceil(count / limit) || 1 })
}

// PATCH /api/admin/appointments/reviews/:id/visibility
export const setReviewVisibility = async (req, res) => {
  const review = await Review.findByPk(req.params.id)
  if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá' })

  await review.update({ isHidden: req.body.isHidden })
  res.json({ message: req.body.isHidden ? 'Đã ẩn đánh giá' : 'Đã hiện đánh giá', item: review })
}

// ─────────────────────────────────────────────
// HỦY dùng chung (gửi thông báo)
// ─────────────────────────────────────────────
async function doCancel(ap, reason, notifyUserId, cancelledBy, res) {
  if (!['pending', 'confirmed'].includes(ap.status)) {
    return res.status(400).json({ message: 'Lịch hẹn này không thể hủy' })
  }
  await ap.update({
    status: 'cancelled',
    cancelReason: reason?.trim() || null,
    activeSlotKey: null, // nhả khung giờ để người khác đặt
  })

  // Gửi thông báo cho bệnh nhân
  await createNotification(notifyCancelled(ap, cancelledBy))

  return res.json({ message: 'Đã hủy lịch hẹn' })
}
