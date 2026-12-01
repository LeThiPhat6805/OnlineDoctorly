/**
 * Tiện ích gửi email qua nodemailer.
 * Cấu hình qua biến môi trường SMTP_* trong .env.
 */
import nodemailer from 'nodemailer'

// Tạo transporter 1 lần dùng lại (lazy singleton)
let _transporter = null
function getTransporter() {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }
  return _transporter
}

/**
 * Gửi email đơn giản.
 * @param {object} opts  - { to, subject, html }
 */
export async function sendMail({ to, subject, html }) {
  // Nếu chưa cấu hình SMTP thì chỉ log ra console (dev mode)
  if (!process.env.SMTP_HOST) {
    console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}`)
    return
  }
  const transporter = getTransporter()
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  })
}
