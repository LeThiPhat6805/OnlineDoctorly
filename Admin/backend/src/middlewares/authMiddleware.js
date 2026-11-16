import jwt from 'jsonwebtoken'
import User from '../models/User.js'

// Xác định người dùng từ token
export const authenticate = async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ message: 'Chưa đăng nhập' })

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findByPk(payload.id)
    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'Tài khoản không hợp lệ' })
    }
    req.user = user
    next()
  } catch {
    res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' })
  }
}

// Kiểm tra quyền: authorize('admin')
export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Không có quyền truy cập' })
  }
  next()
}