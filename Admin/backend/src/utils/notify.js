/**
 * Tiện ích tạo và gửi thông báo in-app + email cho bệnh nhân.
 */
import dayjs from 'dayjs'
import { Notification, User } from '../models/index.js'
import { sendMail } from './mailer.js'

/**
 * Tạo thông báo và gửi email đồng thời.
 * @param {object} opts
 *   userId, type, title, content, appointmentId (optional)
 */
export async function createNotification({ userId, type, title, content, appointmentId = null }) {
  // Lưu vào DB
  await Notification.create({ userId, type, title, content, appointmentId })

  // Gửi email (không block luồng chính nếu thất bại)
  try {
    const user = await User.findByPk(userId, { attributes: ['email', 'fullName'] })
    if (user) {
      await sendMail({
        to: user.email,
        subject: title,
        html: `<p>Xin chào <b>${user.fullName}</b>,</p><p>${content}</p>
               <p><small>Doctorly – Hệ thống đặt lịch khám bệnh</small></p>`,
      })
    }
  } catch (err) {
    // Email thất bại không ảnh hưởng API
    console.error('[Notification email error]', err.message)
  }
}

// ─── Template thông báo ─────────────────────

export function notifyConfirmed(ap) {
  return {
    userId: ap.patientId,
    type: 'appointment_confirmed',
    title: 'Lịch hẹn được xác nhận',
    content: `Lịch hẹn ${ap.code} vào ${dayjs(ap.appointmentDate).format('DD/MM/YYYY')} lúc ${String(ap.startTime).slice(0,5)} đã được bác sĩ xác nhận.`,
    appointmentId: ap.id,
  }
}

export function notifyCancelled(ap, cancelledBy = 'bác sĩ') {
  return {
    userId: ap.patientId,
    type: 'appointment_cancelled',
    title: 'Lịch hẹn bị hủy',
    content: `Lịch hẹn ${ap.code} vào ${dayjs(ap.appointmentDate).format('DD/MM/YYYY')} lúc ${String(ap.startTime).slice(0,5)} đã bị hủy bởi ${cancelledBy}.`,
    appointmentId: ap.id,
  }
}

export function notifyCompleted(ap) {
  return {
    userId: ap.patientId,
    type: 'appointment_completed',
    title: 'Khám hoàn tất',
    content: `Lịch hẹn ${ap.code} vào ${dayjs(ap.appointmentDate).format('DD/MM/YYYY')} đã hoàn tất. Bạn có thể đánh giá bác sĩ trong ứng dụng.`,
    appointmentId: ap.id,
  }
}

export function notifyRescheduled(ap) {
  return {
    userId: ap.patientId,
    type: 'appointment_rescheduled',
    title: 'Lịch hẹn được đổi giờ',
    content: `Lịch hẹn ${ap.code} đã được đổi sang ${dayjs(ap.appointmentDate).format('DD/MM/YYYY')} lúc ${String(ap.startTime).slice(0,5)}.`,
    appointmentId: ap.id,
  }
}
