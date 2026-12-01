import { Router } from 'express'
import { body, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  listSpecialties,
  createSpecialty,
  updateSpecialty,
  deleteSpecialty,
} from '../controllers/specialtyController.js'

const router = Router()

// Toàn bộ route trong file này chỉ dành cho admin
router.use(authenticate, authorize('admin'))

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

router.get('/', listSpecialties)

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Vui lòng nhập tên chuyên khoa')
      .isLength({ max: 100 }).withMessage('Tên tối đa 100 ký tự'),
    body('description').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  createSpecialty
)

router.put(
  '/:id',
  [
    idRule,
    body('name').optional().trim().notEmpty().withMessage('Tên không được để trống')
      .isLength({ max: 100 }).withMessage('Tên tối đa 100 ký tự'),
    body('isActive').optional().isBoolean().withMessage('isActive phải là true/false'),
  ],
  validate,
  updateSpecialty
)

router.delete('/:id', [idRule], validate, deleteSpecialty)

export default router