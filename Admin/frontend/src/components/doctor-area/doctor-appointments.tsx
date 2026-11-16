import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Check, CheckCheck, UserX, XCircle } from 'lucide-react'
import { doctorApptApi, apptTabs } from '@/lib/appointment-api'
import type { Appointment } from '@/lib/appointment-api'
import AppointmentTable from '@/components/appointment/appointment-table'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi kết nối' : 'Đã có lỗi xảy ra'

export default function DoctorAppointments() {
  const [items, setItems] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await doctorApptApi.list({ status: status || undefined, date: date || undefined }))
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [status, date])

  useEffect(() => {
    load()
  }, [load])

  const update = async (a: Appointment, st: string, extra?: { note?: string; reason?: string }) => {
    try {
      await doctorApptApi.setStatus(a.id, st, extra)
      toast.success('Đã cập nhật lịch hẹn')
      load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const complete = (a: Appointment) => {
    const note = window.prompt('Ghi chú sau khám (có thể để trống):')
    if (note === null) return
    update(a, 'completed', { note })
  }

  const cancel = (a: Appointment) => {
    const reason = window.prompt('Lý do hủy lịch:')
    if (reason === null) return
    update(a, 'cancelled', { reason })
  }

  const btn = 'rounded-full p-2 hover:bg-gray-100'

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#064e3b]">Lịch hẹn của tôi</h1>
      <p className="text-sm text-gray-500">Xác nhận và cập nhật các lượt khám</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-10 rounded-full border border-emerald-200 bg-white px-4 text-sm outline-none focus:border-emerald-600"
        />
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          {apptTabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setStatus(t.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                status === t.value ? 'bg-[#064e3b] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <AppointmentTable
          items={items}
          loading={loading}
          actions={(a) => (
            <div className="flex justify-end gap-1">
              {a.status === 'pending' && (
                <button onClick={() => update(a, 'confirmed')} className={`${btn} text-emerald-600`} aria-label="Xác nhận">
                  <Check className="h-4 w-4" />
                </button>
              )}
              {a.status === 'confirmed' && (
                <>
                  <button onClick={() => complete(a)} className={`${btn} text-emerald-600`} aria-label="Hoàn thành">
                    <CheckCheck className="h-4 w-4" />
                  </button>
                  <button onClick={() => update(a, 'no_show')} className={`${btn} text-amber-600`} aria-label="Không đến">
                    <UserX className="h-4 w-4" />
                  </button>
                </>
              )}
              {['pending', 'confirmed'].includes(a.status) && (
                <button onClick={() => cancel(a)} className={`${btn} text-red-500`} aria-label="Hủy lịch">
                  <XCircle className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        />
      </div>
    </div>
  )
}