import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Search, Loader2, Pencil, Check, X, Lock, Unlock, Plus } from 'lucide-react'
import { doctorApi } from '@/lib/doctor-api'
import type { DoctorItem, DoctorUpdate, ApprovalStatus } from '@/lib/doctor-api'
import DoctorEditDialog from './doctor-edit-dialog'
import AdminAccountDialog from '@/components/admin/admin-account-dialog'
import type { AdminAccountInput } from '@/lib/admin-account-api'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Không kết nối được server' : 'Đã có lỗi xảy ra'

const statusLabel: Record<ApprovalStatus, { text: string; cls: string }> = {
  pending: { text: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-700' },
  approved: { text: 'Đã duyệt', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { text: 'Từ chối', cls: 'bg-red-100 text-red-700' },
}

const tabs: { value: string; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Từ chối' },
]

export default function DoctorManager() {
  const [items, setItems] = useState<DoctorItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<DoctorItem | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async (keyword: string, st: string) => {
    setLoading(true)
    try {
      setItems(await doctorApi.list({ search: keyword || undefined, status: st || undefined }))
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => load(search, status), 400)
    return () => clearTimeout(t)
  }, [search, status, load])

  const handleSave = async (id: number, data: DoctorUpdate) => {
    try {
      await doctorApi.update(id, data)
      toast.success('Đã cập nhật hồ sơ')
      setEditing(null)
      load(search, status)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreate = async (data: AdminAccountInput) => {
    try {
      await doctorApi.create(data)
      toast.success('Đã tạo tài khoản bác sĩ; hồ sơ đang chờ duyệt')
      setCreateOpen(false)
      await load(search, status)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleApprove = async (d: DoctorItem) => {
    try {
      await doctorApi.review(d.id, 'approved')
      toast.success('Đã duyệt bác sĩ')
      load(search, status)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleReject = async (d: DoctorItem) => {
    const reason = window.prompt(`Lý do từ chối hồ sơ của ${d.user.fullName}:`)
    if (!reason?.trim()) return
    try {
      await doctorApi.review(d.id, 'rejected', reason)
      toast.success('Đã từ chối hồ sơ')
      load(search, status)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleLock = async (d: DoctorItem) => {
    const lock = d.user.status === 'active'
    if (!window.confirm(`${lock ? 'Khóa' : 'Mở khóa'} tài khoản ${d.user.fullName}?`)) return
    try {
      await doctorApi.lock(d.id, lock)
      toast.success(lock ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản')
      load(search, status)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#064e3b]">Bác sĩ</h1>
          <p className="text-sm text-gray-500">Duyệt hồ sơ và quản lý thông tin bác sĩ</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#0b7550]">
          <Plus className="h-4 w-4" /> Thêm bác sĩ
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc email..."
            className="h-10 w-full rounded-full border border-emerald-200 bg-white pl-9 pr-4 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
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
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Bác sĩ</th>
              <th className="px-4 py-3">Chuyên khoa</th>
              <th className="px-4 py-3">Phí khám</th>
              <th className="px-4 py-3 text-center">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="py-10 text-center text-gray-400"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center text-gray-400">Chưa có bác sĩ nào</td></tr>
            ) : (
              items.map((d) => (
                <tr key={d.id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">
                      {d.degree ? `${d.degree} ` : ''}{d.user.fullName}
                      {d.user.status === 'locked' && <span className="ml-2 text-[10px] font-bold text-red-500">(đã khóa)</span>}
                    </p>
                    <p className="text-xs text-gray-500">{d.user.email}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{d.specialty?.name ?? <span className="text-gray-400">Chưa gán</span>}</td>
                  <td className="px-4 py-3 text-gray-700">{Number(d.consultationFee).toLocaleString('vi-VN')}đ</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusLabel[d.approvalStatus].cls}`}>
                      {statusLabel[d.approvalStatus].text}
                    </span>
                    {d.approvalStatus === 'rejected' && d.rejectReason && (
                      <p className="mt-1 text-[11px] text-red-400">{d.rejectReason}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setEditing(d)} className="rounded-full p-2 text-emerald-700 hover:bg-emerald-50" aria-label="Sửa hồ sơ">
                        <Pencil className="h-4 w-4" />
                      </button>
                      {d.approvalStatus !== 'approved' && (
                        <button onClick={() => handleApprove(d)} className="rounded-full p-2 text-emerald-600 hover:bg-emerald-50" aria-label="Duyệt">
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      {d.approvalStatus !== 'rejected' && (
                        <button onClick={() => handleReject(d)} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label="Từ chối">
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <button onClick={() => handleLock(d)} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Khóa/Mở khóa">
                        {d.user.status === 'active' ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <DoctorEditDialog doctor={editing} onClose={() => setEditing(null)} onSubmit={handleSave} />
      <AdminAccountDialog open={createOpen} role="doctor" onOpenChange={setCreateOpen} onSubmit={handleCreate} />
    </div>
  )
}