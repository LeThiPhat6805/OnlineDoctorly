import crypto from 'crypto'
import dayjs from 'dayjs'
import { Op } from 'sequelize'
import { sequelize } from '../config/data.js'
import { Doctor, Specialty, User, WorkShift, Appointment, PatientProfile, SlotHold } from '../models/index.js'
import { buildSlots, slotKey } from '../utils/slots.js'
import { getBusySlotsByDate } from '../utils/availability.js'

const emergencyPattern = /(dau nguc du doi|dau nguc nang|dau nguc nhu bi (?:de|bop)|dau that nguc (?:du doi|nang)|kho tho (?:nang|du doi|nghiem trong)|khong tho duoc|khong tho noi|tho khong ra hoi|ngung tho|tim tai|dot quy|meo mieng|meo mat|liet nua nguoi|yeu liet (?:nua nguoi|mot ben)|te liet mot ben|te yeu (?:nua nguoi|mot ben)|noi (?:ngong|kho|khong ro)(?: dot ngot)?|dot ngot.{0,30}(?:noi kho|noi ngong|meo mieng|meo mat|yeu liet|te liet|mat thi luc)|mat thi luc dot ngot|mat y thuc|li bi|ngat|xiu|co giat|xuat huyet du doi|chay mau khong cam|115|cap cuu)/i
const SESSION_TTL_MS = 30 * 60 * 1000
const MAX_SESSIONS = 1000
const sessions = new Map()

const disclaimer = 'Tôi không thay thế bác sĩ, không chẩn đoán hoặc kê đơn. Nếu triệu chứng nặng, diễn tiến nhanh hoặc bạn không chắc, hãy gặp bác sĩ.'

function normalizeEmergencyText(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
}

function cleanupSessions(now = Date.now()) {
  for (const [key, session] of sessions) {
    if (now - session.updatedAt > SESSION_TTL_MS) sessions.delete(key)
  }
  if (sessions.size <= MAX_SESSIONS) return
  const oldest = [...sessions.entries()].sort((a, b) => a[1].updatedAt - b[1].updatedAt)
  for (let i = 0; i < sessions.size - MAX_SESSIONS; i += 1) sessions.delete(oldest[i][0])
}

function getSession(userId, conversationId) {
  cleanupSessions()
  const id = conversationId || crypto.randomUUID()
  const key = `${userId}:${id}`
  let session = sessions.get(key)
  if (!session) {
    session = { conversationId: id, state: {}, updatedAt: Date.now(), history: [] }
    sessions.set(key, session)
  }
  session.updatedAt = Date.now()
  return session
}

function remember(session, message) {
  session.history.push({ role: 'user', text: message, at: Date.now() })
  if (session.history.length > 20) session.history.shift()
}

function extractRequestedDate(message) {
  const normalized = message.toLowerCase()
  if (/hôm nay|ngày hôm nay/.test(normalized)) return dayjs().format('YYYY-MM-DD')
  if (/ngày mai|mai (đi khám|khám)/.test(normalized)) return dayjs().add(1, 'day').format('YYYY-MM-DD')
  if (/ngày kia/.test(normalized)) return dayjs().add(2, 'day').format('YYYY-MM-DD')
  const match = normalized.match(/(?:ngày\s*)?(0?[1-9]|[12]\d|3[01])[\/.-](0?[1-9]|1[0-2])(?:[\/.-](20\d{2}))?/)
  if (!match) return null
  const year = match[3] || String(dayjs().year())
  const date = dayjs(`${year}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`)
  return date.isValid() ? date.format('YYYY-MM-DD') : null
}

function extractArea(message) {
  const match = message.match(/(?:tại|ở|khu vực|khu_vực)\s+([^,.!?;]{2,60}?)(?:\s+(?:với|giá|phí|ngày|khung giờ|từ|trong)\b|$)/i)
  if (match) return match[1].trim().replace(/\s+/g, ' ')
  const districtMatch = message.match(/\b(quận\s*\d+|quận\s+[a-zà-ỹ]+|huyện\s+[a-zà-ỹ]+|thành phố\s+[a-zà-ỹ]+|tp\.?\s*[a-zà-ỹ]+)\b/i)
  return districtMatch ? districtMatch[1].trim().replace(/\s+/g, ' ') : null
}

function parseFeeNumber(value, unit) {
  let number = Number(String(value).replace(',', '.'))
  if (/triệu|tr\b/i.test(unit || '')) number *= 1000000
  else if (/k|nghìn/i.test(unit || '')) number *= 1000
  return number
}

function extractFee(message) {
  let minFee = null
  let maxFee = null
  const maxMatch = message.match(/(?:dưới|không quá|tối đa|nhỏ hơn|<)\s*(\d+(?:[.,]\d+)?)\s*(triệu|tr|k|nghìn)?/i)
  const minMatch = message.match(/(?:từ|tối thiểu|lớn hơn|>=?)\s*(\d+(?:[.,]\d+)?)\s*(triệu|tr|k|nghìn)?/i)
  if (maxMatch) maxFee = parseFeeNumber(maxMatch[1], `${maxMatch[2] || ''} ${maxMatch[0]}`)
  if (minMatch) minFee = parseFeeNumber(minMatch[1], `${minMatch[2] || ''} ${minMatch[0]}`)
  return { minFee, maxFee }
}

const symptomAliases = [
  { words: ['da', 'mụn', 'nổi mẩn', 'ngứa', 'dị ứng da', 'viêm da'], terms: ['da liễu', 'da'] },
  { words: ['tim', 'đau ngực', 'huyết áp', 'nhịp tim', 'mạch'], terms: ['tim mạch', 'tim'] },
  { words: ['ho', 'khó thở', 'đờm', 'hen', 'phổi'], terms: ['hô hấp', 'phổi', 'nội'] },
  { words: ['đau bụng', 'tiêu hóa', 'buồn nôn', 'nôn', 'tiêu chảy', 'trào ngược', 'gan'], terms: ['tiêu hóa', 'nội'] },
  { words: ['xương', 'khớp', 'đau lưng', 'đau cổ', 'cứng khớp'], terms: ['cơ xương khớp', 'xương khớp', 'xương'] },
  { words: ['đau đầu', 'chóng mặt', 'co giật', 'run', 'thần kinh', 'tê'], terms: ['thần kinh'] },
  { words: ['tai', 'nghe kém', 'ù tai', 'mũi', 'họng', 'xoang'], terms: ['tai mũi họng', 'tai', 'mũi'] },
  { words: ['mắt', 'nhìn mờ', 'đau mắt', 'đỏ mắt'], terms: ['mắt'] },
  { words: ['răng', 'sâu răng', 'nướu', 'nhức răng'], terms: ['răng hàm mặt', 'nha khoa', 'răng'] },
  { words: ['thai', 'sản', 'kinh', 'băng huyết', 'phụ khoa'], terms: ['sản phụ khoa', 'phụ khoa', 'sản'] },
  { words: ['trẻ', 'bé', 'em bé', 'nhi'], terms: ['nhi'] },
  { words: ['nam khoa', 'tiểu', 'bàng quang', 'tiền liệt tuyến'], terms: ['nam khoa', 'tiết niệu', 'thận'] },
  { words: ['lo âu', 'buồn', 'trầm cảm', 'stress', 'ngủ kém', 'tâm thần'], terms: ['tâm thần', 'tâm lý'] },
]

async function matchSpecialty(specialties, message) {
  const normalized = message.toLowerCase()
  let found = specialties.find((specialty) => normalized.includes(specialty.name.toLowerCase()))
  if (found) return found

  let best = null
  let bestScore = 0
  for (const alias of symptomAliases) {
    if (!alias.words.some((word) => normalized.includes(word))) continue
    for (const specialty of specialties) {
      const name = specialty.name.toLowerCase()
      const score = alias.terms.reduce((total, term) => total + (name.includes(term) ? 3 : 0), 0)
      if (score > bestScore) {
        best = specialty
        bestScore = score
      }
    }
  }
  return best
}

async function findNextAvailableSlot(doctorId, requestedDate = null) {
  const today = dayjs().format('YYYY-MM-DD')
  const maxDate = dayjs().add(60, 'day').format('YYYY-MM-DD')
  const targetDate = requestedDate && requestedDate >= today && requestedDate <= maxDate ? requestedDate : null
  const shifts = await WorkShift.findAll({
    where: { doctorId, status: 'approved' },
  })
  const from = targetDate || today
  const to = targetDate || maxDate
  const busyByDate = await getBusySlotsByDate(doctorId, from, to)
  const now = dayjs()
  for (const shift of shifts.sort((a, b) => `${a.workDate} ${a.startTime}`.localeCompare(`${b.workDate} ${b.startTime}`))) {
    const date = String(shift.workDate).slice(0, 10)
    if (date < from || date > to) continue
    for (const slot of buildSlots(shift.startTime, shift.endTime, shift.slotMinutes)) {
      if (!busyByDate.get(date)?.has(slot.startTime) && dayjs(`${date} ${slot.startTime}`).isAfter(now)) {
        return { date, startTime: slot.startTime }
      }
    }
  }
  return null
}

async function findDoctors(state) {
  const doctors = await Doctor.findAll({
    where: { approvalStatus: 'approved', ...(state.specialtyId ? { specialtyId: state.specialtyId } : {}) },
    include: [
      { model: User, as: 'user', where: { status: 'active' }, attributes: ['fullName', 'avatarUrl'] },
      { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
    ],
  })

  const filtered = doctors.filter((doctor) => {
    const fee = Number(doctor.consultationFee)
    if (state.minFee !== null && state.minFee !== undefined && fee < state.minFee) return false
    if (state.maxFee !== null && state.maxFee !== undefined && fee > state.maxFee) return false
    if (state.area && !String(doctor.clinicAddress || '').toLowerCase().includes(state.area.toLowerCase())) return false
    return true
  })

  const withSlots = await Promise.all(filtered.map(async (doctor) => ({
    id: doctor.id,
    fullName: doctor.user.fullName,
    degree: doctor.degree,
    specialty: doctor.specialty?.name,
    clinicAddress: doctor.clinicAddress,
    consultationFee: Number(doctor.consultationFee),
    ratingAvg: Number(doctor.ratingAvg),
    nextAvailableSlot: await findNextAvailableSlot(doctor.id, state.requestedDate),
  }))
  )
  const available = state.requestedDate
    ? withSlots.filter((doctor) => doctor.nextAvailableSlot)
    : withSlots
  return available.slice(0, 5)
}

async function getRealSlots(doctorId, date) {
  const doctor = await Doctor.findOne({
    where: { id: doctorId, approvalStatus: 'approved' },
    include: [{ model: User, as: 'user', where: { status: 'active' }, attributes: ['id'] }],
  })
  if (!doctor) return { error: 'Không tìm thấy bác sĩ thực tế.', slots: [] }

  const shifts = await WorkShift.findAll({
    where: { doctorId, workDate: date, status: 'approved' },
    order: [['startTime', 'ASC']],
  })
  const busyByDate = await getBusySlotsByDate(doctorId, date, date)
  const busySet = busyByDate.get(date) || new Set()
  const now = dayjs()
  const slots = shifts.flatMap((shift) =>
    buildSlots(shift.startTime, shift.endTime, shift.slotMinutes).map((slot) => ({
      ...slot,
      shiftId: shift.id,
      available: !busySet.has(slot.startTime) && dayjs(`${date} ${slot.startTime}`).isAfter(now),
    }))
  )
  return { doctor, slots }
}

async function createSlotHold(req, doctorId, date, startTime) {
  await SlotHold.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } })

  const result = await getRealSlots(doctorId, date)
  if (result.error) return { status: 404, message: result.message || result.error }

  const slot = result.slots.find((item) => item.startTime === String(startTime).slice(0, 5))
  if (!slot) return { status: 400, message: 'Khung giờ không thuộc ca làm việc đã duyệt.' }
  if (!dayjs(`${date} ${slot.startTime}`).isAfter(dayjs())) {
    return { status: 400, message: 'Khung giờ đã qua hoặc không còn thời gian đặt.' }
  }
  if (!slot.available) return { status: 409, message: 'Khung giờ này đã được giữ hoặc đặt. Vui lòng chọn giờ khác.' }

  try {
    const hold = await SlotHold.create({
      patientId: req.user.id,
      doctorId,
      appointmentDate: date,
      startTime: slot.startTime,
      holdKey: slotKey(doctorId, date, slot.startTime),
      expiresAt: dayjs().add(5, 'minute').toDate(),
    })
    return {
      status: 201,
      holdId: hold.id,
      expiresAt: hold.expiresAt,
      doctorId,
      date,
      startTime: slot.startTime,
      endTime: slot.endTime,
    }
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return { status: 409, message: 'Khung giờ vừa được người khác giữ hoặc đặt. Vui lòng chọn giờ khác.' }
    }
    throw error
  }
}

function appointmentSummary(appointment) {
  return {
    id: appointment.id,
    code: appointment.code,
    doctorId: appointment.doctorId,
    doctorName: appointment.doctor?.user?.fullName || null,
    facility: appointment.doctor?.clinicAddress || null,
    specialty: appointment.doctor?.specialty?.name || null,
    profileName: appointment.profile?.fullName || null,
    date: String(appointment.appointmentDate).slice(0, 10),
    startTime: String(appointment.startTime).slice(0, 5),
    endTime: String(appointment.endTime).slice(0, 5),
    status: appointment.status,
    reason: appointment.reason || null,
  }
}

const appointmentActionInclude = [
  {
    model: Doctor,
    as: 'doctor',
    attributes: ['id', 'clinicAddress'],
    include: [
      { model: User, as: 'user', attributes: ['fullName'] },
      { model: Specialty, as: 'specialty', attributes: ['name'] },
    ],
  },
  { model: PatientProfile, as: 'profile', attributes: ['fullName'] },
]

async function findPatientAppointment(appointmentId, userId, options = {}) {
  return Appointment.findOne({
    where: { id: appointmentId, patientId: userId },
    include: appointmentActionInclude,
    ...options,
  })
}

const canPatientManageAppointment = (appointment) =>
  ['pending', 'confirmed'].includes(appointment.status)

export const chatWithAssistant = async (req, res) => {
  const message = String(req.body.message || '').trim()
  const normalizedMessage = message.toLowerCase()
  const { action, confirmed, holdId, appointmentId, doctorId, profileId, date, startTime, reason } = req.body
  const session = getSession(req.user.id, req.body.conversationId)
  const state = session.state
  remember(session, message)

  if (emergencyPattern.test(normalizeEmergencyText(message))) {
    state.emergency = true
    state.pendingAppointmentAction = null
    state.holdId = null
    return res.json({
      conversationId: session.conversationId,
      emergency: true,
      stopBooking: true,
      reply: 'Dấu hiệu bạn mô tả có thể là tình huống cấp cứu. Dừng đặt lịch, gọi 115 hoặc đến cơ sở cấp cứu gần nhất ngay lập tức. Không lái xe khi triệu chứng nặng. Trợ lý không cam kết phát hiện mọi trường hợp cấp cứu.',
      suggestions: ['Gọi 115', 'Tìm cơ sở cấp cứu'],
    })
  }
  const appointmentActions = [
    'hold',
    'confirm_booking',
    'prepare_cancel',
    'confirm_cancel',
    'reschedule_slots',
    'prepare_reschedule',
    'confirm_reschedule',
  ]
  const isDecliningPendingAction = action === 'decline_booking' || action === 'decline_action'
  if (state.emergency && (
    appointmentActions.includes(action)
    || (!isDecliningPendingAction && /đặt lịch|đổi lịch|hủy lịch|xác nhận.*(?:đặt|đổi|hủy)/i.test(message))
  )) {
    return res.status(409).json({
      conversationId: session.conversationId,
      reply: 'Phiên này đã được dừng quy trình đặt lịch do dấu hiệu cấp cứu. Vui lòng gọi 115 hoặc đến cơ sở cấp cứu.',
      emergency: true,
      stopBooking: true,
    })
  }
  const appointmentManagementActions = [
    'prepare_cancel',
    'confirm_cancel',
    'reschedule_slots',
    'prepare_reschedule',
    'confirm_reschedule',
  ]
  if (appointmentManagementActions.includes(action) && (!appointmentId || !Number.isInteger(Number(appointmentId)) || Number(appointmentId) < 1)) {
    return res.status(400).json({ conversationId: session.conversationId, reply: 'Cần cung cấp mã lịch hẹn hợp lệ.' })
  }

  const extractedDate = extractRequestedDate(message)
  if (extractedDate) state.requestedDate = extractedDate
  const startTimeMatch = normalizedMessage.match(/(?:lúc\s*)?([01]?\d|2[0-3]):([0-5]\d)/)
  if (startTimeMatch) state.requestedStartTime = `${startTimeMatch[1].padStart(2, '0')}:${startTimeMatch[2]}`
  if (startTime) state.requestedStartTime = String(startTime).slice(0, 5)
  if (reason !== undefined) state.reason = String(reason).trim().slice(0, 500)
  else if (/đau|mỏi|khó chịu|nổi mẩn|ho|sốt|buồn nôn|chóng mặt|ngứa|tiêu/.test(normalizedMessage)) state.reason = message.slice(0, 500)

  if (doctorId) state.doctorId = Number(doctorId)
  if (profileId) state.profileId = Number(profileId)
  if (date) state.requestedDate = date

  const effectiveDoctorId = doctorId || state.doctorId
  const effectiveDate = date || state.requestedDate
  const effectiveStartTime = startTime || state.requestedStartTime
  const effectiveProfileId = profileId || state.profileId

  if (action === 'decline_booking') {
    const bookingHoldId = holdId || state.holdId
    if (!bookingHoldId) {
      return res.status(409).json({
        conversationId: session.conversationId,
        reply: 'Không còn giữ chỗ nào đang chờ xác nhận.',
        holdReleased: false,
      })
    }

    const releasedCount = await SlotHold.destroy({
      where: { id: bookingHoldId, patientId: req.user.id },
    })
    if (Number(state.holdId) === Number(bookingHoldId)) {
      state.holdId = null
      state.holdExpiresAt = null
      state.holdSummary = null
    }
    return res.json({
      conversationId: session.conversationId,
      reply: releasedCount
        ? 'Đã từ chối đặt lịch và giải phóng khung giờ đang giữ.'
        : 'Giữ chỗ đã hết hạn hoặc không còn hoạt động; không tạo lịch hẹn.',
      holdReleased: releasedCount > 0,
    })
  }

  if (action === 'decline_action') {
    state.pendingAppointmentAction = null
    return res.json({
      conversationId: session.conversationId,
      reply: 'Đã từ chối yêu cầu đổi/hủy đang chờ. Không có thay đổi nào được thực hiện.',
    })
  }

  if (action === 'list_appointments') {
    const appointments = await Appointment.findAll({
      where: { patientId: req.user.id },
      include: appointmentActionInclude,
      order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']],
      limit: 20,
    })
    const items = appointments.map(appointmentSummary)
    return res.json({
      conversationId: session.conversationId,
      reply: items.length ? `Tìm thấy ${items.length} lịch hẹn thuộc tài khoản của bạn.` : 'Tài khoản của bạn hiện chưa có lịch hẹn.',
      appointments: items,
    })
  }

  if (action === 'prepare_cancel') {
    const appointment = await findPatientAppointment(appointmentId, req.user.id)
    if (!appointment) return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy lịch hẹn thuộc tài khoản của bạn.' })
    if (!canPatientManageAppointment(appointment)) {
      return res.status(409).json({ conversationId: session.conversationId, reply: `Không thể hủy lịch ở trạng thái "${appointment.status}".` })
    }
    state.pendingAppointmentAction = { type: 'cancel', appointmentId: appointment.id }
    return res.json({
      conversationId: session.conversationId,
      reply: 'Vui lòng kiểm tra thông tin và xác nhận rõ ràng trước khi hủy lịch.',
      pendingAction: { type: 'cancel', appointment: appointmentSummary(appointment) },
      confirmationRequired: true,
    })
  }

  if (action === 'confirm_cancel') {
    const pending = state.pendingAppointmentAction
    if (confirmed !== true) return res.status(400).json({ conversationId: session.conversationId, reply: 'Cần xác nhận rõ ràng trước khi hủy lịch.', confirmationRequired: true })
    if (!pending || pending.type !== 'cancel' || Number(pending.appointmentId) !== Number(appointmentId)) {
      return res.status(409).json({ conversationId: session.conversationId, reply: 'Không có yêu cầu hủy đang chờ xác nhận cho lịch này. Hãy tra cứu và bắt đầu lại.' })
    }
    const pendingAppointment = pending.appointment

    try {
      await sequelize.transaction(async (transaction) => {
        const appointment = await Appointment.findOne({
          where: { id: appointmentId, patientId: req.user.id },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
        if (!appointment) {
          const error = new Error('APPOINTMENT_NOT_FOUND')
          error.code = 'APPOINTMENT_NOT_FOUND'
          throw error
        }
        if (!canPatientManageAppointment(appointment)) {
          const error = new Error('APPOINTMENT_NOT_CANCELLABLE')
          error.code = 'APPOINTMENT_NOT_CANCELLABLE'
          throw error
        }
        await appointment.update({ status: 'cancelled', activeSlotKey: null }, { transaction })
      })
    } catch (error) {
      if (error.code === 'APPOINTMENT_NOT_FOUND') {
        return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy lịch hẹn thuộc tài khoản của bạn.' })
      }
      if (error.code === 'APPOINTMENT_NOT_CANCELLABLE') {
        state.pendingAppointmentAction = null
        return res.status(409).json({ conversationId: session.conversationId, reply: 'Lịch đã hoàn thành, đã hủy hoặc không còn ở trạng thái có thể hủy.' })
      }
      throw error
    }
    state.pendingAppointmentAction = null
    return res.json({
      conversationId: session.conversationId,
      reply: 'Backend đã xác nhận hủy lịch hẹn thành công.',
      updatedAppointment: { ...pendingAppointment, status: 'cancelled' },
      operation: 'cancelled',
    })
  }

  if (action === 'reschedule_slots') {
    const appointment = await findPatientAppointment(appointmentId, req.user.id)
    if (!appointment) return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy lịch hẹn thuộc tài khoản của bạn.' })
    if (!canPatientManageAppointment(appointment)) {
      return res.status(409).json({ conversationId: session.conversationId, reply: `Không thể đổi lịch ở trạng thái "${appointment.status}".` })
    }
    if (!date) return res.status(400).json({ conversationId: session.conversationId, reply: 'Cần chọn ngày mới để tra cứu giờ trống.' })
    const result = await getRealSlots(appointment.doctorId, date)
    if (result.error) return res.status(404).json({ conversationId: session.conversationId, reply: result.error })
    const availableSlots = result.slots.filter((slot) => slot.available)
    return res.json({
      conversationId: session.conversationId,
      reply: availableSlots.length ? `Giờ trống của bác sĩ ngày ${dayjs(date).format('DD/MM/YYYY')}: ${availableSlots.map((slot) => slot.startTime).join(', ')}.` : 'Bác sĩ không còn giờ trống trong ngày đã chọn. Hãy thử ngày khác.',
      appointment: appointmentSummary(appointment),
      slots: availableSlots,
      date,
    })
  }

  if (action === 'prepare_reschedule') {
    const appointment = await findPatientAppointment(appointmentId, req.user.id)
    if (!appointment) return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy lịch hẹn thuộc tài khoản của bạn.' })
    if (!canPatientManageAppointment(appointment)) {
      return res.status(409).json({ conversationId: session.conversationId, reply: `Không thể đổi lịch ở trạng thái "${appointment.status}".` })
    }
    if (!date || !startTime) return res.status(400).json({ conversationId: session.conversationId, reply: 'Cần chọn ngày và giờ mới.' })
    const result = await getRealSlots(appointment.doctorId, date)
    if (result.error) return res.status(404).json({ conversationId: session.conversationId, reply: result.error })
    const slot = result.slots.find((item) => item.startTime === String(startTime).slice(0, 5))
    if (!slot || !slot.available) return res.status(409).json({ conversationId: session.conversationId, reply: 'Khung giờ mới không còn trống. Vui lòng tra cứu lại.', slotExpiredOrUnavailable: true })
    state.pendingAppointmentAction = {
      type: 'reschedule',
      appointmentId: appointment.id,
      date,
      startTime: slot.startTime,
      newEndTime: slot.endTime,
    }
    return res.json({
      conversationId: session.conversationId,
      reply: 'Đây là thông tin đổi lịch. Backend chỉ đổi lịch sau khi bạn xác nhận.',
      pendingAction: {
        type: 'reschedule',
        appointment: appointmentSummary(appointment),
        newDate: date,
        newStartTime: slot.startTime,
        newEndTime: slot.endTime,
      },
      confirmationRequired: true,
    })
  }

  if (action === 'confirm_reschedule') {
    const pending = state.pendingAppointmentAction
    if (confirmed !== true) return res.status(400).json({ conversationId: session.conversationId, reply: 'Cần xác nhận rõ ràng trước khi đổi lịch.', confirmationRequired: true })
    if (!pending || pending.type !== 'reschedule' || Number(pending.appointmentId) !== Number(appointmentId)
      || pending.date !== date || pending.startTime !== String(startTime).slice(0, 5)) {
      return res.status(409).json({ conversationId: session.conversationId, reply: 'Yêu cầu đổi lịch không khớp tóm tắt hoặc đã hết. Hãy tra cứu và xác nhận lại.' })
    }

    const pendingAppointment = pending.appointment
    try {
      await sequelize.transaction(async (transaction) => {
        const appointment = await Appointment.findOne({
          where: { id: appointmentId, patientId: req.user.id },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
        if (!appointment) {
          const error = new Error('APPOINTMENT_NOT_FOUND')
          error.code = 'APPOINTMENT_NOT_FOUND'
          throw error
        }
        if (!canPatientManageAppointment(appointment)) {
          const error = new Error('APPOINTMENT_NOT_RESCHEDULABLE')
          error.code = 'APPOINTMENT_NOT_RESCHEDULABLE'
          throw error
        }
        const newKey = slotKey(appointment.doctorId, date, startTime)
        if (newKey === appointment.activeSlotKey) {
          const error = new Error('APPOINTMENT_SLOT_UNCHANGED')
          error.code = 'APPOINTMENT_SLOT_UNCHANGED'
          throw error
        }
        const busyByDate = await getBusySlotsByDate(appointment.doctorId, date, date)
        if (busyByDate.get(date)?.has(String(startTime).slice(0, 5))) {
          const error = new Error('NEW_SLOT_BUSY')
          error.code = 'NEW_SLOT_BUSY'
          throw error
        }
        const shifts = await WorkShift.findAll({
          where: { doctorId: appointment.doctorId, workDate: date, status: 'approved' },
          transaction,
        })
        const found = shifts.map((shift) => ({
          shift,
          slot: buildSlots(shift.startTime, shift.endTime, shift.slotMinutes)
            .find((item) => item.startTime === String(startTime).slice(0, 5)),
        })).find((item) => item.slot)
        if (!found || !dayjs(`${date} ${startTime}`).isAfter(dayjs())) {
          const error = new Error('NEW_SLOT_INVALID')
          error.code = 'NEW_SLOT_INVALID'
          throw error
        }
        await appointment.update({
          appointmentDate: date,
          startTime: found.slot.startTime,
          endTime: found.slot.endTime,
          shiftId: found.shift.id,
          activeSlotKey: newKey,
        }, { transaction })
      })
    } catch (error) {
      if (error.code === 'APPOINTMENT_NOT_FOUND') {
        return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy lịch hẹn thuộc tài khoản của bạn.' })
      }
      if (error.code === 'APPOINTMENT_NOT_RESCHEDULABLE') {
        state.pendingAppointmentAction = null
        return res.status(409).json({ conversationId: session.conversationId, reply: 'Lịch đã hoàn thành, đã hủy hoặc không còn ở trạng thái có thể đổi.' })
      }
      if (error.code === 'APPOINTMENT_SLOT_UNCHANGED') {
        return res.status(409).json({ conversationId: session.conversationId, reply: 'Lịch hẹn đã ở đúng khung giờ này; không thực hiện đổi lặp.' })
      }
      if (error.code === 'NEW_SLOT_BUSY' || error.code === 'NEW_SLOT_INVALID' || error.name === 'SequelizeUniqueConstraintError') {
        state.pendingAppointmentAction = null
        return res.status(409).json({ conversationId: session.conversationId, reply: 'Khung giờ mới vừa hết trống hoặc không còn hợp lệ. Hãy tra cứu giờ khác.', slotExpiredOrUnavailable: true })
      }
      throw error
    }
    state.pendingAppointmentAction = null
    return res.json({
      conversationId: session.conversationId,
      reply: 'Backend đã xác nhận đổi lịch thành công.',
      updatedAppointment: {
        ...pendingAppointment,
        date,
        startTime: pending.startTime,
        endTime: pending.newEndTime,
      },
      operation: 'rescheduled',
    })
  }

  if (action === 'slots' || (!action && !/giữ chỗ|hold/.test(normalizedMessage) && /lịch trống|khung giờ|slot/.test(normalizedMessage) && effectiveDoctorId)) {
    if (!effectiveDate) {
      return res.json({
        conversationId: session.conversationId,
        reply: 'Bạn vui lòng cho biết ngày muốn khám để tôi lấy khung giờ thực tế từ hệ thống.',
        needs: ['date'],
        suggestions: ['Ngày mai', 'Hôm nay', 'Chọn ngày khác'],
      })
    }
    const result = await getRealSlots(effectiveDoctorId, effectiveDate)
    if (result.error) return res.status(404).json({ conversationId: session.conversationId, reply: result.error })
    const availableSlots = result.slots.filter((slot) => slot.available)
    if (!availableSlots.length) {
      const alternatives = await findDoctors(state)
      return res.json({
        conversationId: session.conversationId,
        reply: `Ngày ${dayjs(effectiveDate).format('DD/MM/YYYY')} không còn khung giờ trống cho bác sĩ này.`,
        needs: ['alternativeDateOrDoctor'],
        slots: [],
        alternativeDoctors: alternatives.filter((doctor) => doctor.id !== Number(effectiveDoctorId)),
        suggestions: ['Chọn ngày khác', 'Xem bác sĩ thay thế'],
      })
    }
    state.doctorId = effectiveDoctorId
    state.requestedDate = effectiveDate
    return res.json({
      conversationId: session.conversationId,
      reply: `Khung giờ thực tế còn trống ngày ${dayjs(effectiveDate).format('DD/MM/YYYY')}: ${availableSlots.slice(0, 8).map((slot) => slot.startTime).join(', ')}.`,
      slots: availableSlots,
      doctorId: effectiveDoctorId,
      date: effectiveDate,
      suggestions: ['Chọn giờ', 'Chọn ngày khác', 'Xem bác sĩ thay thế'],
    })
  }

  if (action === 'hold' || (effectiveDoctorId && effectiveDate && effectiveStartTime && /giữ chỗ|hold|đặt lịch/.test(normalizedMessage) && !confirmed)) {
    if (!effectiveProfileId || !state.reason) {
      return res.status(400).json({
        conversationId: session.conversationId,
        reply: 'Trước khi giữ chỗ, vui lòng chọn hồ sơ bệnh nhân và cung cấp lý do khám.',
        needs: [!effectiveProfileId ? 'profileId' : null, !state.reason ? 'reason' : null].filter(Boolean),
        confirmationRequired: false,
      })
    }
    const profile = await PatientProfile.findOne({ where: { id: effectiveProfileId, userId: req.user.id } })
    if (!profile) return res.status(400).json({ conversationId: session.conversationId, reply: 'Hồ sơ khám không hợp lệ hoặc không thuộc tài khoản của bạn.' })
    const hold = await createSlotHold(req, effectiveDoctorId, effectiveDate, effectiveStartTime)
    if (hold.status !== 201) {
      const alternatives = await findDoctors(state)
      return res.status(hold.status).json({
        conversationId: session.conversationId,
        reply: hold.message,
        slotsExpiredOrUnavailable: true,
        alternativeDoctors: alternatives.filter((doctor) => doctor.id !== Number(effectiveDoctorId)),
        suggestions: ['Chọn giờ khác', 'Xem bác sĩ thay thế', 'Chọn ngày khác'],
      })
    }
    state.holdId = hold.holdId
    state.holdExpiresAt = hold.expiresAt
    state.doctorId = effectiveDoctorId
    state.profileId = effectiveProfileId
    state.requestedDate = effectiveDate
    state.requestedStartTime = effectiveStartTime
    state.holdSummary = {
      doctorId: effectiveDoctorId,
      profileId: effectiveProfileId,
      profileName: profile.fullName,
      date: effectiveDate,
      startTime: hold.startTime,
      endTime: hold.endTime,
      reason: state.reason,
    }
    const doctor = await Doctor.findOne({
      where: { id: effectiveDoctorId, approvalStatus: 'approved' },
      include: [
        { model: User, as: 'user', where: { status: 'active' }, attributes: ['fullName'] },
        { model: Specialty, as: 'specialty', attributes: ['name'] },
      ],
    })
    return res.status(201).json({
      conversationId: session.conversationId,
      reply: `Đã giữ chỗ đến ${dayjs(hold.expiresAt).format('HH:mm DD/MM/YYYY')}. Vui lòng xác nhận trước khi hệ thống tạo lịch.`,
      holdId: hold.holdId,
      expiresAt: hold.expiresAt,
      slot: { doctorId: effectiveDoctorId, date: effectiveDate, startTime: hold.startTime, endTime: hold.endTime },
      bookingSummary: {
        doctorName: doctor?.user?.fullName,
        specialty: doctor?.specialty?.name,
        profileName: profile.fullName,
        date: effectiveDate,
        startTime: hold.startTime,
        endTime: hold.endTime,
        reason: state.reason,
        fee: doctor ? Number(doctor.consultationFee) : null,
      },
      confirmationRequired: true,
      suggestions: ['Xác nhận đặt lịch', 'Chọn giờ khác', 'Hủy giữ chỗ'],
    })
  }

  const specialties = await Specialty.findAll({
    where: { isActive: true },
    attributes: ['id', 'name', 'description'],
  })
  const explicitlyMatched = specialties.find((specialty) => normalizedMessage.includes(specialty.name.toLowerCase()))
  const suggested = await matchSpecialty(specialties, normalizedMessage)
  const matchedSpecialty = explicitlyMatched || suggested
  if (matchedSpecialty) {
    state.specialtyId = matchedSpecialty.id
    state.specialtyName = matchedSpecialty.name
  }

  const extractedArea = extractArea(message)
  if (extractedArea) state.area = extractedArea
  const fees = extractFee(message)
  if (fees.minFee !== null) state.minFee = fees.minFee
  if (fees.maxFee !== null) state.maxFee = fees.maxFee
  if (/đau|mỏi|khó chịu|nổi mẩn|ho|sốt|buồn nôn|chóng mặt|ngứa|tiêu/.test(normalizedMessage)) state.symptoms = message
  if (/đặt lịch|khám bác sĩ|muốn khám/.test(normalizedMessage)) state.intent = 'booking'

  if (action === 'confirm_booking' && confirmed !== true) {
    return res.status(400).json({
      conversationId: session.conversationId,
      reply: 'Cần xác nhận rõ ràng trước khi đặt lịch.',
      confirmationRequired: true,
    })
  }

  if (confirmed === true && (action === 'confirm_booking' || /xác nhận đặt lịch|đặt lịch/.test(normalizedMessage))) {
    const bookingDoctorId = Number(doctorId || state.doctorId)
    const bookingProfileId = Number(profileId || state.profileId)
    const bookingDate = date || state.requestedDate
    const bookingStartTime = String(startTime || state.requestedStartTime || '').slice(0, 5)
    const bookingReason = String(reason ?? state.reason ?? '').trim().slice(0, 500)
    const bookingHoldId = holdId || state.holdId

    if (!bookingHoldId || !bookingDoctorId || !bookingProfileId || !bookingDate || !bookingStartTime || !bookingReason) {
      return res.status(400).json({
        conversationId: session.conversationId,
        reply: 'Thiếu hồ sơ, lý do khám hoặc thông tin giữ chỗ. Vui lòng hoàn thiện tóm tắt trước khi xác nhận.',
        needs: [
          !bookingProfileId ? 'profileId' : null,
          !bookingReason ? 'reason' : null,
          !bookingHoldId ? 'holdId' : null,
        ].filter(Boolean),
        confirmationRequired: false,
      })
    }

    const key = slotKey(bookingDoctorId, bookingDate, bookingStartTime)
    const existing = await Appointment.findOne({
      where: { patientId: req.user.id, activeSlotKey: key },
    })
    if (existing) {
      state.completedAppointment = { id: existing.id, code: existing.code }
      return res.json({
        conversationId: session.conversationId,
        reply: `Lịch hẹn đã được tạo trước đó. Mã lịch hẹn: ${existing.code}.`,
        appointmentId: existing.id,
        appointment: { id: existing.id, code: existing.code },
        idempotent: true,
      })
    }

    const doctor = await Doctor.findOne({
      where: { id: bookingDoctorId, approvalStatus: 'approved' },
      include: [{ model: User, as: 'user', where: { status: 'active' }, attributes: ['id'] }],
    })
    if (!doctor) return res.status(404).json({ conversationId: session.conversationId, reply: 'Không tìm thấy bác sĩ phù hợp để đặt lịch.', suggestions: ['Tìm bác sĩ'] })
    const profile = await PatientProfile.findOne({ where: { id: bookingProfileId, userId: req.user.id } })
    if (!profile) return res.status(400).json({ conversationId: session.conversationId, reply: 'Hồ sơ khám không hợp lệ hoặc không thuộc tài khoản của bạn.' })
    const shifts = await WorkShift.findAll({ where: { doctorId: bookingDoctorId, workDate: bookingDate, status: 'approved' } })
    const found = shifts.map((shift) => ({
      shift,
      slot: buildSlots(shift.startTime, shift.endTime, shift.slotMinutes)
        .find((slot) => slot.startTime === bookingStartTime),
    })).find((item) => item.slot)
    if (!found) return res.status(409).json({ conversationId: session.conversationId, reply: 'Khung giờ không còn thuộc ca làm việc đã duyệt. Vui lòng tra cứu lại slot.', slotExpiredOrUnavailable: true })
    if (!dayjs(`${bookingDate} ${found.slot.startTime}`).isAfter(dayjs())) {
      return res.status(409).json({ conversationId: session.conversationId, reply: 'Khung giờ đã qua. Vui lòng chọn giờ khác.', slotExpiredOrUnavailable: true })
    }

    let appointment
    try {
      appointment = await sequelize.transaction(async (transaction) => {
        const hold = await SlotHold.findOne({
          where: {
            id: bookingHoldId,
            patientId: req.user.id,
            doctorId: bookingDoctorId,
            appointmentDate: bookingDate,
            startTime: bookingStartTime,
            holdKey: key,
            expiresAt: { [Op.gt]: new Date() },
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
        if (!hold) {
          const error = new Error('SLOT_HOLD_EXPIRED')
          error.code = 'SLOT_HOLD_EXPIRED'
          throw error
        }
        if (new Date(hold.expiresAt) <= new Date()) {
          const error = new Error('SLOT_HOLD_EXPIRED')
          error.code = 'SLOT_HOLD_EXPIRED'
          throw error
        }

        const lockedShift = await WorkShift.findOne({
          where: {
            id: found.shift.id,
            doctorId: bookingDoctorId,
            workDate: bookingDate,
            status: 'approved',
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
        if (!lockedShift || !buildSlots(lockedShift.startTime, lockedShift.endTime, lockedShift.slotMinutes)
          .some((slot) => slot.startTime === bookingStartTime)) {
          const error = new Error('SLOT_NO_LONGER_AVAILABLE')
          error.code = 'SLOT_NO_LONGER_AVAILABLE'
          throw error
        }

        const created = await Appointment.create({
          code: `DL${Date.now().toString().slice(-10)}${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          patientId: req.user.id,
          doctorId: bookingDoctorId,
          shiftId: lockedShift.id,
          profileId: bookingProfileId,
          appointmentDate: bookingDate,
          startTime: found.slot.startTime,
          endTime: found.slot.endTime,
          reason: bookingReason,
          fee: doctor.consultationFee,
          activeSlotKey: key,
        }, { transaction })
        await hold.destroy({ transaction })
        return created
      })
    } catch (error) {
      if (error.code === 'SLOT_HOLD_EXPIRED') {
        const duplicate = await Appointment.findOne({ where: { patientId: req.user.id, activeSlotKey: key } })
        if (duplicate) {
          state.completedAppointment = { id: duplicate.id, code: duplicate.code }
          return res.json({
            conversationId: session.conversationId,
            reply: `Lịch hẹn đã được tạo trước đó. Mã lịch hẹn: ${duplicate.code}.`,
            appointmentId: duplicate.id,
            appointment: { id: duplicate.id, code: duplicate.code },
            idempotent: true,
          })
        }
        return res.status(409).json({
          conversationId: session.conversationId,
          reply: 'Giữ chỗ đã hết hạn hoặc không còn thuộc bạn. Vui lòng chọn giờ và giữ chỗ lại.',
          slotExpiredOrUnavailable: true,
          suggestions: ['Tra cứu lại khung giờ', 'Chọn bác sĩ thay thế'],
        })
      }
      if (error.name === 'SequelizeUniqueConstraintError') {
        const duplicate = await Appointment.findOne({ where: { patientId: req.user.id, activeSlotKey: key } })
        if (duplicate) {
          state.completedAppointment = { id: duplicate.id, code: duplicate.code }
          return res.json({
            conversationId: session.conversationId,
            reply: `Lịch hẹn đã được tạo trước đó. Mã lịch hẹn: ${duplicate.code}.`,
            appointmentId: duplicate.id,
            appointment: { id: duplicate.id, code: duplicate.code },
            idempotent: true,
          })
        }
        return res.status(409).json({
          conversationId: session.conversationId,
          reply: 'Khung giờ vừa được đặt. Vui lòng tra cứu slot mới trước khi thử lại.',
          slotExpiredOrUnavailable: true,
          suggestions: ['Tra cứu lại khung giờ', 'Chọn bác sĩ thay thế'],
        })
      }
      if (error.code === 'SLOT_NO_LONGER_AVAILABLE') {
        return res.status(409).json({
          conversationId: session.conversationId,
          reply: 'Ca làm hoặc khung giờ không còn khả dụng. Vui lòng tra cứu lại slot.',
          slotExpiredOrUnavailable: true,
          suggestions: ['Tra cứu lại khung giờ', 'Chọn bác sĩ thay thế'],
        })
      }
      throw error
    }

    state.completedAppointment = { id: appointment.id, code: appointment.code }
    return res.status(201).json({
      conversationId: session.conversationId,
      reply: `Đặt lịch thành công. Mã lịch hẹn: ${appointment.code}.`,
      appointmentId: appointment.id,
      appointment: { id: appointment.id, code: appointment.code },
      suggestions: ['Xem lịch hẹn'],
    })
  }

  if (/lịch hẹn|lịch khám|đổi lịch|hủy lịch|trạng thái/.test(normalizedMessage) && !/tìm bác sĩ|đặt lịch/.test(normalizedMessage)) {
    const items = await Appointment.findAll({
      where: { patientId: req.user.id },
      include: appointmentActionInclude,
      order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']],
      limit: 5,
    })
    if (!items.length) return res.json({ conversationId: session.conversationId, reply: 'Bạn chưa có lịch hẹn nào thuộc tài khoản này.', suggestions: ['Tìm bác sĩ', 'Đặt lịch khám'] })
    const appointments = items.map(appointmentSummary)
    const text = appointments.map((appointment) => `${appointment.code}: ${appointment.doctorName || 'Bác sĩ'} — ${appointment.facility || 'Cơ sở chưa cập nhật'} — ${dayjs(appointment.date).format('DD/MM/YYYY')} ${appointment.startTime}-${appointment.endTime} — ${appointment.status}`).join('\n')
    return res.json({
      conversationId: session.conversationId,
      reply: `Các lịch hẹn gần đây:\n${text}\nMọi thay đổi cần được xác nhận trên luồng thao tác lịch hẹn.`,
      appointments,
      suggestions: ['Xem lịch hẹn', 'Đổi lịch', 'Hủy lịch'],
    })
  }

  if (/đặt lịch|khám|bác sĩ|chuyên khoa|tìm/.test(normalizedMessage)) {
    if (!matchedSpecialty && /triệu chứng|bị|đau|khó chịu|ho|sốt|ngứa|chóng mặt/.test(normalizedMessage)) {
      return res.json({
        conversationId: session.conversationId,
        reply: `Bạn chưa mô tả đủ để gợi ý chuyên khoa chính xác. Hãy cho biết triệu chứng cụ thể, mức độ và diễn tiến, khu vực khám, giá mong muốn hoặc thời gian phù hợp. ${disclaimer}`,
        needs: ['symptoms', 'area', 'fee', 'date'],
        state: {
          symptoms: state.symptoms || null,
          specialtyName: state.specialtyName || null,
          area: state.area || null,
          requestedDate: state.requestedDate || null,
          requestedStartTime: state.requestedStartTime || null,
          minFee: state.minFee ?? null,
          maxFee: state.maxFee ?? null,
        },
        suggestions: specialties.slice(0, 6).map((specialty) => specialty.name),
      })
    }
    if (!matchedSpecialty && /chuyên khoa|đặt lịch|khám bác sĩ/.test(normalizedMessage)) {
      return res.json({
        conversationId: session.conversationId,
        reply: `Bạn muốn khám chuyên khoa nào hoặc vui lòng mô tả triệu chứng để tôi gợi ý chuyên khoa phù hợp. ${disclaimer}`,
        needs: ['specialtyOrSymptoms'],
        state: {
          symptoms: state.symptoms || null,
          area: state.area || null,
          requestedDate: state.requestedDate || null,
          minFee: state.minFee ?? null,
          maxFee: state.maxFee ?? null,
        },
        specialties: specialties.map((specialty) => ({ id: specialty.id, name: specialty.name, description: specialty.description })),
        suggestions: specialties.slice(0, 6).map((specialty) => specialty.name),
      })
    }

    const doctors = await findDoctors(state)
    if (!doctors.length) {
      const missing = []
      if (!state.area) missing.push('khu vực')
      if (!state.requestedDate) missing.push('ngày hoặc khung giờ mong muốn')
      return res.json({
        conversationId: session.conversationId,
        reply: `Hiện chưa tìm thấy bác sĩ thực tế phù hợp${matchedSpecialty ? ` với chuyên khoa ${matchedSpecialty.name}` : ''}${state.area ? ` tại ${state.area}` : ''}${state.requestedDate ? ` vào ${dayjs(state.requestedDate).format('DD/MM/YYYY')}` : ''}. Bạn có thể đổi khu vực, mức phí hoặc thời gian.`,
        needs: missing,
        state: {
          symptoms: state.symptoms || null,
          specialtyId: state.specialtyId || null,
          specialtyName: state.specialtyName || null,
          area: state.area || null,
          minFee: state.minFee ?? null,
          maxFee: state.maxFee ?? null,
          requestedDate: state.requestedDate || null,
          requestedStartTime: state.requestedStartTime || null,
          reason: state.reason || null,
        },
        suggestions: ['Tìm khu vực khác', 'Chọn khoảng phí khác', 'Xem tất cả bác sĩ'],
      })
    }

    const specialtyText = matchedSpecialty ? ` Chuyên khoa gợi ý: ${matchedSpecialty.name}${matchedSpecialty.description ? ` — ${matchedSpecialty.description}` : ''}. Đây là gợi ý dựa trên yêu cầu, không phải chẩn đoán.` : ''
    const preferenceText = [
      state.area ? `khu vực ${state.area}` : null,
      state.requestedDate ? `ngày ${dayjs(state.requestedDate).format('DD/MM/YYYY')}` : null,
      state.maxFee ? `phí không quá ${state.maxFee.toLocaleString('vi-VN')} đồng` : null,
    ].filter(Boolean).join(', ')
    return res.json({
      conversationId: session.conversationId,
      reply: `Tôi tìm thấy ${doctors.length} bác sĩ phù hợp từ dữ liệu hệ thống${preferenceText ? ` cho ${preferenceText}` : ''}.${specialtyText} ${disclaimer}`,
      state: {
        symptoms: state.symptoms || null,
        specialtyId: state.specialtyId || null,
        specialtyName: state.specialtyName || null,
        area: state.area || null,
        minFee: state.minFee ?? null,
        maxFee: state.maxFee ?? null,
        requestedDate: state.requestedDate || null,
        requestedStartTime: state.requestedStartTime || null,
        reason: state.reason || null,
      },
      specialty: matchedSpecialty ? { id: matchedSpecialty.id, name: matchedSpecialty.name, description: matchedSpecialty.description } : null,
      doctors,
      suggestions: ['Xem lịch trống', 'Chọn bác sĩ khác', 'Đặt lịch thủ công'],
    })
  }

  if (state.specialtyName || state.area || state.requestedDate || state.symptoms) {
    const summary = [
      state.symptoms ? `Triệu chứng bạn mô tả: ${state.symptoms}` : null,
      state.specialtyName ? `Chuyên khoa gợi ý: ${state.specialtyName}` : null,
      state.area ? `Khu vực: ${state.area}` : null,
      state.requestedDate ? `Thời gian: ${dayjs(state.requestedDate).format('DD/MM/YYYY')}` : null,
      state.maxFee ? `Mức phí tối đa: ${state.maxFee.toLocaleString('vi-VN')} đồng` : null,
    ].filter(Boolean).join('\n')
    return res.json({
      conversationId: session.conversationId,
      reply: `Tôi đã ghi nhớ thông tin trong phiên này:\n${summary}\nBạn muốn tìm bác sĩ, xem khung giờ hay đặt lịch thủ công? ${disclaimer}`,
      state,
      suggestions: ['Tìm bác sĩ', 'Xem khung giờ', 'Đặt lịch thủ công'],
    })
  }

  return res.json({
    conversationId: session.conversationId,
    reply: `Bạn vui lòng mô tả triệu chứng, chuyên khoa hoặc nhu cầu tìm bác sĩ. Có thể kèm khu vực, mức phí và thời gian mong muốn. ${disclaimer}`,
    needs: ['symptomsOrSpecialty', 'area', 'fee', 'date'],
    specialties: specialties.map((specialty) => ({ id: specialty.id, name: specialty.name, description: specialty.description })),
    suggestions: ['Tìm bác sĩ', 'Xem chuyên khoa', 'Tra cứu lịch hẹn'],
  })
}
