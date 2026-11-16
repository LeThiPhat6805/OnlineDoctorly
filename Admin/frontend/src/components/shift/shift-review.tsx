import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Loader2, Check, X } from 'lucide-react'
import { adminShiftApi, shiftStatusLabel } from '@/lib/shift-api'
import type { Shift } from '@/lib/shift-api'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi kết nối' : 'Đã có lỗi xảy ra'

const tabs = [
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Từ chối' },
  { value: '', label: 'Tất cả' },
]

export default function ShiftReview() {
  const [items, setItems] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('pending')
  const [date, setDate] = useState('')
  const [selected, setSelected] = useState<number[]>([])

  const load = useCallback(async (st: string, d: string) => {
    setLoading(true)
    try {
      setItems(await adminShiftApi.list({ status: st || undefined, date: d || undefined }))
      setSelected([])
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(status, date)
  }, [status, date, load])

  const pendingIds = items.filter((s) => s.status === 'pending').map((s) => s.id)
  const allChecked = pendingIds.length > 0 && pendingIds.every((id) => selected.includes(id))

  const toggle = (id: number) =>
    setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const review = async (ids: number[], st: 'approved' | 'rejected') => {
    if (ids.length === 0) return
    let reason: string | undefined
    if (st === 'rejected') {
      reason = window.prompt('Lý do từ chối:')?.trim()
      if (!reason) return
    }
    try {
      const res = await adminShiftApi.review(ids, st, reason)
      toast.success(res.data.message)
      load(status, date)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#064e3b]">Duyệt lịch làm việc</h1>
      <p className="text-sm text-gray-500">Ca bác sĩ đăng ký, duyệt xong bệnh nhân mới đặt được</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setStatus(t.value)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                status === t.value ? 'bg-[#064e3b] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-10 rounded-full border border-emerald-200 bg-white px-4 text-sm outline-none focus:border-emerald-600"
        />
        {date && (
          <button onClick={() => setDate('')} className="text-xs text-gray-500 underline">Xóa lọc ngày</button>
        )}

        {selected.length > 0 && (
          <div className="ml-auto flex gap-2">
            <button onClick={() => review(selected, 'approved')} className="rounded-full bg-[#0e8a5f] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b7550]">
              Duyệt {selected.length} ca
            </button>
            <button onClick={() => review(selected, 'rejected')} className="rounded-full bg-red-500 px-4 py-2 text-xs font-bold text-white hover:bg-red-600">
              Từ chối {selected.length} ca
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allChecked}
                  disabled={pendingIds.length === 0}
                  onChange={() => setSelected(allChecked ? [] : pendingIds)}
                  className="accent-emerald-700"
                />
              </th>
              <th className="px-4 py-3">Bác sĩ</th>
              <th className="px-4 py-3">Ngày</th>
              <th className="px-4 py-3">Giờ</th>
              <th className="px-4 py-3">Phút / lượt</th>
              <th className="px-4 py-3 text-center">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" /></td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={7} className="py-10 text-center text-gray-400">Không có ca nào</td></tr>
            ) : (
              items.map((s) => (
                <tr key={s.id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3">
                    {s.status === 'pending' && (
                      <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} className="accent-emerald-700" />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">
                      {s.doctor?.degree ? `${s.doctor.degree} ` : ''}{s.doctor?.user.fullName}
                    </p>
                    <p className="text-xs text-gray-500">{s.doctor?.user.email}</p>
                  </td>
                  <td className="px-4 py-3">{new Date(s.workDate).toLocaleDateString('vi-VN')}</td>
                  <td className="px-4 py-3">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</td>
                  <td className="px-4 py-3">{s.slotMinutes}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${shiftStatusLabel[s.status].cls}`}>
                      {shiftStatusLabel[s.status].text}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {s.status === 'pending' && (
                      <div className="flex justify-end gap-1">
                        <button onClick={() => review([s.id], 'approved')} className="rounded-full p-2 text-emerald-600 hover:bg-emerald-50" aria-label="Duyệt">
                          <Check className="h-4 w-4" />
                        </button>
                        <button onClick={() => review([s.id], 'rejected')} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label="Từ chối">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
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