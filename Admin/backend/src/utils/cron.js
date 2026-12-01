/**
 * Cron job nhắc lịch hẹn:
 * - 24h trước: chạy lúc 7:00 sáng mỗi ngày
 * - 2h trước: chạy mỗi 30 phút
 *
 * Chỉ nhắc lịch có status 'confirmed'.
 */
import cron from 'node-cron'
import dayjs from 'dayjs'
import { Op } from 'sequelize'
import { Appointment } from '../models/index.js'
import { createNotification } from './notify.js'

// ─── Nhắc 24 giờ trước (chạy lúc 7:00 sáng) ──
export function startReminderCrons() {
  // Nhắc 24h: chạy 07:00 mỗi ngày
  cron.schedule('0 7 * * *', async () => {
    try {
      const target = dayjs().add(1, 'day').format('YYYY-MM-DD')
      await remindAppointments(target, '24h')
    } catch (e) {
      console.error('[Cron 24h] Lỗi:', e.message)
    }
  }, { timezone: 'Asia/Ho_Chi_Minh' })

  // Nhắc 2h: chạy mỗi 30 phút
  cron.schedule('*/30 * * * *', async () => {
    try {
      const now   = dayjs()
      const after = now.add(2, 'hour')
      const date  = after.format('YYYY-MM-DD')
      const time  = after.format('HH:mm')

      // Tìm lịch trong 2h±15 phút (tránh nhắc 2 lần)
      const appointments = await Appointment.findAll({
        where: {
          status: 'confirmed',
          appointmentDate: date,
          startTime: {
            [Op.between]: [
              dayjs(after).subtract(15, 'minute').format('HH:mm:ss'),
              dayjs(after).add(15, 'minute').format('HH:mm:ss'),
            ],
          },
        },
        attributes: ['id', 'patientId', 'code', 'appointmentDate', 'startTime'],
      })

      for (const ap of appointments) {
        await createNotification({
          userId: ap.patientId,
          type: 'reminder_2h',
          title: 'Nhắc lịch khám',
          content: `Lịch hẹn ${ap.code} vào lúc ${String(ap.startTime).slice(0,5)} hôm nay sắp tới (còn khoảng 2 giờ).`,
          appointmentId: ap.id,
        })
      }
    } catch (e) {
      console.error('[Cron 2h] Lỗi:', e.message)
    }
  }, { timezone: 'Asia/Ho_Chi_Minh' })

  console.log('[Cron] Đã khởi động cron nhắc lịch hẹn')
}

// Nhắc tất cả lịch hẹn 'confirmed' vào ngày target
async function remindAppointments(date, label) {
  const appointments = await Appointment.findAll({
    where: { status: 'confirmed', appointmentDate: date },
    attributes: ['id', 'patientId', 'code', 'appointmentDate', 'startTime'],
  })

  for (const ap of appointments) {
    await createNotification({
      userId: ap.patientId,
      type: 'reminder_24h',
      title: 'Nhắc lịch khám ngày mai',
      content: `Bạn có lịch hẹn ${ap.code} vào ngày mai ${dayjs(date).format('DD/MM/YYYY')} lúc ${String(ap.startTime).slice(0,5)}.`,
      appointmentId: ap.id,
    })
  }
  console.log(`[Cron ${label}] Đã nhắc ${appointments.length} lịch hẹn ngày ${date}`)
}
