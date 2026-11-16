import { Router } from 'express'
import { body, param, query } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  getAvailableSlots, createAppointment, myAppointments, patientCancel,
  doctorAppointments, doctorUpdateStatus, adminAppointments, adminCancel,
} from '../controllers/appointmentController.js'

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

// ---- Bệnh nhân / Flutter: /api/appointments
export const patientRouter = Router()
patientRouter.use(authenticate, authorize('user'))

patientRouter.get(
  '/slots',
  [
    query('doctorId').isInt({ min: 1 }).withMessage('doctorId không hợp lệ'),
    query('date').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
  ],
  validate,
  getAvailableSlots
)
patientRouter.get('/mine', myAppointments)
patientRouter.post(
  '/',
  [
    body('doctorId').isInt({ min: 1 }).withMessage('doctorId không hợp lệ'),
    body('date').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    body('startTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ không hợp lệ'),
    body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  ],
  validate,
  createAppointment
)
patientRouter.patch('/:id/cancel', [idRule], validate, patientCancel)

// ---- Bác sĩ: /api/doctor/appointments
export const doctorApptRouter = Router()
doctorApptRouter.use(authenticate, authorize('doctor'))
doctorApptRouter.get('/', doctorAppointments)
doctorApptRouter.patch(
  '/:id/status',
  [idRule, body('status').isIn(['confirmed', 'completed', 'no_show', 'cancelled']).withMessage('Trạng thái không hợp lệ')],
  validate,
  doctorUpdateStatus
)

// ---- Admin: /api/admin/appointments
export const adminApptRouter = Router()
adminApptRouter.use(authenticate, authorize('admin'))
adminApptRouter.get('/', adminAppointments)
adminApptRouter.patch('/:id/cancel', [idRule], validate, adminCancel)