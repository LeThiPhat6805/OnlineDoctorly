import { Router } from 'express'
import { body, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { listPatients, lockPatient } from '../controllers/patientAdminController.js'

const router = Router()
router.use(authenticate, authorize('admin'))

router.get('/', listPatients)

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