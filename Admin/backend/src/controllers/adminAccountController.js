import bcrypt from 'bcryptjs'
import { UniqueConstraintError } from 'sequelize'
import { sequelize } from '../config/data.js'
import { Doctor, PatientProfile, User } from '../models/index.js'

const hashPassword = (password) => bcrypt.hash(password, 10)

const createUser = async ({ fullName, email, phone, password, role }, transaction) =>
  User.create(
    {
      fullName,
      email,
      phone: phone || null,
      passwordHash: await hashPassword(password),
      role,
    },
    { transaction }
  )

export const createAdminDoctor = async (req, res) => {
  try {
    const item = await sequelize.transaction(async (transaction) => {
      const user = await createUser({ ...req.body, role: 'doctor' }, transaction)
      const doctor = await Doctor.create({ userId: user.id }, { transaction })
      return { user: user.toSafeJSON(), doctor }
    })
    res.status(201).json({ message: 'Đã tạo tài khoản bác sĩ', item })
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ message: 'Email hoặc số điện thoại đã được sử dụng' })
    }
    throw error
  }
}

export const createAdminPatient = async (req, res) => {
  try {
    const item = await sequelize.transaction(async (transaction) => {
      const user = await createUser({ ...req.body, role: 'user' }, transaction)
      const profile = await PatientProfile.create(
        {
          userId: user.id,
          fullName: user.fullName,
          phone: user.phone,
          relationship: 'self',
          isDefault: true,
        },
        { transaction }
      )
      return { user: user.toSafeJSON(), profile }
    })
    res.status(201).json({ message: 'Đã tạo tài khoản bệnh nhân', item })
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ message: 'Email hoặc số điện thoại đã được sử dụng' })
    }
    throw error
  }
}
