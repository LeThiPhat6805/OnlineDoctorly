/**
 * Controller hồ sơ người thân (Nhóm 3)
 * CRUD /api/profiles  — chỉ thao tác trên hồ sơ của chính user đang đăng nhập.
 */
import { sequelize } from '../config/data.js'
import { PatientProfile } from '../models/index.js'

// ─────────────────────────────────────────────
// GET /api/profiles
// ─────────────────────────────────────────────
export const listProfiles = async (req, res) => {
  const items = await PatientProfile.findAll({
    where: { userId: req.user.id },
    order: [['isDefault', 'DESC'], ['createdAt', 'ASC']],
  })
  res.json({ items })
}

// ─────────────────────────────────────────────
// POST /api/profiles
// ─────────────────────────────────────────────
export const createProfile = async (req, res) => {
  const { fullName, relationship, gender, dateOfBirth, phone, isDefault } = req.body

  const item = await sequelize.transaction(async (t) => {
    // Nếu đặt làm mặc định thì bỏ mặc định cũ
    if (isDefault) {
      await PatientProfile.update(
        { isDefault: false },
        { where: { userId: req.user.id }, transaction: t }
      )
    }
    return PatientProfile.create(
      { userId: req.user.id, fullName, relationship, gender, dateOfBirth, phone, isDefault: !!isDefault },
      { transaction: t }
    )
  })

  res.status(201).json({ message: 'Đã thêm hồ sơ', item })
}

// ─────────────────────────────────────────────
// GET /api/profiles/:id
// ─────────────────────────────────────────────
export const getProfile = async (req, res) => {
  const item = await PatientProfile.findOne({
    where: { id: req.params.id, userId: req.user.id },
  })
  if (!item) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })
  res.json({ item })
}

// ─────────────────────────────────────────────
// PUT /api/profiles/:id
// ─────────────────────────────────────────────
export const updateProfile = async (req, res) => {
  const item = await PatientProfile.findOne({
    where: { id: req.params.id, userId: req.user.id },
  })
  if (!item) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  const { fullName, relationship, gender, dateOfBirth, phone, isDefault } = req.body

  await sequelize.transaction(async (t) => {
    if (isDefault && !item.isDefault) {
      await PatientProfile.update(
        { isDefault: false },
        { where: { userId: req.user.id }, transaction: t }
      )
    }
    await item.update(
      {
        ...(fullName     !== undefined && { fullName }),
        ...(relationship !== undefined && { relationship }),
        ...(gender       !== undefined && { gender }),
        ...(dateOfBirth  !== undefined && { dateOfBirth }),
        ...(phone        !== undefined && { phone }),
        ...(isDefault    !== undefined && { isDefault: !!isDefault }),
      },
      { transaction: t }
    )
  })

  res.json({ message: 'Đã cập nhật hồ sơ', item })
}

// ─────────────────────────────────────────────
// DELETE /api/profiles/:id
// ─────────────────────────────────────────────
export const deleteProfile = async (req, res) => {
  const item = await PatientProfile.findOne({
    where: { id: req.params.id, userId: req.user.id },
  })
  if (!item) return res.status(404).json({ message: 'Không tìm thấy hồ sơ' })

  // Không cho xóa hồ sơ "bản thân" (relationship = self)
  if (item.relationship === 'self') {
    return res.status(400).json({ message: 'Không thể xóa hồ sơ bản thân' })
  }

  await item.destroy()
  res.json({ message: 'Đã xóa hồ sơ' })
}
