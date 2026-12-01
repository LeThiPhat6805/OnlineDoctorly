import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { specialtyApi } from '@/lib/specialty-api'
import type { Specialty } from '@/lib/specialty-api'
import type { DoctorItem, DoctorUpdate } from '@/lib/doctor-api'

const schema = z.object({
  specialtyId: z.string().min(1, 'Vui lòng chọn chuyên khoa'),
  degree: z.string().optional(),
  experienceYears: z.string().regex(/^\d+$/, 'Nhập số'),
  consultationFee: z.string().regex(/^\d+$/, 'Nhập số tiền'),
  clinicAddress: z.string().optional(),
  licenseNumber: z.string().optional(),
  bio: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

interface Props {
  doctor: DoctorItem | null
  onClose: () => void
  onSubmit: (id: number, data: DoctorUpdate) => Promise<void>
}

const inputClass =
  'w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

export default function DoctorEditDialog({ doctor, onClose, onSubmit }: Props) {
  const [specialties, setSpecialties] = useState<Specialty[]>([])
  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    specialtyApi.list().then((list) => setSpecialties(list.filter((s) => s.isActive)))
  }, [])

  useEffect(() => {
    if (doctor) {
      reset({
        specialtyId: doctor.specialtyId ? String(doctor.specialtyId) : '',
        degree: doctor.degree ?? '',
        experienceYears: String(doctor.experienceYears),
        consultationFee: String(Number(doctor.consultationFee)),
        clinicAddress: doctor.clinicAddress ?? '',
        licenseNumber: doctor.licenseNumber ?? '',
        bio: doctor.bio ?? '',
      })
    }
  }, [doctor, reset])

  const submit = async (v: FormValues) => {
    if (!doctor) return
    await onSubmit(doctor.id, {
      specialtyId: Number(v.specialtyId),
      degree: v.degree,
      experienceYears: Number(v.experienceYears),
      consultationFee: Number(v.consultationFee),
      clinicAddress: v.clinicAddress,
      licenseNumber: v.licenseNumber,
      bio: v.bio,
    })
  }

  const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
    <div>
      <label className="mb-1 block text-xs font-bold text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )

  return (
    <Dialog open={!!doctor} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[#064e3b]">Hồ sơ: {doctor?.user.fullName}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-3">
          <Field label="Chuyên khoa" error={errors.specialtyId?.message}>
            <select {...register('specialtyId')} className={inputClass}>
              <option value="">-- Chọn chuyên khoa --</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Học vị">
              <input {...register('degree')} placeholder="ThS.BS" className={inputClass} />
            </Field>
            <Field label="Kinh nghiệm (năm)" error={errors.experienceYears?.message}>
              <input {...register('experienceYears')} className={inputClass} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Phí khám (VNĐ)" error={errors.consultationFee?.message}>
              <input {...register('consultationFee')} className={inputClass} />
            </Field>
            <Field label="Số chứng chỉ hành nghề">
              <input {...register('licenseNumber')} className={inputClass} />
            </Field>
          </div>

          <Field label="Địa chỉ phòng khám">
            <input {...register('clinicAddress')} className={inputClass} />
          </Field>

          <Field label="Giới thiệu">
            <textarea {...register('bio')} rows={3} className={inputClass} />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-full border px-5 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">
              Hủy
            </button>
            <button type="submit" disabled={isSubmitting} className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2 text-sm font-bold text-white hover:bg-[#0b7550] disabled:opacity-60">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Lưu
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}