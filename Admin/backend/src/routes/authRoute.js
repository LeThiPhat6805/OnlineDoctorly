import { Router } from 'express'
import { body } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate } from '../middlewares/authMiddleware.js'
import { makeRegister, makeLogin, me } from '../controllers/authController.js'

const router = Router()

router.post(
  '/register',
  [
    body('fullName').trim().notEmpty().withMessage('Vui lòng nhập họ tên'),
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('phone')
      .optional({ values: 'falsy' })
      .matches(/^(0|\+84)\d{9}$/)
      .withMessage('Số điện thoại không hợp lệ'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Mật khẩu tối thiểu 6 ký tự'),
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

export default router