import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, Search, Loader2 } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { specialtyApi } from '@/lib/specialty-api'
import type { Specialty } from '@/lib/specialty-api'
import SpecialtyFormDialog from './specialty-form-dialog'

const errMsg = (err: unknown) =>
  axios.isAxiosError(err) ? err.response?.data?.message ?? 'Không kết nối được server' : 'Đã có lỗi xảy ra'

export default function SpecialtyManager() {
  const [items, setItems] = useState<Specialty[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Specialty | null>(null)

  const load = useCallback(async (keyword: string) => {
    setLoading(true)
    try {
      setItems(await specialtyApi.list({ search: keyword || undefined }))
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setLoading(false)
    }
  }, [])

  // Chờ 400ms sau khi ngừng gõ mới gọi API
  useEffect(() => {
    const t = setTimeout(() => load(search), 400)
    return () => clearTimeout(t)
  }, [search, load])

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (s: Specialty) => {
    setEditing(s)
    setDialogOpen(true)
  }

  const handleSubmit = async (values: { name: string; description?: string }) => {
    try {
      if (editing) {
        await specialtyApi.update(editing.id, values)
        toast.success('Đã cập nhật chuyên khoa')
      } else {
        await specialtyApi.create(values)
        toast.success('Đã thêm chuyên khoa')
      }
      setDialogOpen(false)
      load(search)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleToggle = async (s: Specialty) => {
    try {
      await specialtyApi.update(s.id, { isActive: !s.isActive })
      setItems((prev) => prev.map((x) => (x.id === s.id ? { ...x, isActive: !x.isActive } : x)))
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleDelete = async (s: Specialty) => {
    if (!window.confirm(`Xóa chuyên khoa "${s.name}"?`)) return
    try {
      await specialtyApi.remove(s.id)
      toast.success('Đã xóa chuyên khoa')
      load(search)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#064e3b]">Chuyên khoa</h1>
          <p className="text-sm text-gray-500">Quản lý danh sách chuyên khoa khám bệnh</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-full bg-[#0e8a5f] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#0b7550]"
        >
          <Plus className="h-4 w-4" /> Thêm chuyên khoa
        </button>
      </div>

      <div className="relative mt-5 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên chuyên khoa..."
          className="h-10 w-full rounded-full border border-emerald-200 bg-white pl-9 pr-4 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Tên chuyên khoa</th>
              <th className="px-4 py-3">Mô tả</th>
              <th className="px-4 py-3 text-center">Bác sĩ</th>
              <th className="px-4 py-3 text-center">Hoạt động</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-gray-400">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-gray-400">
                  Chưa có chuyên khoa nào
                </td>
              </tr>
            ) : (
              items.map((s) => (
                <tr key={s.id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold text-gray-800">{s.name}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-gray-500">{s.description || '—'}</td>
                  <td className="px-4 py-3 text-center">{s.doctorCount}</td>
                  <td className="px-4 py-3 text-center">
                    <Switch checked={s.isActive} onCheckedChange={() => handleToggle(s)} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => openEdit(s)}
                        className="rounded-full p-2 text-emerald-700 hover:bg-emerald-50"
                        aria-label="Sửa"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(s)}
                        className="rounded-full p-2 text-red-500 hover:bg-red-50"
                        aria-label="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SpecialtyFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        specialty={editing}
        onSubmit={handleSubmit}
      />
    </div>
  )
}