/**
 * Routes lịch hẹn — cập nhật Nhóm 3, 4, 5
 * Các route cũ GIỮ NGUYÊN hành vi, chỉ bổ sung thêm.
 */
import { Router } from 'express'
import { body, param, query } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  getAvailableSlots, createAppointment, myAppointments, patientCancel,
  createHold, rescheduleAppointment, createReview, getDoctorReviews,
  doctorAppointments, doctorUpdateStatus,
  adminAppointments, adminCancel, adminReviews, setReviewVisibility,
} from '../controllers/appointmentController.js'

const idRule = param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')

// ─── Bệnh nhân / Flutter: /api/appointments ──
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

// Giữ chỗ tạm (Nhóm 4)
patientRouter.post(
  '/holds',
  [
    body('doctorId').isInt({ min: 1 }).withMessage('doctorId không hợp lệ'),
    body('date').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    body('startTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ không hợp lệ'),
  ],
  validate,
  createHold
)

// Danh sách lịch hẹn của tôi (Nhóm 4: thêm filter)
patientRouter.get(
  '/mine',
  [
    query('status').optional().isIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show'])
      .withMessage('status không hợp lệ'),
    query('from').optional().isISO8601({ strict: true }).withMessage('from: YYYY-MM-DD'),
    query('to').optional().isISO8601({ strict: true }).withMessage('to: YYYY-MM-DD'),
    query('page').optional().isInt({ min: 1 }).withMessage('page không hợp lệ'),
  ],
  validate,
  myAppointments
)

// Đặt lịch (Nhóm 3: thêm profileId, holdId)
patientRouter.post(
  '/',
  [
    body('doctorId').isInt({ min: 1 }).withMessage('doctorId không hợp lệ'),
    body('date').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    body('startTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ không hợp lệ'),
    body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
    body('profileId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('profileId không hợp lệ'),
    body('holdId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('holdId không hợp lệ'),
  ],
  validate,
  createAppointment
)

patientRouter.patch('/:id/cancel', [idRule], validate, patientCancel)

// Đổi lịch (Nhóm 4)
patientRouter.patch(
  '/:id/reschedule',
  [
    idRule,
    body('date').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    body('startTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ không hợp lệ'),
  ],
  validate,
  rescheduleAppointment
)

// Đánh giá lịch hẹn (Nhóm 5)
patientRouter.post(
  '/:id/review',
  [
    idRule,
    body('rating').isInt({ min: 1, max: 5 }).withMessage('rating từ 1 đến 5'),
    body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  ],
  validate,
  createReview
)

// ─── Bác sĩ: /api/doctor/appointments ───────
export const doctorApptRouter = Router()
doctorApptRouter.use(authenticate, authorize('doctor'))
doctorApptRouter.get('/', doctorAppointments)
doctorApptRouter.patch(
  '/:id/status',
  [
    idRule,
    body('status').isIn(['confirmed', 'completed', 'no_show', 'cancelled'])
      .withMessage('Trạng thái không hợp lệ'),
  ],
  validate,
  doctorUpdateStatus
)

// ─── Admin: /api/admin/appointments ──────────
export const adminApptRouter = Router()
adminApptRouter.use(authenticate, authorize('admin'))
adminApptRouter.get(
  '/reviews',
  [
    query('hidden').optional().isBoolean().withMessage('hidden phải là true/false'),
    query('page').optional().isInt({ min: 1 }).withMessage('Trang không hợp lệ'),
  ],
  validate,
  adminReviews
)
adminApptRouter.patch(
  '/reviews/:id/visibility',
  [
    idRule,
    body('isHidden').isBoolean().withMessage('isHidden phải là true/false'),
  ],
  validate,
  setReviewVisibility
)
adminApptRouter.get(
  '/',
  [
    query('status').optional().isIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show'])
      .withMessage('Trạng thái không hợp lệ'),
    query('date').optional().isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    query('doctorId').optional().isInt({ min: 1 }).withMessage('ID bác sĩ không hợp lệ'),
    query('search').optional().trim().isLength({ max: 20 }).withMessage('Mã lịch hẹn tối đa 20 ký tự'),
    query('page').optional().isInt({ min: 1 }).withMessage('Trang không hợp lệ'),
  ],
  validate,
  adminAppointments
)
adminApptRouter.patch(
  '/:id/cancel',
  [
    idRule,
    body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Lý do tối đa 255 ký tự'),
  ],
  validate,
  adminCancel
)
