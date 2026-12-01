import { useEffect, useState } from 'react'
import { patientApi, type NotificationItem } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientPageTitle, PatientState } from '@/components/patient/patient-ui'

export default function PatientNotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const [markingId, setMarkingId] = useState<number>()

  const load = () => {
    setLoading(true)
    setError('')
    patientApi.notifications().then((r) => setItems(r.items)).catch((e) => setError(e.response?.data?.message || 'Không thể tải thông báo')).finally(() => setLoading(false))
  }
  useEffect(load, [])

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <PatientPageTitle>Thông báo</PatientPageTitle>
          <p className="mt-2 text-sm text-[#6B7280]">Cập nhật về lịch khám và hoạt động tài khoản.</p>
        </div>
        <PatientButton
          tone="secondary"
          type="button"
          disabled={markingAll || loading || !items.some((item) => !item.isRead)}
          onClick={async () => {
            setMarkingAll(true)
            setError('')
            try { await patientApi.markAllRead(); load() }
            catch (e: unknown) { setError((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể cập nhật thông báo') }
            finally { setMarkingAll(false) }
          }}
        >
          {markingAll ? 'Đang cập nhật...' : 'Đánh dấu tất cả đã đọc'}
        </PatientButton>
      </div>
      {loading && <PatientState kind="loading" title="Đang tải thông báo" />}
      {!loading && error && <PatientState kind="error" title="Không thể tải hoặc cập nhật thông báo" description={error} />}
      {!loading && !error && !items.length && <PatientState kind="empty" title="Chưa có thông báo" description="Thông báo mới sẽ xuất hiện tại đây." />}
      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((n) => (
            <PatientCard key={n.id} className={`overflow-hidden ${n.isRead ? '' : 'border-[#0D8F68]/30 bg-[#EAFBF4]/60'}`}>
              <button
                type="button"
                disabled={markingId === n.id}
                onClick={async () => {
                  if (n.isRead) return
                  setMarkingId(n.id)
                  setError('')
                  try { await patientApi.markRead(n.id); load() }
                  catch (e: unknown) { setError((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể đánh dấu đã đọc') }
                  finally { setMarkingId(undefined) }
                }}
                aria-label={`${n.isRead ? 'Đã đọc' : 'Đánh dấu đã đọc'}: ${n.title}`}
                className="w-full p-5 text-left transition hover:bg-[#F7F9FA]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0D8F68]"
              >
                <div className="flex items-start justify-between gap-3">
                  <b className="text-[#1F2937]">{n.title}</b>
                  {!n.isRead && <span aria-label="Chưa đọc" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#0D8F68]" />}
                </div>
                <p className="mt-2 text-sm leading-6 text-[#4B5563]">{n.content}</p>
                <p className="mt-2 text-xs text-[#6B7280]">{new Date(n.createdAt).toLocaleString('vi-VN')}</p>
              </button>
            </PatientCard>
          ))}
        </div>
      )}
    </div>
  )
}
