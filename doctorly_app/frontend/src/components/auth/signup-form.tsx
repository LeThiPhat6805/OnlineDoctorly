import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import axios from 'axios'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import api from '@/services/api'
import { getHomePath } from '@/lib/roles'
import { useAuthStore } from '@/stores/authStore'
import type { AuthUser } from '@/stores/authStore'
import AuthField, { inputClass } from './auth-field'

const schema = z
  .object({
    fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên'),
    email: z.string().trim().email('Email không hợp lệ'),
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
    accountType: z.enum(['patient', 'doctor', 'admin']),
    adminKey: z.string().optional(),
    agree: z.boolean().refine((v) => v, 'Bạn cần đồng ý với điều khoản'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp',
  })
  .refine((d) => d.accountType !== 'admin' || Boolean(d.adminKey?.trim()), {
    path: ['adminKey'],
    message: 'Vui lòng nhập mã quản trị',
  })

type FormValues = z.infer<typeof schema>

export default function SignupForm() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { agree: false, accountType: 'patient' },
  })

  const onSubmit = async (values: FormValues) => {
    setServerError('')
    try {
      const { fullName, email, password, adminKey, accountType } = values
      const key = adminKey?.trim()
      const { data } = await api.post<{ token: string; user: AuthUser }>(
        accountType === 'patient' ? '/auth/register' : '/admin/auth/register',
        accountType === 'admin'
          ? { fullName, email, password, adminKey: key }
          : accountType === 'doctor'
            ? { fullName, email, password }
            : { fullName, email, password }
      )

      setAuth(data.token, data.user)
      toast.success('Đăng ký thành công')
      navigate(getHomePath(data.user.role), { replace: true })
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message ?? 'Không kết nối được server'
        : 'Đã có lỗi xảy ra'
      setServerError(message)
      toast.error(message)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="relative w-full max-w-[340px]">
      <h1 className="text-center text-3xl font-extrabold text-[#064e3b]">đăng ký</h1>
      <p className="mt-1 text-center text-[11px] text-gray-500">
        Bác sĩ để trống mã quản trị. Chỉ quản trị viên được cấp mã.
      </p>

      {serverError && (
        <div className="mt-4 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-center text-xs text-red-600">
          {serverError}
        </div>
      )}

      <div className="mt-5 space-y-3">
        <AuthField label="Loại tài khoản" error={errors.accountType?.message}>
          <select
            {...register('accountType')}
            className={inputClass}
          >
            <option value="patient">Bệnh nhân</option>
            <option value="doctor">Bác sĩ</option>
            <option value="admin">Quản trị viên</option>
          </select>
        </AuthField>
        <AuthField label="Họ và tên" error={errors.fullName?.message}>
          <input {...register('fullName')} placeholder="Nguyễn Văn A" autoComplete="name" className={inputClass} />
        </AuthField>

        <AuthField label="Email y tế" error={errors.email?.message}>
          <input {...register('email')} type="email" placeholder="admin@phongkham.vn" autoComplete="email" className={inputClass} />
        </AuthField>

        <AuthField label="Mật khẩu" error={errors.password?.message}>
          <input {...register('password')} type="password" placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" className={inputClass} />
        </AuthField>

        <AuthField label="Nhập lại mật khẩu" error={errors.confirmPassword?.message}>
          <input {...register('confirmPassword')} type="password" placeholder="Xác nhận lại mật khẩu" autoComplete="new-password" className={inputClass} />
        </AuthField>

        <AuthField label="Mã đăng ký quản trị (không bắt buộc)" error={errors.adminKey?.message}>
          <input {...register('adminKey')} type="password" placeholder="Bác sĩ vui lòng để trống" autoComplete="off" className={inputClass} />
        </AuthField>
      </div>

      <label className="mt-3 flex cursor-pointer items-center gap-2 text-[11px] text-gray-500">
        <input type="checkbox" {...register('agree')} className="h-3.5 w-3.5 rounded accent-emerald-700" />
        <span>
          Tôi đồng ý với <b className="text-gray-700">Điều khoản</b> &amp;{' '}
          <b className="text-gray-700">Quy chuẩn EMR</b>
        </span>
      </label>
      {errors.agree && <p className="mt-1 text-[11px] text-red-500">{errors.agree.message}</p>}

      <button
        type="submit"
        disabled={isSubmitting}
        className="mx-auto mt-4 flex h-10 w-44 items-center justify-center gap-2 rounded-full bg-[#0e8a5f] text-xs font-bold tracking-wider text-white shadow-md transition hover:bg-[#0b7550] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        ĐĂNG KÝ
      </button>

      <p className="mt-4 text-center text-[11px] text-gray-500">
        Đã có tài khoản?{' '}
        <Link to="/signin" className="font-bold text-[#064e3b] hover:underline">
          đăng nhập
        </Link>
      </p>
    </form>
  )
}