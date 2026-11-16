import { Router } from 'express'
import { body } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { getMyProfile, updateMyProfile, resubmitProfile } from '../controllers/doctorSelfController.js'

const router = Router()
router.use(authenticate, authorize('doctor'))

router.get('/profile', getMyProfile)

router.put(
  '/profile',
  [
    body('experienceYears').optional().isInt({ min: 0, max: 80 }).withMessage('Số năm kinh nghiệm không hợp lệ'),
    body('phone').optional({ values: 'falsy' }).matches(/^(0|\+84)\d{9}$/).withMessage('Số điện thoại không hợp lệ'),
  ],
  validate,
  updateMyProfile
)

router.post('/profile/resubmit', resubmitProfile)

export default router