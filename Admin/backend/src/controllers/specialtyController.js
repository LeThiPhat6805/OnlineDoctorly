import { Op } from 'sequelize'
import { Specialty, Doctor } from '../models/index.js'

// GET /api/admin/specialties?search=&active=true|false
export const listSpecialties = async (req, res) => {
  const { search, active } = req.query
  const where = {}

  if (search) where.name = { [Op.like]: `%${search.trim()}%` }
  if (active === 'true') where.isActive = true
  if (active === 'false') where.isActive = false

  const specialties = await Specialty.findAll({
    where,
    order: [['name', 'ASC']],
  })

  // Đếm số bác sĩ theo từng chuyên khoa
  const items = await Promise.all(
    specialties.map(async (s) => ({
      ...s.toJSON(),
      doctorCount: await Doctor.count({ where: { specialtyId: s.id } }),
    }))
  )

  res.json({ items })
}

// POST /api/admin/specialties
export const createSpecialty = async (req, res) => {
  const { name, description, iconUrl } = req.body

  const exists = await Specialty.findOne({ where: { name } })
  if (exists) {
    return res.status(409).json({ message: 'Chuyên khoa này đã tồn tại' })
  }

  const specialty = await Specialty.create({ name, description, iconUrl })
  res.status(201).json({ message: 'Đã thêm chuyên khoa', item: specialty })
}

// PUT /api/admin/specialties/:id
export const updateSpecialty = async (req, res) => {
  const specialty = await Specialty.findByPk(req.params.id)
  if (!specialty) {
    return res.status(404).json({ message: 'Không tìm thấy chuyên khoa' })
  }

  const { name, description, iconUrl, isActive } = req.body

  if (name && name !== specialty.name) {
    const dup = await Specialty.findOne({ where: { name } })
    if (dup) return res.status(409).json({ message: 'Tên chuyên khoa đã tồn tại' })
  }

  await specialty.update({
    ...(name !== undefined && { name }),
    ...(description !== undefined && { description }),
    ...(iconUrl !== undefined && { iconUrl }),
    ...(isActive !== undefined && { isActive }),
  })

  res.json({ message: 'Đã cập nhật chuyên khoa', item: specialty })
}

// DELETE /api/admin/specialties/:id
export const deleteSpecialty = async (req, res) => {
  const specialty = await Specialty.findByPk(req.params.id)
  if (!specialty) {
    return res.status(404).json({ message: 'Không tìm thấy chuyên khoa' })
  }

  // Đang có bác sĩ thì không cho xóa, gợi ý tắt hoạt động
  const count = await Doctor.count({ where: { specialtyId: specialty.id } })
  if (count > 0) {
    return res.status(409).json({
      message: `Chuyên khoa đang có ${count} bác sĩ, hãy tắt hoạt động thay vì xóa`,
    })
  }

  await specialty.destroy()
  res.json({ message: 'Đã xóa chuyên khoa' })
}