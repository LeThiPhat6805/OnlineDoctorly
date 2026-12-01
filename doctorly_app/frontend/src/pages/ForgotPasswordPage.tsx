import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { patientApi } from '@/lib/patient-public-api'
import AuthShell from '@/components/auth/auth-shell'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [loading, setLoading] = useState(false)

  const requestOtp = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    try { await patientApi.forgotPassword(email.trim()); toast.success('Nếu email tồn tại, mã OTP đã được gửi'); setStep('reset') }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể gửi OTP') }
    finally { setLoading(false) }
  }

  const reset = async (event: React.FormEvent) => {
    event.preventDefault()
    if (otp.length !== 6 || password.length < 6) { toast.error('OTP gồm 6 số và mật khẩu tối thiểu 6 ký tự'); return }
    setLoading(true)
    try { await patientApi.resetPassword(email.trim(), otp, password); toast.success('Đặt lại mật khẩu thành công'); window.location.assign('/signin') }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể đặt lại mật khẩu') }
    finally { setLoading(false) }
  }

  return <AuthShell title="Khôi Phục Mật Khẩu" description="Nhận mã OTP qua email và đặt mật khẩu mới." linkTo="/signin" linkLabel="QUAY LẠI ĐĂNG NHẬP">
    {step === 'email' ? <form onSubmit={requestOtp} className="w-full max-w-[340px]"><h1 className="text-center text-3xl font-extrabold text-sky-800">Quên mật khẩu</h1><label className="mt-6 block text-sm font-semibold">Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3" /></label><button disabled={loading} className="mt-5 w-full rounded-xl bg-sky-600 py-3 font-semibold text-white">{loading ? 'Đang gửi...' : 'Gửi mã OTP'}</button></form>
    : <form onSubmit={reset} className="w-full max-w-[340px]"><h1 className="text-center text-2xl font-bold text-sky-800">Đặt lại mật khẩu</h1><label className="mt-5 block text-sm font-semibold">Mã OTP<input inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="mt-2 w-full rounded-xl border px-3 py-3" /></label><label className="mt-4 block text-sm font-semibold">Mật khẩu mới<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3" /></label><button disabled={loading} className="mt-5 w-full rounded-xl bg-sky-600 py-3 font-semibold text-white">{loading ? 'Đang xử lý...' : 'Xác nhận'}</button><button type="button" onClick={() => setStep('email')} className="mt-3 w-full text-sm text-sky-700">Gửi lại/thay email</button></form>}
    <Link to="/signin" className="sr-only">Đăng nhập</Link>
  </AuthShell>
}
