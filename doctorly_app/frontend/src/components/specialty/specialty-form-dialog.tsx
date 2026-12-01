import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Specialty } from '@/lib/specialty-api'

const schema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên chuyên khoa').max(100, 'Tối đa 100 ký tự'),
  description: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  specialty: Specialty | null // null = thêm mới
  onSubmit: (values: FormValues) => Promise<void>
}

const inputClass =
  'w-full rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm outline-none ' +
  'focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

export default function SpecialtyFormDialog({ open, onOpenChange, specialty, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (open) {
      reset({
        name: specialty?.name ?? '',
        description: specialty?.description ?? '',
      })
    }
  }, [open, specialty, reset])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#064e3b]">
            {specialty ? 'Sửa chuyên khoa' : 'Thêm chuyên khoa'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">Tên chuyên khoa</label>
            <input {...register('name')} placeholder="Ví dụ: Tim mạch" className={inputClass} />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">Mô tả</label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="Mô tả ngắn về chuyên khoa"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-full border px-5 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2 text-sm font-bold text-white hover:bg-[#0b7550] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {specialty ? 'Lưu' : 'Thêm'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}