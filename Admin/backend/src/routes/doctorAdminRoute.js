import { Router } from 'express'
import { body, param, query } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { createAdminDoctor } from '../controllers/adminAccountController.js'
import {
  listDoctors, getDoctor, updateDoctor, reviewDoctor, lockDoctor,
} from '../controllers/doctorAdminController.js'

const router = Router()
router.use(authenticate, authorize('admin'))

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

router.get(
  '/',
  [
    query('search').optional().trim().isLength({ max: 150 }).withMessage('Từ khóa tìm kiếm quá dài'),
    query('status').optional().isIn(['pending', 'approved', 'rejected']).withMessage('Trạng thái không hợp lệ'),
    query('specialtyId').optional().isInt({ min: 1 }).withMessage('Chuyên khoa không hợp lệ'),
  ],
  validate,
  listDoctors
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
  createAdminDoctor
)
router.get('/:id', [idRule], validate, getDoctor)

router.put(
  '/:id',
  [
    idRule,
    body('specialtyId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Chuyên khoa không hợp lệ'),
    body('consultationFee').optional().isInt({ min: 0 }).withMessage('Phí khám không hợp lệ'),
    body('experienceYears').optional().isInt({ min: 0, max: 80 }).withMessage('Số năm kinh nghiệm không hợp lệ'),
    body('degree').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Học vị tối đa 100 ký tự'),
    body('clinicAddress').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Địa chỉ tối đa 255 ký tự'),
    body('licenseNumber').optional({ values: 'falsy' }).trim().isLength({ max: 50 }).withMessage('Số chứng chỉ tối đa 50 ký tự'),
  ],
  validate,
  updateDoctor
)

router.patch(
  '/:id/approval',
  [
    idRule,
    body('status').isIn(['approved', 'rejected']).withMessage('Trạng thái không hợp lệ'),
    body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Lý do tối đa 255 ký tự'),
  ],
  validate,
  reviewDoctor
)

router.patch(
  '/:id/lock',
  [idRule, body('locked').isBoolean().withMessage('locked phải là true/false')],
  validate,
  lockDoctor
)

export default router