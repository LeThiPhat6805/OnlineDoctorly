import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { patientApi, type Doctor, type Profile } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientPageTitle, PatientState, patientControlClassName } from '@/components/patient/patient-ui'
import PatientDatePicker from '@/components/patient/PatientDatePicker'

export default function PatientBookingPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState<Doctor>()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [dates, setDates] = useState<string[]>([])
  const [slots, setSlots] = useState<{ startTime: string; endTime: string; available: boolean }[]>([])
  const [profileId, setProfileId] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotError, setSlotError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) {
      setLoading(false)
      setError('Đường dẫn đặt lịch không hợp lệ')
      return
    }
    Promise.all([patientApi.doctor(Number(id)), patientApi.profiles(), patientApi.workDates(Number(id))])
      .then(([d, ps, ds]) => { setDoctor(d); setProfiles(ps); setDates(ds); setProfileId(String(ps.find((p) => p.isDefault)?.id || ps[0]?.id || '')); setDate(ds[0] || '') })
      .catch((e) => setError(e.response?.data?.message || 'Không thể tải dữ liệu đặt lịch'))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!id || !date) {
      setSlots([])
      setStartTime('')
      setSlotError('')
      setLoadingSlots(false)
      return
    }
    setLoadingSlots(true)
    setSlotError('')
    patientApi.slots(Number(id), date)
      .then((ss) => { setSlots(ss); setStartTime('') })
      .catch((e) => setSlotError(e.response?.data?.message || 'Không thể tải khung giờ'))
      .finally(() => setLoadingSlots(false))
  }, [id, date])

  const submit = async () => {
    if (!profileId || !date || !startTime) { setError('Vui lòng chọn hồ sơ, ngày và giờ khám'); return }
    setSubmitting(true); setError('')
    try {
      const held = await patientApi.hold(Number(id), date, startTime)
      const appt = await patientApi.createAppointment({ doctorId: Number(id), date, startTime, reason: reason.trim() || undefined, profileId: Number(profileId), holdId: held.holdId })
      toast.success(`Đặt lịch thành công: ${appt.code}`)
      navigate('/patient/appointments')
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Không thể đặt lịch')
    } finally { setSubmitting(false) }
  }

  if (loading) return <PatientState kind="loading" title="Đang chuẩn bị đặt lịch" description="Đang tải hồ sơ và lịch khám." headingLevel="h1" />
  if (error && !doctor) return <PatientState kind="error" title="Không thể mở trang đặt lịch" description={error} headingLevel="h1" />
  if (!doctor) return <PatientState kind="empty" title="Không tìm thấy bác sĩ" headingLevel="h1" />

  return (
    <PatientCard className="mx-auto max-w-3xl p-5 sm:p-7">
      <div className="mb-6">
        <PatientPageTitle>Đặt lịch khám</PatientPageTitle>
        <p className="mt-2 text-sm text-[#0D8F68]">{doctor.fullName || doctor.user?.fullName || 'Bác sĩ'} · {doctor.specialty?.name}</p>
      </div>
      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold text-[#4B5563]">
          Hồ sơ khám
          <select value={profileId} onChange={(e) => setProfileId(e.target.value)} className={`${patientControlClassName} mt-2`}>
            <option value="">Chọn hồ sơ</option>{profiles.map((p) => <option key={p.id} value={p.id}>{p.fullName} — {p.relationship}</option>)}
          </select>
        </label>
        <div className="text-sm font-semibold text-[#4B5563]">
          <p>Ngày khám</p>
          <div className="mt-2">
            <PatientDatePicker value={date} availableDates={dates} onConfirm={setDate} />
          </div>
        </div>
      </div>
      <div className="mt-5">
        <p className="mb-2 text-sm font-semibold text-[#4B5563]">Khung giờ</p>
        {loadingSlots && <PatientState kind="loading" title="Đang tải khung giờ" className="min-h-24 py-5" />}
        {!loadingSlots && slotError && <PatientState kind="error" title="Không thể tải khung giờ" description={slotError} className="min-h-24 py-5" />}
        {!loadingSlots && !slotError && slots.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => (
              <button
                type="button"
                key={s.startTime}
                disabled={!s.available}
                aria-pressed={startTime === s.startTime}
                onClick={() => setStartTime(s.startTime)}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 ${
                  startTime === s.startTime
                    ? 'border-[#0D8F68] bg-[#0D8F68] text-white'
                    : s.available
                      ? 'border-[#E5E7EB] bg-white text-[#1F2937] hover:border-[#0D8F68] hover:bg-[#EAFBF4]'
                      : 'cursor-not-allowed border-[#E5E7EB] bg-[#F7F9FA] text-[#9CA3AF]'
                }`}
              >
                {s.startTime.slice(0, 5)}
              </button>
            ))}
          </div>
        )}
        {!loadingSlots && !slotError && !slots.length && <PatientState kind="empty" title="Chưa có khung giờ" description="Vui lòng chọn ngày khác hoặc quay lại sau." className="min-h-24 py-5" />}
      </div>
      <label className="mt-5 block text-sm font-semibold text-[#4B5563]">
        Lý do khám
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={4} className={`${patientControlClassName} mt-2 min-h-28 resize-y`} placeholder="Mô tả ngắn triệu chứng..." />
      </label>
      <PatientButton type="button" disabled={submitting} aria-busy={submitting} onClick={submit} className="mt-5 w-full py-3">
        {submitting ? 'Đang xử lý...' : 'Xác nhận đặt lịch'}
      </PatientButton>
    </PatientCard>
  )
}
