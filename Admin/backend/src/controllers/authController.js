import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Op } from 'sequelize'
import { User, Doctor, PatientProfile } from '../models/index.js'

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })

// role do server truyền vào, KHÔNG lấy từ req.body
export const makeRegister = (fixedRole) => async (req, res) => {
  const { fullName, email, password } = req.body
  const phone = req.body.phone || null
  const role = fixedRole ?? req.assignedRole // fixedRole = null thì lấy từ middleware

  const exists = await User.findOne({
    where: phone ? { [Op.or]: [{ email }, { phone }] } : { email },
  })
  if (exists) {
    return res.status(409).json({ message: 'Email hoặc số điện thoại đã được sử dụng' })
  }

  const user = await User.create({
    fullName,
    email,
    phone,
    passwordHash: await bcrypt.hash(password, 10),
    role,
  })

  // Bác sĩ mới đăng ký: tạo sẵn hồ sơ trống, chờ admin duyệt
  if (role === 'doctor') {
    await Doctor.create({ userId: user.id })
  }

  // Bệnh nhân mới: tạo hồ sơ "bản thân" mặc định (Nhóm 3)
  if (role === 'user') {
    await PatientProfile.create({
      userId: user.id,
      fullName: user.fullName,
      relationship: 'self',
      isDefault: true,
    })
  }

  res.status(201).json({
    message: 'Đăng ký thành công',
    token: signToken(user),
    user: user.toSafeJSON(),
  })
}

// Đăng nhập: chỉ chấp nhận các role được phép ở cổng này
export const makeLogin = (allowedRoles) => async (req, res) => {
  const { email, password } = req.body

  const user = await User.findOne({ where: { email } })
  const ok = user && (await bcrypt.compare(password, user.passwordHash))

  // Cùng một thông báo cho sai email, sai mật khẩu, sai cổng
  if (!ok || !allowedRoles.includes(user.role)) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' })
  }
  if (user.status !== 'active') {
    return res.status(403).json({ message: 'Tài khoản đã bị khóa' })
  }

  res.json({
    message: 'Đăng nhập thành công',
    token: signToken(user),
    user: user.toSafeJSON(),
  })
}

// Trả về thông tin người đang đăng nhập (dùng sau middleware authenticate)
export const me = (req, res) => {
  res.json({ user: req.user.toSafeJSON() })
}