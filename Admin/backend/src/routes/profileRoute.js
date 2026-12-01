/**
 * Routes hồ sơ người thân (Nhóm 3)
 */
import { Router } from 'express'
import { body, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  listProfiles, createProfile, getProfile, updateProfile, deleteProfile,
} from '../controllers/profileController.js'

const router = Router()
router.use(authenticate, authorize('user'))

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

const profileBodyRules = [
  body('fullName').trim().notEmpty().withMessage('Vui lòng nhập họ tên'),
  body('relationship')
    .isIn(['self', 'parent', 'child', 'spouse', 'other'])
    .withMessage('relationship: self|parent|child|spouse|other'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('gender: male|female|other'),
  body('dateOfBirth').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('dateOfBirth: YYYY-MM-DD'),
  body('phone').optional({ values: 'falsy' }).matches(/^(0|\+84)\d{9}$/).withMessage('Số điện thoại không hợp lệ'),
]

router.get('/', listProfiles)
router.post('/', profileBodyRules, validate, createProfile)
router.get('/:id', [idRule], validate, getProfile)
router.put('/:id', [idRule, ...profileBodyRules], validate, updateProfile)
router.delete('/:id', [idRule], validate, deleteProfile)

export default router
