import { Router } from 'express'
import { body, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  listDoctors, getDoctor, updateDoctor, reviewDoctor, lockDoctor,
} from '../controllers/doctorAdminController.js'

const router = Router()
router.use(authenticate, authorize('admin'))

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

router.get('/', listDoctors)
router.get('/:id', [idRule], validate, getDoctor)

router.put(
  '/:id',
  [
    idRule,
    body('consultationFee').optional().isInt({ min: 0 }).withMessage('Phí khám không hợp lệ'),
    body('experienceYears').optional().isInt({ min: 0, max: 80 }).withMessage('Số năm kinh nghiệm không hợp lệ'),
  ],
  validate,
  updateDoctor
)

router.patch(
  '/:id/approval',
  [idRule, body('status').isIn(['approved', 'rejected']).withMessage('Trạng thái không hợp lệ')],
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