import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import axios from 'axios'
import { toast } from 'sonner'
import { Loader2, Trash2 } from 'lucide-react'
import { doctorShiftApi, shiftStatusLabel } from '@/lib/shift-api'
import type { Shift } from '@/lib/shift-api'
import { doctorSelfApi } from '@/lib/doctor-self-api'

const schema = z
  .object({
    workDate: z.string().min(1, 'Chọn ngày'),
    startTime: z.string().min(1, 'Chọn giờ bắt đầu'),
    endTime: z.string().min(1, 'Chọn giờ kết thúc'),
    slotMinutes: z.string().regex(/^\d+$/, 'Nhập số phút'),
  })
  .refine((d) => d.startTime < d.endTime, { path: ['endTime'], message: 'Phải sau giờ bắt đầu' })
type FormValues = z.infer<typeof schema>

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi kết nối' : 'Đã có lỗi xảy ra'

const inputClass =
  'w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

export default function DoctorShifts() {
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [approved, setApproved] = useState(true)
  const today = new Date().toISOString().slice(0, 10)

  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { workDate: today, startTime: '08:00', endTime: '11:30', slotMinutes: '30' },
  })

  const load = useCallback(async () => {
    try {
      setShifts(await doctorShiftApi.list())
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    doctorSelfApi.getProfile().then((p) => setApproved(p.approvalStatus === 'approved')).catch(() => {})
  }, [load])

  const onSubmit = async (v: FormValues) => {
    try {
      await doctorShiftApi.create({ ...v, slotMinutes: Number(v.slotMinutes) })
      toast.success('Đã gửi đăng ký, chờ duyệt')
      reset({ ...v })
      load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCancel = async (s: Shift) => {
    if (!window.confirm('Hủy ca làm việc này?')) return
    try {
      await doctorShiftApi.cancel(s.id)
      toast.success('Đã hủy ca')
      load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#064e3b]">Lịch làm việc</h1>
        <p className="text-sm text-gray-500">Đăng ký ca làm, quản trị viên duyệt xong bệnh nhân mới đặt được</p>
      </div>

      {!approved && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Hồ sơ chưa được duyệt nên chưa thể đăng ký lịch làm việc.
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-3 rounded-2xl border bg-white p-5 shadow-sm sm:grid-cols-5 sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">Ngày</label>
          <input type="date" min={today} {...register('workDate')} className={inputClass} />
          {errors.workDate && <p className="mt-1 text-xs text-red-500">{errors.workDate.message}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">Từ giờ</label>
          <input type="time" {...register('startTime')} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">Đến giờ</label>
          <input type="time" {...register('endTime')} className={inputClass} />
          {errors.endTime && <p className="mt-1 text-xs text-red-500">{errors.endTime.message}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">Phút / lượt</label>
          <input {...register('slotMinutes')} className={inputClass} />
        </div>
        <button
          type="submit"
          disabled={isSubmitting || !approved}
          className="flex h-10 items-center justify-center gap-2 rounded-full bg-[#0e8a5f] px-5 text-sm font-bold text-white hover:bg-[#0b7550] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Đăng ký ca
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Ngày</th>
              <th className="px-4 py-3">Giờ</th>
              <th className="px-4 py-3">Phút / lượt</th>
              <th className="px-4 py-3 text-center">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" /></td></tr>
            ) : shifts.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center text-gray-400">Chưa đăng ký ca nào</td></tr>
            ) : (
              shifts.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-4 py-3 font-semibold">{new Date(s.workDate).toLocaleDateString('vi-VN')}</td>
                  <td className="px-4 py-3">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</td>
                  <td className="px-4 py-3">{s.slotMinutes}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${shiftStatusLabel[s.status].cls}`}>
                      {shiftStatusLabel[s.status].text}
                    </span>
                    {s.status === 'rejected' && s.rejectReason && (
                      <p className="mt-1 text-[11px] text-red-400">{s.rejectReason}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(s.status === 'pending' || s.status === 'approved') && (
                      <button onClick={() => handleCancel(s)} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label="Hủy ca">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}