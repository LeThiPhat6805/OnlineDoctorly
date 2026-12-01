import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import axios from 'axios'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import api from '@/services/api'
import { getHomePath } from '@/lib/roles'
import { useAuthStore } from '@/stores/authStore'
import type { AuthUser } from '@/stores/authStore'
import AuthField, { inputClass } from './auth-field'

const schema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
})

type FormValues = z.infer<typeof schema>

export default function SigninForm() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [serverError, setServerError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setServerError('')
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>(
        '/admin/auth/login',
        values
      ).catch(async () =>
        api.post<{ token: string; user: AuthUser }>('/auth/login', values)
      )
      setAuth(data.token, data.user)
      toast.success('Đăng nhập thành công')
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
      <h1 className="text-center text-3xl font-extrabold text-[#064e3b]">đăng nhập</h1>
      <p className="mt-1 text-center text-[11px] text-gray-500">
        Đăng nhập để tiếp tục
      </p>

      {serverError && (
        <div className="mt-4 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-center text-xs text-red-600">
          {serverError}
        </div>
      )}

      <div className="mt-6 space-y-4">
        <AuthField label="Email y tế" error={errors.email?.message}>
          <input
            {...register('email')}
            type="email"
            placeholder="admin@phongkham.vn"
            autoComplete="email"
            className={inputClass}
          />
        </AuthField>

        <AuthField label="Mật khẩu" error={errors.password?.message}>
          <div className="relative">
            <input
              {...register('password')}
              type={showPassword ? 'text' : 'password'}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthField>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mx-auto mt-7 flex h-10 w-44 items-center justify-center gap-2 rounded-full bg-[#0e8a5f] text-xs font-bold tracking-wider text-white shadow-md transition hover:bg-[#0b7550] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        ĐĂNG NHẬP
      </button>

      <p className="mt-5 text-center text-[11px] text-gray-500">
        <Link to="/forgot-password" className="font-bold text-[#064e3b] hover:underline">Quên mật khẩu?</Link>
        {' · '}
        Chưa có tài khoản?{' '}
        <Link to="/signup" className="font-bold text-[#064e3b] hover:underline">
          đăng ký
        </Link>
      </p>
    </form>
  )
}