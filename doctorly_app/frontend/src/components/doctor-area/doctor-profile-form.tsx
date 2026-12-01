import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import axios from 'axios'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { doctorSelfApi } from '@/lib/doctor-self-api'
import type { MyProfile } from '@/lib/doctor-self-api'
import ApprovalBanner from './approval-banner'

const schema = z.object({
  phone: z.string().regex(/^((0|\+84)\d{9})?$/, 'Số điện thoại không hợp lệ'),
  degree: z.string().optional(),
  experienceYears: z.string().regex(/^\d+$/, 'Nhập số'),
  licenseNumber: z.string().optional(),
  clinicAddress: z.string().optional(),
  bio: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

const inputClass =
  'w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

export default function DoctorProfileForm() {
  const [profile, setProfile] = useState<MyProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [resubmitting, setResubmitting] = useState(false)

  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const fill = useCallback(
    (p: MyProfile) => {
      setProfile(p)
      reset({
        phone: p.user.phone ?? '',
        degree: p.degree ?? '',
        experienceYears: String(p.experienceYears),
        licenseNumber: p.licenseNumber ?? '',
        clinicAddress: p.clinicAddress ?? '',
        bio: p.bio ?? '',
      })
    },
    [reset]
  )

  useEffect(() => {
    doctorSelfApi
      .getProfile()
      .then(fill)
      .catch(() => toast.error('Không tải được hồ sơ'))
      .finally(() => setLoading(false))
  }, [fill])

  const onSubmit = async (v: FormValues) => {
    try {
      fill(await doctorSelfApi.updateProfile({ ...v, experienceYears: Number(v.experienceYears) }))
      toast.success('Đã lưu hồ sơ')
    } catch (err) {
      toast.error(axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi' : 'Lỗi')
    }
  }

  const handleResubmit = async () => {
    setResubmitting(true)
    try {
      fill(await doctorSelfApi.resubmit())
      toast.success('Đã gửi lại hồ sơ')
    } catch (err) {
      toast.error(axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi' : 'Lỗi')
    } finally {
      setResubmitting(false)
    }
  }

  if (loading) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-gray-400" />
  if (!profile) return null

  const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
    <div>
      <label className="mb-1 block text-xs font-bold text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#064e3b]">Hồ sơ cá nhân</h1>
        <p className="text-sm text-gray-500">Thông tin này giúp quản trị viên xác minh và hiển thị cho bệnh nhân</p>
      </div>

      <ApprovalBanner profile={profile} onResubmit={handleResubmit} resubmitting={resubmitting} />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Họ và tên">
            <input value={profile.user.fullName} disabled className={`${inputClass} bg-gray-50 text-gray-500`} />
          </Field>
          <Field label="Email">
            <input value={profile.user.email} disabled className={`${inputClass} bg-gray-50 text-gray-500`} />
          </Field>
          <Field label="Số điện thoại" error={errors.phone?.message}>
            <input {...register('phone')} placeholder="0901234567" className={inputClass} />
          </Field>
          <Field label="Học vị">
            <input {...register('degree')} placeholder="ThS.BS, TS.BS, BSCKI..." className={inputClass} />
          </Field>
          <Field label="Kinh nghiệm (năm)" error={errors.experienceYears?.message}>
            <input {...register('experienceYears')} className={inputClass} />
          </Field>
          <Field label="Số chứng chỉ hành nghề">
            <input {...register('licenseNumber')} className={inputClass} />
          </Field>
        </div>

        <Field label="Địa chỉ phòng khám">
          <input {...register('clinicAddress')} className={inputClass} />
        </Field>

        <Field label="Giới thiệu bản thân">
          <textarea {...register('bio')} rows={4} className={inputClass} />
        </Field>

        <div className="grid gap-4 rounded-xl bg-emerald-50 p-4 text-sm sm:grid-cols-2">
          <p>
            <span className="text-xs font-bold uppercase text-gray-400">Chuyên khoa</span>
            <br />
            <b>{profile.specialty?.name ?? 'Chưa được gán'}</b>
          </p>
          <p>
            <span className="text-xs font-bold uppercase text-gray-400">Phí khám</span>
            <br />
            <b>{Number(profile.consultationFee).toLocaleString('vi-VN')}đ</b>
          </p>
          <p className="text-xs text-gray-500 sm:col-span-2">
            Chuyên khoa và phí khám do quản trị viên thiết lập.
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0b7550] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu hồ sơ
          </button>
        </div>
      </form>
    </div>
  )
}