/**
 * Routes tài khoản bệnh nhân (Nhóm 2)
 * Bổ sung vào /api/auth (không thay đổi các route cũ)
 */
import { Router } from 'express'
import { body } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate } from '../middlewares/authMiddleware.js'
import { makeRegister, makeLogin, me } from '../controllers/authController.js'
import {
  updateProfile, changePassword, forgotPassword, resetPassword,
} from '../controllers/patientAuthController.js'

const router = Router()

// ─── Route cũ (KHÔNG ĐỔI) ───────────────────
router.post(
  '/register',
  [
    body('fullName').trim().notEmpty().withMessage('Vui lòng nhập họ tên'),
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('phone')
      .optional({ values: 'falsy' })
      .matches(/^(0|\+84)\d{9}$/)
      .withMessage('Số điện thoại không hợp lệ'),
    body('password').isLength({ min: 6 }).withMessage('Mật khẩu tối thiểu 6 ký tự'),
  ],
  validate,
  makeRegister('user')
)

router.post(
  '/login',
  [
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('password').notEmpty().withMessage('Vui lòng nhập mật khẩu'),
  ],
  validate,
  makeLogin(['user'])
)

router.get('/me', authenticate, me)

// ─── Route mới (Nhóm 2) ─────────────────────

// Cập nhật thông tin cá nhân
router.put(
  '/profile',
  authenticate,
  [
    body('fullName').optional().trim().notEmpty().withMessage('Họ tên không được để trống'),
    body('gender').optional().isIn(['male', 'female', 'other']).withMessage('gender: male|female|other'),
    body('dateOfBirth').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('dateOfBirth: YYYY-MM-DD'),
    body('phone').optional({ values: 'falsy' }).matches(/^(0|\+84)\d{9}$/).withMessage('Số điện thoại không hợp lệ'),
    body('avatarUrl').optional({ values: 'falsy' }).isURL().withMessage('avatarUrl không hợp lệ'),
  ],
  validate,
  updateProfile
)

// Đổi mật khẩu
router.patch(
  '/password',
  authenticate,
  [
    body('oldPassword').notEmpty().withMessage('Vui lòng nhập mật khẩu cũ'),
    body('newPassword').isLength({ min: 6 }).withMessage('Mật khẩu mới tối thiểu 6 ký tự'),
  ],
  validate,
  changePassword
)

// Quên mật khẩu - gửi OTP
router.post(
  '/forgot-password',
  [body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ')],
  validate,
  forgotPassword
)

// Đặt lại mật khẩu bằng OTP
router.post(
  '/reset-password',
  [
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP gồm 6 chữ số'),
    body('newPassword').isLength({ min: 6 }).withMessage('Mật khẩu tối thiểu 6 ký tự'),
  ],
  validate,
  resetPassword
)

export default router
