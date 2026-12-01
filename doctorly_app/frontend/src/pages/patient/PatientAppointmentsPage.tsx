import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { patientApi, type Appointment } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientPageTitle, PatientState, patientControlClassName } from '@/components/patient/patient-ui'

const labels: Record<Appointment['status'], string> = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', completed: 'Hoàn thành', cancelled: 'Đã hủy', no_show: 'Không đến' }

export default function PatientAppointmentsPage() {
  const [items, setItems] = useState<Appointment[]>([])
  const [tab, setTab] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewId, setReviewId] = useState<number>()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [rescheduleId, setRescheduleId] = useState<number>()
  const [rescheduleDates, setRescheduleDates] = useState<string[]>([])
  const [rescheduleSlots, setRescheduleSlots] = useState<{ startTime: string; endTime: string; available: boolean }[]>([])
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleTime, setRescheduleTime] = useState('')
  const [loadingRescheduleDates, setLoadingRescheduleDates] = useState(false)
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false)

  const load = () => {
    setLoading(true); setError('')
    patientApi.appointments({ status: tab || undefined, page: 1 }).then((r) => setItems(r.items)).catch((e) => setError(e.response?.data?.message || 'Không thể tải lịch hẹn')).finally(() => setLoading(false))
  }
  useEffect(load, [tab])

  const cancel = async (id: number) => {
    if (!window.confirm('Bạn có chắc muốn hủy lịch hẹn này?')) return
    try { await patientApi.cancelAppointment(id, 'Bệnh nhân hủy lịch'); toast.success('Đã hủy lịch hẹn'); load() } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể hủy lịch') }
  }

  const submitReview = async () => {
    if (!reviewId) return
    try { await patientApi.review(reviewId, rating, comment.trim() || undefined); toast.success('Cảm ơn đánh giá của bạn'); setReviewId(undefined); setComment(''); load() } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể gửi đánh giá') }
  }

  const openReschedule = async (appointment: Appointment) => {
    if (!appointment.doctor?.id) return
    setRescheduleId(appointment.id)
    setRescheduleDate('')
    setRescheduleTime('')
    setRescheduleDates([])
    setRescheduleSlots([])
    setLoadingRescheduleDates(true)
    try {
      const dates = await patientApi.workDates(appointment.doctor.id)
      setRescheduleDates(dates)
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể tải lịch trống')
    } finally {
      setLoadingRescheduleDates(false)
    }
  }

  const loadRescheduleSlots = async (date: string) => {
    const appointment = items.find((item) => item.id === rescheduleId)
    if (!appointment?.doctor?.id) return
    setRescheduleDate(date)
    setRescheduleTime('')
    if (!date) {
      setRescheduleSlots([])
      return
    }
    setLoadingRescheduleSlots(true)
    try {
      setRescheduleSlots(await patientApi.slots(appointment.doctor.id, date))
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể tải khung giờ')
    } finally {
      setLoadingRescheduleSlots(false)
    }
  }

  const submitReschedule = async () => {
    if (!rescheduleId || !rescheduleDate || !rescheduleTime) {
      toast.error('Vui lòng chọn ngày và giờ mới')
      return
    }
    try {
      await patientApi.rescheduleAppointment(rescheduleId, rescheduleDate, rescheduleTime)
      toast.success('Đã đổi lịch hẹn')
      setRescheduleId(undefined)
      load()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể đổi lịch')
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <PatientPageTitle>Lịch hẹn của tôi</PatientPageTitle>
        <p className="mt-2 text-sm text-[#6B7280]">Theo dõi, thay đổi hoặc xem lại các lịch khám.</p>
      </div>
      <div role="tablist" aria-label="Lọc lịch hẹn" className="flex flex-wrap gap-2">
        {[['', 'Tất cả'], ['pending', 'Sắp tới'], ['completed', 'Đã khám'], ['cancelled', 'Đã hủy']].map(([v, l]) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === v}
            key={v}
            onClick={() => setTab(v)}
            className={`min-h-10 rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === v ? 'bg-[#075744] text-white' : 'border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#EAFBF4]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {loading && <PatientState kind="loading" title="Đang tải lịch hẹn" />}
      {!loading && error && <PatientState kind="error" title="Không thể tải lịch hẹn" description={error} />}
      {!loading && !error && !items.length && <PatientState kind="empty" title="Chưa có lịch hẹn" description="Các lịch khám của bạn sẽ hiển thị tại đây." />}
      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((a) => (
            <PatientCard key={a.id} className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">Mã lịch hẹn</p>
                  <h2 className="mt-1 font-bold text-[#075744]">{a.code}</h2>
                  <p className="mt-3 font-semibold text-[#1F2937]">{a.doctor?.user.fullName || 'Bác sĩ'}</p>
                  <p className="mt-1 text-sm text-[#4B5563]">{a.appointmentDate} · {a.startTime.slice(0, 5)}–{a.endTime.slice(0, 5)}</p>
                </div>
                <span className="h-fit rounded-full bg-[#EAFBF4] px-3 py-1.5 text-sm font-semibold text-[#075744]">{labels[a.status]}</span>
              </div>
              {a.reason && <p className="mt-3 text-sm text-[#6B7280]">Lý do: {a.reason}</p>}
              {(a.status === 'pending' || a.status === 'confirmed') && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <PatientButton type="button" tone="secondary" onClick={() => openReschedule(a)}>Đổi lịch</PatientButton>
                  <button type="button" onClick={() => cancel(a.id)} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50">Hủy lịch</button>
                </div>
              )}
              {a.status === 'completed' && <PatientButton type="button" tone="secondary" onClick={() => setReviewId(a.id)} className="mt-4">Đánh giá bác sĩ</PatientButton>}
            </PatientCard>
          ))}
        </div>
      )}
      {reviewId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="review-title" className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:p-6">
            <h2 id="review-title" className="text-lg font-bold text-[#1F2937]">Đánh giá bác sĩ</h2>
            <div className="mt-4 flex gap-2" role="group" aria-label="Chọn số sao">
              {[1,2,3,4,5].map((n) => <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} sao`} aria-pressed={rating === n} className="text-2xl text-amber-500">{n <= rating ? '★' : '☆'}</button>)}
            </div>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={4} className={`${patientControlClassName} mt-4 min-h-28 resize-y`} placeholder="Nhận xét..." />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <PatientButton type="button" tone="secondary" onClick={() => setReviewId(undefined)}>Đóng</PatientButton>
              <PatientButton type="button" onClick={submitReview}>Gửi đánh giá</PatientButton>
            </div>
          </div>
        </div>
      )}
      {rescheduleId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="reschedule-title" className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:p-6">
            <h2 id="reschedule-title" className="text-lg font-bold text-[#1F2937]">Đổi lịch hẹn</h2>
            <label className="mt-4 block text-sm font-semibold text-[#4B5563]">
              Ngày mới
              <select value={rescheduleDate} onChange={(e) => loadRescheduleSlots(e.target.value)} disabled={loadingRescheduleDates} className={`${patientControlClassName} mt-2`}>
                <option value="">{loadingRescheduleDates ? 'Đang tải ngày trống...' : 'Chọn ngày'}</option>
                {rescheduleDates.map((date) => <option key={date} value={date}>{date}</option>)}
              </select>
            </label>
            {!loadingRescheduleDates && !rescheduleDates.length && <p className="mt-2 text-sm text-[#6B7280]">Hiện chưa có ngày trống.</p>}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {loadingRescheduleSlots && <p className="col-span-full py-3 text-center text-sm text-[#6B7280]">Đang tải khung giờ...</p>}
              {!loadingRescheduleSlots && rescheduleSlots.map((slot) => (
                <button type="button" key={slot.startTime} disabled={!slot.available} aria-pressed={rescheduleTime === slot.startTime} onClick={() => setRescheduleTime(slot.startTime)} className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-medium transition ${rescheduleTime === slot.startTime ? 'border-[#0D8F68] bg-[#0D8F68] text-white' : slot.available ? 'border-[#E5E7EB] hover:border-[#0D8F68] hover:bg-[#EAFBF4]' : 'cursor-not-allowed bg-[#F7F9FA] text-[#9CA3AF]'}`}>{slot.startTime.slice(0, 5)}</button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <PatientButton type="button" tone="secondary" onClick={() => setRescheduleId(undefined)}>Đóng</PatientButton>
              <PatientButton type="button" onClick={submitReschedule}>Xác nhận đổi lịch</PatientButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
