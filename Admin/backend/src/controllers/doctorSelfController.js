import { Doctor, User, Specialty } from '../models/index.js'

const include = [
  { model: User, as: 'user', attributes: ['id', 'fullName', 'email', 'phone'] },
  { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
]

const findMine = (userId) => Doctor.findOne({ where: { userId }, include })

// GET /api/doctor/profile
export const getMyProfile = async (req, res) => {
  let doctor = await findMine(req.user.id)
  if (!doctor) {
    await Doctor.create({ userId: req.user.id })
    doctor = await findMine(req.user.id)
  }
  res.json({ item: doctor })
}

// PUT /api/doctor/profile
// Bác sĩ KHÔNG được tự đổi chuyên khoa, phí khám, trạng thái duyệt (admin quản lý)
export const updateMyProfile = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  const { degree, experienceYears, bio, clinicAddress, licenseNumber, phone } = req.body

  await doctor.update({
    ...(degree !== undefined && { degree }),
    ...(experienceYears !== undefined && { experienceYears }),
    ...(bio !== undefined && { bio }),
    ...(clinicAddress !== undefined && { clinicAddress }),
    ...(licenseNumber !== undefined && { licenseNumber }),
  })

  if (phone !== undefined) {
    await User.update({ phone: phone || null }, { where: { id: req.user.id } })
  }

  res.json({ message: 'Đã lưu hồ sơ', item: await findMine(req.user.id) })
}

// POST /api/doctor/profile/resubmit  (rejected -> pending)
export const resubmitProfile = async (req, res) => {
  const doctor = await Doctor.findOne({ where: { userId: req.user.id } })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  if (doctor.approvalStatus !== 'rejected') {
    return res.status(400).json({ message: 'Chỉ hồ sơ bị từ chối mới gửi lại được' })
  }
  await doctor.update({ approvalStatus: 'pending', rejectReason: null })
  res.json({ message: 'Đã gửi lại hồ sơ, vui lòng chờ duyệt', item: await findMine(req.user.id) })
}