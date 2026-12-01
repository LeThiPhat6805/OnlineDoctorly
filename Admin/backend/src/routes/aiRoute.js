import { Router } from 'express'
import { body } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { chatWithAssistant } from '../controllers/aiController.js'

const router = Router()
router.use(authenticate, authorize('user'))
router.post('/chat', [
  body('message').trim().notEmpty().isLength({ max: 1000 }),
  body('conversationId').optional().isString().trim().isLength({ min: 8, max: 128 }),
  body('confirmed').optional().isBoolean(),
  body('action').optional().isIn([
    'slots',
    'hold',
    'confirm_booking',
    'decline_booking',
    'list_appointments',
    'prepare_cancel',
    'confirm_cancel',
    'decline_action',
    'reschedule_slots',
    'prepare_reschedule',
    'confirm_reschedule',
  ]),
  body('holdId').optional().isInt({ min: 1 }),
  body('appointmentId').optional().isInt({ min: 1 }),
  body('doctorId').optional().isInt({ min: 1 }),
  body('profileId').optional().isInt({ min: 1 }),
  body('date').optional().isISO8601({ strict: true }),
  body('startTime').optional().matches(/^\d{2}:\d{2}(:\d{2})?$/),
  body('reason').optional().trim().isLength({ max: 500 }),
], validate, chatWithAssistant)

export default router
