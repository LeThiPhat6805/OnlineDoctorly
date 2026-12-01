import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { AdminAccountInput } from '@/lib/admin-account-api'

const schema = z
  .object({
    fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100, 'Họ tên tối đa 100 ký tự'),
    email: z.string().trim().email('Email không hợp lệ').max(150, 'Email tối đa 150 ký tự'),
    phone: z.union([
      z.literal(''),
      z.string().regex(/^(0|\+84)\d{9}$/, 'Số điện thoại không hợp lệ'),
    ]),
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp',
  })

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  role: 'doctor' | 'patient'
  onOpenChange: (open: boolean) => void
  onSubmit: (data: AdminAccountInput) => Promise<void>
}

const inputClass =
  'w-full rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

export default function AdminAccountDialog({ open, role, onOpenChange, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', phone: '', password: '', confirmPassword: '' },
  })

  useEffect(() => {
    if (open) reset({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })
  }, [open, reset])

  const submit = async ({ confirmPassword: _confirmPassword, ...values }: FormValues) => {
    await onSubmit({ ...values, phone: values.phone || undefined })
  }

  const accountLabel = role === 'doctor' ? 'bác sĩ' : 'bệnh nhân'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#064e3b]">Tạo tài khoản {accountLabel}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">Họ và tên</label>
            <input {...register('fullName')} autoComplete="name" className={inputClass} />
            {errors.fullName && <p className="mt-1 text-xs text-red-500">{errors.fullName.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">Email</label>
            <input {...register('email')} type="email" autoComplete="email" className={inputClass} />
            {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">Số điện thoại (không bắt buộc)</label>
            <input {...register('phone')} type="tel" autoComplete="tel" className={inputClass} />
            {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">Mật khẩu ban đầu</label>
              <input {...register('password')} type="password" autoComplete="new-password" className={inputClass} />
              {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">Nhập lại mật khẩu</label>
              <input {...register('confirmPassword')} type="password" autoComplete="new-password" className={inputClass} />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-500">{errors.confirmPassword.message}</p>}
            </div>
          </div>
          <p className="text-xs text-gray-500">Mật khẩu được băm trước khi lưu. Hãy chuyển mật khẩu ban đầu riêng cho chủ tài khoản.</p>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => onOpenChange(false)} className="rounded-full border px-5 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">
              Hủy
            </button>
            <button type="submit" disabled={isSubmitting} className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2 text-sm font-bold text-white hover:bg-[#0b7550] disabled:opacity-60">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Tạo tài khoản
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
