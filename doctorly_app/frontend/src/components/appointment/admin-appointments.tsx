import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Search, XCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import { adminApptApi, apptTabs } from '@/lib/appointment-api'
import type { Appointment } from '@/lib/appointment-api'
import AppointmentTable from './appointment-table'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi kết nối' : 'Đã có lỗi xảy ra'

export default function AdminAppointments() {
  const [items, setItems] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const d = await adminApptApi.list({
        status: status || undefined,
        date: date || undefined,
        search: search || undefined,
        page,
      })
      setItems(d.items)
      setTotalPages(d.totalPages)
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [status, date, search, page])

  useEffect(() => {
    const t = setTimeout(load, 300)
    return () => clearTimeout(t)
  }, [load])

  const handleCancel = async (a: Appointment) => {
    const reason = window.prompt(`Lý do hủy lịch ${a.code}:`)
    if (reason === null) return
    try {
      await adminApptApi.cancel(a.id, reason)
      toast.success('Đã hủy lịch hẹn')
      load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#064e3b]">Lịch hẹn</h1>
      <p className="text-sm text-gray-500">Toàn bộ lịch khám bệnh nhân đã đặt</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Tìm theo mã lịch hẹn..."
            className="h-10 w-full rounded-full border border-emerald-200 bg-white pl-9 pr-4 text-sm outline-none focus:border-emerald-600"
          />
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setPage(1) }}
          className="h-10 rounded-full border border-emerald-200 bg-white px-4 text-sm outline-none focus:border-emerald-600"
        />
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          {apptTabs.map((t) => (
            <button
              key={t.value}
              onClick={() => { setStatus(t.value); setPage(1) }}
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
          showDoctor
          actions={(a) =>
            ['pending', 'confirmed'].includes(a.status) && (
              <div className="flex justify-end">
                <button onClick={() => handleCancel(a)} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label="Hủy lịch">
                  <XCircle className="h-4 w-4" />
                </button>
              </div>
            )
          }
        />
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 text-sm text-gray-600">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border bg-white p-2 hover:bg-gray-50 disabled:opacity-40" aria-label="Trang trước">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span>Trang {page} / {totalPages}</span>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full border bg-white p-2 hover:bg-gray-50 disabled:opacity-40" aria-label="Trang sau">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}