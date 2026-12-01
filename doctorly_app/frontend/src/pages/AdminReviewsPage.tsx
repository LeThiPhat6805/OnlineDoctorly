import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { adminReviewApi, type AdminReview } from '@/lib/review-api'

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? error.response?.data?.message ?? 'Không kết nối được server'
    : 'Không tải được đánh giá'

export default function AdminReviewsPage() {
  const [items, setItems] = useState<AdminReview[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [visibility, setVisibility] = useState<'all' | 'visible' | 'hidden'>('all')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number>()
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await adminReviewApi.list({
        page,
        ...(visibility === 'all' ? {} : { hidden: visibility === 'hidden' }),
      })
      setItems(result.items)
      setTotalPages(result.totalPages)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [page, visibility])

  useEffect(() => {
    void load()
  }, [load])

  const toggleVisibility = async (review: AdminReview) => {
    setBusyId(review.id)
    try {
      await adminReviewApi.setVisibility(review.id, !review.isHidden)
      toast.success(review.isHidden ? 'Đã hiện đánh giá' : 'Đã ẩn đánh giá')
      await load()
    } catch (requestError) {
      toast.error(errorMessage(requestError))
    } finally {
      setBusyId(undefined)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#064e3b]">Đánh giá</h1>
        <p className="text-sm text-gray-500">Quản lý đánh giá của bệnh nhân và trạng thái hiển thị công khai.</p>
      </div>

      <label className="block w-full max-w-xs text-sm font-medium text-gray-700">
        Trạng thái hiển thị
        <select
          value={visibility}
          onChange={(event) => {
            setVisibility(event.target.value as typeof visibility)
            setPage(1)
          }}
          className="mt-1.5 h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 outline-none focus:border-emerald-600"
        >
          <option value="all">Tất cả</option>
          <option value="visible">Đang hiển thị</option>
          <option value="hidden">Đã ẩn</option>
        </select>
      </label>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">
            Thử lại
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Đánh giá</th>
              <th className="px-4 py-3">Bệnh nhân / bác sĩ</th>
              <th className="px-4 py-3">Lịch hẹn</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="py-10 text-center text-gray-400">Đang tải đánh giá...</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={5} className="py-10 text-center text-gray-400">Chưa có đánh giá</td></tr>
            ) : items.map((review) => (
              <tr key={review.id} className="border-t align-top">
                <td className="max-w-sm px-4 py-3">
                  <p className="font-semibold text-amber-600">{review.rating} / 5 sao</p>
                  <p className="mt-1 whitespace-pre-wrap text-gray-600">{review.comment || 'Không có nhận xét'}</p>
                  <p className="mt-1 text-xs text-gray-400">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{review.patient.fullName}</p>
                  <p className="mt-1 text-gray-500">{review.doctor.user.fullName}</p>
                  <p className="text-xs text-gray-400">{review.doctor.specialty?.name || 'Chưa có chuyên khoa'}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{review.appointment.code}</p>
                  <p className="mt-1 text-gray-500">{review.appointment.appointmentDate}</p>
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${review.isHidden ? 'bg-gray-100 text-gray-600' : 'bg-emerald-100 text-emerald-700'}`}>
                    {review.isHidden ? 'Đã ẩn' : 'Đang hiển thị'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => void toggleVisibility(review)}
                    className="rounded-full border border-emerald-700 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {busyId === review.id ? 'Đang lưu...' : review.isHidden ? 'Hiện lại' : 'Ẩn'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-end gap-3 text-sm text-gray-600">
        <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-full border bg-white px-3 py-2 disabled:opacity-40">
          Trang trước
        </button>
        <span>Trang {page} / {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-full border bg-white px-3 py-2 disabled:opacity-40">
          Trang sau
        </button>
      </div>
    </div>
  )
}
