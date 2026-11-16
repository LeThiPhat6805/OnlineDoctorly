import { Router } from 'express'
import { body } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { makeRegister, makeLogin, me } from '../controllers/authController.js'

const router = Router()

// Không có mã -> bác sĩ. Có mã đúng -> admin. Có mã sai -> từ chối.
const resolveRole = (req, res, next) => {
  const sent = (req.body.adminKey || '').trim()

  if (!sent) {
    req.assignedRole = 'doctor'
    return next()
  }

  const key = process.env.ADMIN_REGISTER_KEY
  if (!key || sent !== key) {
    return res.status(403).json({ message: 'Mã đăng ký quản trị không đúng' })
  }
  req.assignedRole = 'admin'
  next()
}

router.post(
  '/register',
  [
    body('fullName').trim().notEmpty().withMessage('Vui lòng nhập họ tên'),
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('password').isLength({ min: 8 }).withMessage('Mật khẩu tối thiểu 8 ký tự'),
  ],
  validate,
  resolveRole,
  makeRegister(null)
)

router.post(
  '/login',
  [
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('password').notEmpty().withMessage('Vui lòng nhập mật khẩu'),
  ],
  validate,
  makeLogin(['admin', 'doctor'])
)

router.get('/me', authenticate, authorize('admin', 'doctor'), me)

export default router