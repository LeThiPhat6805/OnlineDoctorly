/**
 * Controller công khai dành cho bệnh nhân (không cần đăng nhập để xem danh sách).
 * Các route cần Bearer token riêng sẽ áp dụng middleware authenticate ở router.
 */
import { Op } from 'sequelize'
import dayjs from 'dayjs'
import { Doctor, User, Specialty, WorkShift } from '../models/index.js'
import { buildSlots } from '../utils/slots.js'
import { getBusySlotsByDate } from '../utils/availability.js'

const hhmm = (t) => String(t).slice(0, 5)

// ─────────────────────────────────────────────
// Tìm slot trống gần nhất cho một bác sĩ (tối đa 60 ngày tới)
// ─────────────────────────────────────────────
async function findNextAvailableSlot(doctorId) {
  const today = dayjs().format('YYYY-MM-DD')
  const maxDate = dayjs().add(60, 'day').format('YYYY-MM-DD')

  // Lấy tất cả ca approved trong 60 ngày tới
  const shifts = await WorkShift.findAll({
    where: {
      doctorId,
      status: 'approved',
      workDate: { [Op.between]: [today, maxDate] },
    },
    order: [
      ['workDate', 'ASC'],
      ['startTime', 'ASC'],
    ],
  })

  if (!shifts.length) return null

  const busyByDate = await getBusySlotsByDate(doctorId, today, maxDate)

  const now = dayjs()
  for (const sh of shifts) {
    for (const slot of buildSlots(sh.startTime, sh.endTime, sh.slotMinutes)) {
      if (!busyByDate.get(sh.workDate)?.has(slot.startTime) && dayjs(`${sh.workDate} ${slot.startTime}`).isAfter(now)) {
        return { date: sh.workDate, startTime: slot.startTime }
      }
    }
  }
  return null
}

// ─────────────────────────────────────────────
// Trường dùng chung khi trả thông tin bác sĩ ra ngoài
// (không có licenseNumber, email, phone)
// ─────────────────────────────────────────────
const DOCTOR_PUBLIC_ATTRS = [
  'id', 'degree', 'experienceYears', 'bio',
  'consultationFee', 'clinicAddress', 'ratingAvg', 'ratingCount',
]
const USER_PUBLIC_ATTRS = ['fullName', 'avatarUrl']

// ─────────────────────────────────────────────
// GET /api/specialties   (public, không cần token)
// ─────────────────────────────────────────────
export const listPublicSpecialties = async (req, res) => {
  const items = await Specialty.findAll({
    where: { isActive: true },
    attributes: ['id', 'name', 'description', 'iconUrl'],
    order: [['name', 'ASC']],
  })
  res.json({ items })
}

// ─────────────────────────────────────────────
// GET /api/doctors
//   ?specialtyId= &search= &district= &minFee= &maxFee= &minRating=
//   &sort=fee|rating|experience &page= &limit=
// ─────────────────────────────────────────────
export const listDoctors = async (req, res) => {
  const {
    specialtyId, search, district,
    minFee, maxFee, minRating,
    sort = 'rating',
  } = req.query

  const page  = Math.max(Number(req.query.page)  || 1, 1)
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50)

  // --- Điều kiện bảng doctors ---
  const doctorWhere = { approvalStatus: 'approved' }
  if (specialtyId)              doctorWhere.specialtyId   = specialtyId
  if (minFee !== undefined)     doctorWhere.consultationFee = { ...doctorWhere.consultationFee, [Op.gte]: Number(minFee) }
  if (maxFee !== undefined)     doctorWhere.consultationFee = { ...doctorWhere.consultationFee, [Op.lte]: Number(maxFee) }
  if (minRating !== undefined)  doctorWhere.ratingAvg       = { [Op.gte]: Number(minRating) }

  // Lọc theo quận/huyện (tìm trong chuỗi địa chỉ phòng khám)
  if (district?.trim()) {
    doctorWhere.clinicAddress = { [Op.like]: `%${district.trim()}%` }
  }

  // --- Điều kiện bảng users ---
  const userWhere = { status: 'active' }
  if (search?.trim()) {
    userWhere.fullName = { [Op.like]: `%${search.trim()}%` }
  }

  // --- Sắp xếp ---
  const orderMap = {
    fee:        [['consultationFee', 'ASC']],
    rating:     [['ratingAvg', 'DESC']],
    experience: [['experienceYears', 'DESC']],
  }
  const order = orderMap[sort] ?? orderMap.rating

  const { rows, count } = await Doctor.findAndCountAll({
    where: doctorWhere,
    include: [
      { model: User,      as: 'user',      where: userWhere, attributes: USER_PUBLIC_ATTRS },
      { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
    ],
    attributes: DOCTOR_PUBLIC_ATTRS,
    order,
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  })

  // Gắn nextAvailableSlot cho từng bác sĩ
  const items = await Promise.all(
    rows.map(async (d) => ({
      ...d.toJSON(),
      nextAvailableSlot: await findNextAvailableSlot(d.id),
    }))
  )

  res.json({ items, page, limit, total: count })
}

// ─────────────────────────────────────────────
// GET /api/doctors/:id
// ─────────────────────────────────────────────
export const getDoctorDetail = async (req, res) => {
  const doctor = await Doctor.findOne({
    where: { id: req.params.id, approvalStatus: 'approved' },
    attributes: DOCTOR_PUBLIC_ATTRS,
    include: [
      { model: User,      as: 'user',      where: { status: 'active' }, attributes: USER_PUBLIC_ATTRS },
      { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
    ],
  })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const nextAvailableSlot = await findNextAvailableSlot(doctor.id)
  res.json({ item: { ...doctor.toJSON(), nextAvailableSlot } })
}

// ─────────────────────────────────────────────
// GET /api/doctors/:id/work-dates?from=YYYY-MM-DD&to=YYYY-MM-DD
// Trả về các ngày có ít nhất 1 slot trống
// ─────────────────────────────────────────────
export const getDoctorWorkDates = async (req, res) => {
  const doctorId = req.params.id

  // Kiểm tra bác sĩ tồn tại và đã duyệt
  const doctor = await Doctor.findOne({ where: { id: doctorId, approvalStatus: 'approved' } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const today = dayjs().format('YYYY-MM-DD')
  const from  = req.query.from || today
  const to    = req.query.to   || dayjs().add(30, 'day').format('YYYY-MM-DD')

  // Lấy tất cả ca approved trong khoảng ngày
  const shifts = await WorkShift.findAll({
    where: { doctorId, status: 'approved', workDate: { [Op.between]: [from, to] } },
    order: [['workDate', 'ASC'], ['startTime', 'ASC']],
  })

  if (!shifts.length) return res.json({ dates: [] })

  const busyByDate = await getBusySlotsByDate(doctorId, from, to)

  const now = dayjs()
  // Duyệt từng ngày, kiểm tra có slot nào trống không
  const dateSet = new Set()
  for (const sh of shifts) {
    const busySet = busyByDate.get(sh.workDate)
    for (const slot of buildSlots(sh.startTime, sh.endTime, sh.slotMinutes)) {
      if (!busySet?.has(slot.startTime) && dayjs(`${sh.workDate} ${slot.startTime}`).isAfter(now)) {
        dateSet.add(sh.workDate)
        break // ngày này đã có slot trống, chuyển sang ngày tiếp
      }
    }
  }

  res.json({ dates: [...dateSet].sort() })
}

// ─────────────────────────────────────────────
// GET /api/doctors/compare?ids=1,2,3  (tối đa 3 bác sĩ)
// ─────────────────────────────────────────────
export const compareDoctors = async (req, res) => {
  const rawIds = String(req.query.ids || '').split(',').map((s) => Number(s.trim())).filter(Boolean)
  if (!rawIds.length)        return res.status(400).json({ message: 'Vui lòng truyền ids' })
  if (rawIds.length > 3)     return res.status(400).json({ message: 'So sánh tối đa 3 bác sĩ' })

  const doctors = await Doctor.findAll({
    where: { id: { [Op.in]: rawIds }, approvalStatus: 'approved' },
    attributes: DOCTOR_PUBLIC_ATTRS,
    include: [
      { model: User,      as: 'user',      where: { status: 'active' }, attributes: USER_PUBLIC_ATTRS },
      { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
    ],
  })

  if (!doctors.length) return res.status(404).json({ message: 'Không tìm thấy bác sĩ nào' })

  // Gắn nextAvailableSlot cho từng bác sĩ
  const items = await Promise.all(
    doctors.map(async (d) => ({
      ...d.toJSON(),
      nextAvailableSlot: await findNextAvailableSlot(d.id),
    }))
  )

  res.json({ items })
}
