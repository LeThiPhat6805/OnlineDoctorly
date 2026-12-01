import { Router } from 'express'
import { body, param, query } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { createAdminPatient } from '../controllers/adminAccountController.js'
import { listPatients, lockPatient } from '../controllers/patientAdminController.js'

const router = Router()
router.use(authenticate, authorize('admin'))

router.get(
  '/',
  [
    query('search').optional().trim().isLength({ max: 150 }).withMessage('Từ khóa tìm kiếm quá dài'),
    query('status').optional().isIn(['active', 'locked']).withMessage('Trạng thái không hợp lệ'),
    query('page').optional().isInt({ min: 1 }).withMessage('Trang không hợp lệ'),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Số dòng mỗi trang phải từ 1 đến 50'),
  ],
  validate,
  listPatients
)
router.post(
  '/',
  [
    body('fullName').trim().notEmpty().isLength({ max: 100 }).withMessage('Họ tên tối đa 100 ký tự'),
    body('email').trim().toLowerCase().isEmail().withMessage('Email không hợp lệ'),
    body('phone')
      .optional({ values: 'falsy' })
      .matches(/^(0|\+84)\d{9}$/)
      .withMessage('Số điện thoại không hợp lệ'),
    body('password').isLength({ min: 8 }).withMessage('Mật khẩu tối thiểu 8 ký tự'),
  ],
  validate,
  createAdminPatient
)

router.patch(
  '/:id/lock',
  [
    param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ'),
    body('locked').isBoolean().withMessage('locked phải là true/false'),
  ],
  validate,
  lockPatient
)

export default router