import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Search, Loader2, Lock, Unlock, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { patientApi } from '@/lib/patient-api'
import type { Patient } from '@/lib/patient-api'
import AdminAccountDialog from '@/components/admin/admin-account-dialog'
import type { AdminAccountInput } from '@/lib/admin-account-api'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Không kết nối được server' : 'Đã có lỗi xảy ra'

const tabs = [
  { value: '', label: 'Tất cả' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'locked', label: 'Đã khóa' },
]

const genderText = { male: 'Nam', female: 'Nữ', other: 'Khác' }

export default function PatientManager() {
  const [items, setItems] = useState<Patient[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async (kw: string, st: string, p: number) => {
    setLoading(true)
    try {
      const data = await patientApi.list({ search: kw || undefined, status: st || undefined, page: p })
      setItems(data.items)
      setTotalPages(data.totalPages || 1)
      setTotal(data.total)
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => load(search, status, page), 400)
    return () => clearTimeout(t)
  }, [search, status, page, load])

  const handleLock = async (p: Patient) => {
    const lock = p.status === 'active'
    if (!window.confirm(`${lock ? 'Khóa' : 'Mở khóa'} tài khoản ${p.fullName}?`)) return
    try {
      await patientApi.lock(p.id, lock)
      toast.success(lock ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản')
      load(search, status, page)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreate = async (data: AdminAccountInput) => {
    try {
      await patientApi.create(data)
      toast.success('Đã tạo tài khoản bệnh nhân')
      setCreateOpen(false)
      setPage(1)
      await load(search, status, 1)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#064e3b]">Bệnh nhân</h1>
          <p className="text-sm text-gray-500">Danh sách tài khoản bệnh nhân ({total})</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#0b7550]">
          <Plus className="h-4 w-4" /> Thêm bệnh nhân
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Tìm theo tên, email, số điện thoại..."
            className="h-10 w-full rounded-full border border-emerald-200 bg-white pl-9 pr-4 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => { setStatus(t.value); setPage(1) }}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                status === t.value ? 'bg-[#064e3b] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Bệnh nhân</th>
              <th className="px-4 py-3">Số điện thoại</th>
              <th className="px-4 py-3">Giới tính</th>
              <th className="px-4 py-3">Ngày đăng ký</th>
              <th className="px-4 py-3 text-center">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="py-10 text-center text-gray-400"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center text-gray-400">Chưa có bệnh nhân nào</td></tr>
            ) : (
              items.map((p) => (
                <tr key={p.id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">{p.fullName}</p>
                    <p className="text-xs text-gray-500">{p.email}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{p.phone ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-700">{p.gender ? genderText[p.gender] : '—'}</td>
                  <td className="px-4 py-3 text-gray-700">{new Date(p.createdAt).toLocaleDateString('vi-VN')}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      p.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {p.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleLock(p)}
                        className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
                        aria-label="Khóa/Mở khóa"
                      >
                        {p.status === 'active' ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 text-sm text-gray-600">
        <button
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
          className="rounded-full border bg-white p-2 hover:bg-gray-50 disabled:opacity-40"
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span>Trang {page} / {totalPages}</span>
        <button
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-full border bg-white p-2 hover:bg-gray-50 disabled:opacity-40"
          aria-label="Trang sau"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <AdminAccountDialog open={createOpen} role="patient" onOpenChange={setCreateOpen} onSubmit={handleCreate} />
    </div>
  )
}