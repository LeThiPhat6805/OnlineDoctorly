/**
 * Routes thông báo (Nhóm 5)
 */
import { Router } from 'express'
import { param } from 'express-validator'
import validate from '../middlewares/validate.js'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { listNotifications, unreadCount, markRead, markAllRead } from '../controllers/notificationController.js'

const router = Router()
router.use(authenticate, authorize('user'))

router.get('/', listNotifications)
router.get('/unread-count', unreadCount)
router.patch('/read-all', markAllRead)
router.patch(
  '/:id/read',
  [param('id').isInt({ min: 1 }).withMessage('ID không hợp lệ')],
  validate,
  markRead
)

export default router
