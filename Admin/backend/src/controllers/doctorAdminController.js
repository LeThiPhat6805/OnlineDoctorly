import { Op } from 'sequelize'
import { Doctor, User, Specialty } from '../models/index.js'

const include = [
  { model: User, as: 'user', attributes: ['id', 'fullName', 'email', 'phone', 'status'] },
  { model: Specialty, as: 'specialty', attributes: ['id', 'name'] },
]

// GET /api/admin/doctors?search=&status=&specialtyId=
export const listDoctors = async (req, res) => {
  const { search, status, specialtyId } = req.query
  const where = {}
  if (status) where.approvalStatus = status
  if (specialtyId) where.specialtyId = specialtyId

  const userWhere = search
    ? { [Op.or]: [
        { fullName: { [Op.like]: `%${search.trim()}%` } },
        { email: { [Op.like]: `%${search.trim()}%` } },
      ] }
    : undefined

  const items = await Doctor.findAll({
    where,
    include: userWhere
      ? [{ ...include[0], where: userWhere }, include[1]]
      : include,
    order: [['createdAt', 'DESC']],
  })
  res.json({ items })
}

// GET /api/admin/doctors/:id
export const getDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.params.id, { include })
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })
  res.json({ item: doctor })
}

// PUT /api/admin/doctors/:id  (admin chỉnh hồ sơ)
export const updateDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.params.id)
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const { specialtyId, degree, experienceYears, bio, consultationFee, clinicAddress, licenseNumber } = req.body

  if (specialtyId) {
    const sp = await Specialty.findByPk(specialtyId)
    if (!sp) return res.status(404).json({ message: 'Chuyên khoa không tồn tại' })
  }

  await doctor.update({
    ...(specialtyId !== undefined && { specialtyId: specialtyId || null }),
    ...(degree !== undefined && { degree }),
    ...(experienceYears !== undefined && { experienceYears }),
    ...(bio !== undefined && { bio }),
    ...(consultationFee !== undefined && { consultationFee }),
    ...(clinicAddress !== undefined && { clinicAddress }),
    ...(licenseNumber !== undefined && { licenseNumber }),
  })
  res.json({ message: 'Đã cập nhật hồ sơ bác sĩ', item: await Doctor.findByPk(doctor.id, { include }) })
}

// PATCH /api/admin/doctors/:id/approval  { status: 'approved' | 'rejected', reason? }
export const reviewDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.params.id)
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  const { status, reason } = req.body

  if (status === 'approved' && !doctor.specialtyId) {
    return res.status(400).json({ message: 'Hãy gán chuyên khoa trước khi duyệt' })
  }
  if (status === 'rejected' && !reason?.trim()) {
    return res.status(400).json({ message: 'Vui lòng nhập lý do từ chối' })
  }

  await doctor.update({
    approvalStatus: status,
    rejectReason: status === 'rejected' ? reason.trim() : null,
  })
  res.json({ message: status === 'approved' ? 'Đã duyệt bác sĩ' : 'Đã từ chối hồ sơ', item: doctor })
}

// PATCH /api/admin/doctors/:id/lock  { locked: true|false }
export const lockDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.params.id)
  if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ' })

  await User.update(
    { status: req.body.locked ? 'locked' : 'active' },
    { where: { id: doctor.userId } }
  )
  res.json({ message: req.body.locked ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản' })
}