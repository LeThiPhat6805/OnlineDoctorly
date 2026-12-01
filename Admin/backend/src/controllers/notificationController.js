/**
 * Controller thông báo (Nhóm 5)
 */
import { Notification } from '../models/index.js'

// GET /api/notifications?page=
export const listNotifications = async (req, res) => {
  const page  = Math.max(Number(req.query.page) || 1, 1)
  const limit = 20
  const { rows, count } = await Notification.findAndCountAll({
    where: { userId: req.user.id },
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  })
  res.json({ items: rows, page, total: count })
}

// GET /api/notifications/unread-count
export const unreadCount = async (req, res) => {
  const count = await Notification.count({
    where: { userId: req.user.id, isRead: false },
  })
  res.json({ count })
}

// PATCH /api/notifications/:id/read
export const markRead = async (req, res) => {
  const n = await Notification.findOne({
    where: { id: req.params.id, userId: req.user.id },
  })
  if (!n) return res.status(404).json({ message: 'Không tìm thấy thông báo' })
  await n.update({ isRead: true })
  res.json({ message: 'Đã đánh dấu đã đọc' })
}

// PATCH /api/notifications/read-all
export const markAllRead = async (req, res) => {
  await Notification.update(
    { isRead: true },
    { where: { userId: req.user.id, isRead: false } }
  )
  res.json({ message: 'Đã đánh dấu tất cả đã đọc' })
}
