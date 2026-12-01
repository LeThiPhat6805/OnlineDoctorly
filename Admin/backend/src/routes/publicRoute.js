/**
 * Routes công khai cho bệnh nhân (tìm kiếm bác sĩ, chuyên khoa, reviews).
 * Không yêu cầu Bearer token (trừ khi route cụ thể tự áp authenticate).
 */
import { Router } from 'express'
import { query, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import {
  listPublicSpecialties,
  listDoctors,
  getDoctorDetail,
  getDoctorWorkDates,
  compareDoctors,
} from '../controllers/publicController.js'
import { getDoctorReviews } from '../controllers/appointmentController.js'

// ─── /api/specialties ───────────────────────
export const specialtyPublicRouter = Router()

specialtyPublicRouter.get('/', listPublicSpecialties)


// ─── /api/doctors ───────────────────────────
export const doctorPublicRouter = Router()

// QUAN TRỌNG: route tĩnh /compare phải đứng TRƯỚC route động /:id
doctorPublicRouter.get(
  '/compare',
  [query('ids').notEmpty().withMessage('Vui lòng truyền ids (vd: 1,2,3)')],
  validate,
  compareDoctors
)

doctorPublicRouter.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }).withMessage('page không hợp lệ'),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit 1-50'),
    query('minFee').optional().isFloat({ min: 0 }).withMessage('minFee không hợp lệ'),
    query('maxFee').optional().isFloat({ min: 0 }).withMessage('maxFee không hợp lệ'),
    query('minRating').optional().isFloat({ min: 0, max: 5 }).withMessage('minRating 0-5'),
    query('sort').optional().isIn(['fee', 'rating', 'experience']).withMessage('sort: fee|rating|experience'),
  ],
  validate,
  listDoctors
)

doctorPublicRouter.get(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')],
  validate,
  getDoctorDetail
)

doctorPublicRouter.get(
  '/:id/work-dates',
  [
    param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ'),
    query('from').optional().isISO8601({ strict: true }).withMessage('from: YYYY-MM-DD'),
    query('to').optional().isISO8601({ strict: true }).withMessage('to: YYYY-MM-DD'),
  ],
  validate,
  getDoctorWorkDates
)

// Đánh giá bác sĩ (public, không cần token)
doctorPublicRouter.get(
  '/:id/reviews',
  [
    param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ'),
    query('page').optional().isInt({ min: 1 }).withMessage('page không hợp lệ'),
  ],
  validate,
  getDoctorReviews
)
