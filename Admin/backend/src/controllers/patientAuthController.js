/**
 * Controller tài khoản bệnh nhân (Nhóm 2):
 * - PUT  /api/auth/profile
 * - PATCH /api/auth/password
 * - POST  /api/auth/forgot-password
 * - POST  /api/auth/reset-password
 */
import bcrypt from 'bcryptjs'
import { randomInt } from 'node:crypto'
import dayjs from 'dayjs'
import { Op } from 'sequelize'
import { sequelize } from '../config/data.js'
import { User, PasswordResetToken, PatientProfile } from '../models/index.js'
import { sendMail } from '../utils/mailer.js'

const MAX_OTP_ATTEMPTS = 5

// ─────────────────────────────────────────────
// PUT /api/auth/profile  (cần authenticate)
// ─────────────────────────────────────────────
export const updateProfile = async (req, res) => {
  const { fullName, gender, dateOfBirth, address, phone, avatarUrl } = req.body

  // Kiểm tra số điện thoại trùng với người khác
  if (phone) {
    const dup = await User.findOne({
      where: { phone, id: { [Op.ne]: req.user.id } },
    })
    if (dup) return res.status(409).json({ message: 'Số điện thoại đã được sử dụng' })
  }

  await req.user.update({
    ...(fullName    !== undefined && { fullName }),
    ...(gender      !== undefined && { gender }),
    ...(dateOfBirth !== undefined && { dateOfBirth }),
    ...(address     !== undefined && { address }),
    ...(phone       !== undefined && { phone: phone || null }),
    ...(avatarUrl   !== undefined && { avatarUrl }),
  })

  res.json({ message: 'Cập nhật hồ sơ thành công', user: req.user.toSafeJSON() })
}

// ─────────────────────────────────────────────
// PATCH /api/auth/password  (cần authenticate)
// ─────────────────────────────────────────────
export const changePassword = async (req, res) => {
  const { oldPassword, newPassword } = req.body

  const ok = await bcrypt.compare(oldPassword, req.user.passwordHash)
  if (!ok) return res.status(400).json({ message: 'Mật khẩu cũ không đúng' })

  await req.user.update({ passwordHash: await bcrypt.hash(newPassword, 10) })
  res.json({ message: 'Đổi mật khẩu thành công' })
}

// ─────────────────────────────────────────────
// POST /api/auth/forgot-password
// Không tiết lộ email có tồn tại hay không
// ─────────────────────────────────────────────
export const forgotPassword = async (req, res) => {
  const { email } = req.body

  // Luôn trả cùng một thông điệp để không lộ email
  const genericMsg = { message: 'Nếu email tồn tại, mã OTP đã được gửi (hạn 10 phút)' }

  const user = await User.findOne({ where: { email, role: 'user' } })
  if (!user) return res.json(genericMsg)

  // Tạo OTP 6 số
  const otp = String(randomInt(100000, 1000000))
  const tokenHash = await bcrypt.hash(otp, 10)
  const expiresAt = dayjs().add(10, 'minute').toDate()

  // Hủy các OTP cũ chưa hết hạn của user này
  await PasswordResetToken.destroy({ where: { userId: user.id, used: false } })

  await PasswordResetToken.create({ userId: user.id, tokenHash, expiresAt })

  // Gửi email (không block nếu thất bại)
  sendMail({
    to: user.email,
    subject: 'Mã OTP đặt lại mật khẩu Doctorly',
    html: `<p>Xin chào <b>${user.fullName}</b>,</p>
           <p>Mã OTP của bạn là: <b style="font-size:24px">${otp}</b></p>
           <p>Mã có hiệu lực trong <b>10 phút</b>. Không chia sẻ mã này với ai.</p>`,
  }).catch((e) => console.error('[OTP email error]', e.message))

  res.json(genericMsg)
}

// ─────────────────────────────────────────────
// POST /api/auth/reset-password
// Body: { email, otp, newPassword }
// ─────────────────────────────────────────────
export const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body

  const user = await User.findOne({ where: { email, role: 'user' } })
  if (!user) return res.status(400).json({ message: 'OTP không hợp lệ hoặc đã hết hạn' })

  const valid = await sequelize.transaction(async (transaction) => {
    const record = await PasswordResetToken.findOne({
      where: {
        userId: user.id,
        used: false,
        expiresAt: { [Op.gt]: new Date() },
      },
      order: [['id', 'DESC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    })
    if (!record) return false

    if (!(await bcrypt.compare(otp, record.tokenHash))) {
      const attempts = record.attempts + 1
      await record.update(
        { attempts, ...(attempts >= MAX_OTP_ATTEMPTS && { used: true }) },
        { transaction }
      )
      return false
    }

    await record.update({ used: true }, { transaction })
    await user.update(
      { passwordHash: await bcrypt.hash(newPassword, 10) },
      { transaction }
    )
    return true
  })

  if (!valid) return res.status(400).json({ message: 'OTP không hợp lệ hoặc đã hết hạn' })

  res.json({ message: 'Đặt lại mật khẩu thành công, vui lòng đăng nhập lại' })
}
