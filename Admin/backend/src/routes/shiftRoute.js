import { Router } from 'express'
import { body, param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import {
  myShifts, createShift, cancelShift, listShifts, reviewShifts,
} from '../controllers/shiftController.js'

export const doctorShiftRouter = Router()
doctorShiftRouter.use(authenticate, authorize('doctor'))

doctorShiftRouter.get('/', myShifts)
doctorShiftRouter.post(
  '/',
  [
    body('workDate').isISO8601({ strict: true }).withMessage('Ngày không hợp lệ'),
    body('startTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ bắt đầu không hợp lệ'),
    body('endTime').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Giờ kết thúc không hợp lệ'),
    body('slotMinutes').optional().isInt({ min: 10, max: 120 }).withMessage('Thời lượng mỗi lượt từ 10 đến 120 phút'),
  ],
  validate,
  createShift
)
doctorShiftRouter.delete('/:id', [param('id').isInt({ min: 1 })], validate, cancelShift)

export const adminShiftRouter = Router()
adminShiftRouter.use(authenticate, authorize('admin'))

adminShiftRouter.get('/', listShifts)
adminShiftRouter.patch(
  '/review',
  [
    body('ids').isArray({ min: 1 }).withMessage('Chọn ít nhất một ca'),
    body('ids.*').isInt({ min: 1 }),
    body('status').isIn(['approved', 'rejected']).withMessage('Trạng thái không hợp lệ'),
  ],
  validate,
  reviewShifts
)