import { Op } from 'sequelize'
import dayjs from 'dayjs'
import { Doctor, User, WorkShift, Appointment } from '../models/index.js'

const hhmm = (t) => String(t).slice(0, 5)

// ================= BÁC SĨ =================

// GET /api/doctor/shifts?status=
export const myShifts = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  const where = { doctorId: doctor.id }
  if (req.query.status) where.status = req.query.status

  const items = await WorkShift.findAll({ where, order: [['workDate', 'DESC'], ['startTime', 'ASC']] })
  res.json({ items })
}

// POST /api/doctor/shifts  { workDate, startTime, endTime, slotMinutes }
export const createShift = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  if (doctor.approvalStatus !== 'approved') {
    return res.status(403).json({ message: 'Hồ sơ chưa được duyệt, chưa thể đăng ký lịch làm việc' })
  }

  const { workDate, startTime, endTime } = req.body
  const slotMinutes = Number(req.body.slotMinutes) || 30

  if (dayjs(workDate).isBefore(dayjs().startOf('day'))) {
    return res.status(400).json({ message: 'Không thể đăng ký ngày đã qua' })
  }
  if (hhmm(startTime) >= hhmm(endTime)) {
    return res.status(400).json({ message: 'Giờ kết thúc phải sau giờ bắt đầu' })
  }

  // Trùng giờ với ca khác (pending/approved) trong cùng ngày
  const overlap = await WorkShift.findOne({
    where: {
      doctorId: doctor.id,
      workDate,
      status: { [Op.in]: ['pending', 'approved'] },
      startTime: { [Op.lt]: endTime },
      endTime: { [Op.gt]: startTime },
    },
  })
  if (overlap) {
    return res.status(409).json({
      message: `Trùng với ca ${hhmm(overlap.startTime)} - ${hhmm(overlap.endTime)} đã đăng ký`,
    })
  }

  const shift = await WorkShift.create({ doctorId: doctor.id, workDate, startTime, endTime, slotMinutes })
  res.status(201).json({ message: 'Đã gửi đăng ký, chờ quản trị viên duyệt', item: shift })
}

// DELETE /api/doctor/shifts/:id  (hủy ca của mình)
export const cancelShift = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  const shift = doctor && (await WorkShift.findOne({ where: { id: req.params.id, doctorId: doctor.id } }))
  if (!shift) return res.status(404).json({ message: 'Không tìm thấy ca làm việc' })

  if (['cancelled', 'rejected'].includes(shift.status)) {
    return res.status(400).json({ message: 'Ca này đã được hủy hoặc bị từ chối' })
  }

  // Ca đã có bệnh nhân đặt thì không cho hủy
  const booked = await Appointment.count({
    where: { shiftId: shift.id, status: { [Op.in]: ['pending', 'confirmed'] } },
  })
  if (booked > 0) {
    return res.status(409).json({ message: `Ca này đã có ${booked} lịch hẹn, không thể hủy` })
  }

  await shift.update({ status: 'cancelled' })
  res.json({ message: 'Đã hủy ca làm việc' })
}

// ================= ADMIN =================

const adminInclude = [
  {
    model: Doctor,
    as: 'doctor',
    attributes: ['id', 'degree'],
    include: [{ model: User, as: 'user', attributes: ['fullName', 'email'] }],
  },
]

// GET /api/admin/shifts?status=&date=
export const listShifts = async (req, res) => {
  const where = {}
  if (req.query.status) where.status = req.query.status
  if (req.query.date) where.workDate = req.query.date

  const items = await WorkShift.findAll({
    where,
    include: adminInclude,
    order: [['workDate', 'ASC'], ['startTime', 'ASC']],
  })
  res.json({ items })
}

// PATCH /api/admin/shifts/review  { ids: [..], status: 'approved'|'rejected', reason? }
export const reviewShifts = async (req, res) => {
  const { ids, status, reason } = req.body

  if (status === 'rejected' && !reason?.trim()) {
    return res.status(400).json({ message: 'Vui lòng nhập lý do từ chối' })
  }

  const [count] = await WorkShift.update(
    {
      status,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
      rejectReason: status === 'rejected' ? reason.trim() : null,
    },
    { where: { id: { [Op.in]: ids }, status: 'pending' } }
  )

  res.json({ message: `Đã ${status === 'approved' ? 'duyệt' : 'từ chối'} ${count} ca`, count })
}