import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, Bot, CalendarDays, MapPin, Send, Stethoscope } from 'lucide-react'
import {
  patientApi,
  type AIAppointmentSummary,
  type AIChatDoctor,
  type AIChatRequest,
  type AIChatResponse,
  type AIChatSlot,
  type AIChatSpecialty,
  type AIConversationState,
  type AIBookingSummary,
  type Profile,
} from '@/lib/patient-public-api'
import { PatientButton, PatientInput, PatientPageTitle, patientControlClassName } from '@/components/patient/patient-ui'

interface Message { role: 'user' | 'assistant'; text: string }

const appointmentStatusLabels: Record<AIAppointmentSummary['status'], string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  completed: 'Đã hoàn thành',
  cancelled: 'Đã hủy',
  no_show: 'Không đến',
}

function getErrorMessage(error: unknown) {
  return (error as { response?: { data?: { reply?: string; message?: string } } }).response?.data?.reply
    || (error as { response?: { data?: { message?: string } } }).response?.data?.message
    || 'Không thể kết nối trợ lý AI. Vui lòng thử lại.'
}

export default function PatientAIPage() {
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', text: 'Xin chào! Tôi là trợ lý Doctorly. Tôi có thể hỗ trợ tìm chuyên khoa, bác sĩ, lịch trống và hướng dẫn đặt lịch. Tôi không thay thế bác sĩ và không chẩn đoán/kê đơn.' }])
  const [text, setText] = useState('')
  const [conversationId, setConversationId] = useState('')
  const [conversationContext, setConversationContext] = useState<AIConversationState>({})
  const [needs, setNeeds] = useState<string[]>([])
  const [specialties, setSpecialties] = useState<AIChatSpecialty[]>([])
  const [recommendedSpecialty, setRecommendedSpecialty] = useState<AIChatSpecialty>()
  const [doctors, setDoctors] = useState<AIChatDoctor[]>([])
  const [alternativeDoctors, setAlternativeDoctors] = useState<AIChatDoctor[]>([])
  const [doctorSearchLoaded, setDoctorSearchLoaded] = useState(false)
  const [selectedDoctor, setSelectedDoctor] = useState<AIChatDoctor>()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [profilesLoading, setProfilesLoading] = useState(false)
  const [profilesError, setProfilesError] = useState('')
  const [profileId, setProfileId] = useState('')
  const [date, setDate] = useState('')
  const [reason, setReason] = useState('')
  const [slots, setSlots] = useState<AIChatSlot[]>([])
  const [slotsLoaded, setSlotsLoaded] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<AIChatSlot>()
  const [hold, setHold] = useState<{ holdId: number; expiresAt: string; summary: AIBookingSummary }>()
  const [completedCode, setCompletedCode] = useState('')
  const [emergencyActive, setEmergencyActive] = useState(false)
  const [appointments, setAppointments] = useState<AIAppointmentSummary[]>([])
  const [appointmentsLoaded, setAppointmentsLoaded] = useState(false)
  const [appointmentsLoading, setAppointmentsLoading] = useState(false)
  const [pendingAppointmentAction, setPendingAppointmentAction] = useState<AIChatResponse['pendingAction']>()
  const [reschedulingAppointment, setReschedulingAppointment] = useState<AIAppointmentSummary>()
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleSlots, setRescheduleSlots] = useState<AIChatSlot[]>([])
  const [rescheduleSlotsLoaded, setRescheduleSlotsLoaded] = useState(false)
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] = useState<AIChatSlot>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedDoctor) return
    setProfilesLoading(true)
    setProfilesError('')
    patientApi.profiles()
      .then((items) => {
        setProfiles(items)
        setProfileId(String(items.find((profile) => profile.isDefault)?.id || items[0]?.id || ''))
      })
      .catch((loadError: unknown) => setProfilesError(getErrorMessage(loadError)))
      .finally(() => setProfilesLoading(false))
  }, [selectedDoctor])

  const releaseHoldAfterEmergency = (activeHold: typeof hold, activeConversationId: string) => {
    if (!activeHold) return
    void patientApi.aiChat({
      action: 'decline_booking',
      holdId: activeHold.holdId,
      conversationId: activeConversationId,
      message: 'Giải phóng giữ chỗ do có dấu hiệu cấp cứu',
    }).catch((releaseError: unknown) => {
      setError(`Không thể giải phóng khung giờ đang giữ sau cảnh báo cấp cứu: ${getErrorMessage(releaseError)}`)
    })
  }

  const sendChat = async (request: Omit<AIChatRequest, 'conversationId'>, visibleMessage?: string) => {
    if (loading) return null
    if (visibleMessage) setMessages((current) => [...current, { role: 'user', text: visibleMessage }])
    setError('')
    setLoading(true)
    try {
      const response = await patientApi.aiChat({ ...request, conversationId: conversationId || undefined })
      setConversationId(response.conversationId)
      setMessages((current) => [...current, { role: 'assistant', text: response.reply }])
      if (response.state) setConversationContext(response.state)
      setNeeds(response.needs || [])
      if (response.specialties) setSpecialties(response.specialties)
      if ('specialty' in response) setRecommendedSpecialty(response.specialty || undefined)
      if (response.stopBooking || response.emergency) {
        releaseHoldAfterEmergency(hold, response.conversationId)
        setEmergencyActive(true)
        setHold(undefined)
        setSelectedDoctor(undefined)
        setSelectedSlot(undefined)
        setSlots([])
        setSlotsLoaded(false)
        setPendingAppointmentAction(undefined)
        setReschedulingAppointment(undefined)
        setRescheduleSlots([])
        setSelectedRescheduleSlot(undefined)
      }
      if (response.doctors || response.alternativeDoctors) {
        setDoctors(response.doctors || response.alternativeDoctors || [])
        setAlternativeDoctors(response.alternativeDoctors || [])
        setDoctorSearchLoaded(true)
      }
      if (response.slots) {
        setSlots(response.slots)
        setSlotsLoaded(true)
      }
      if (response.appointments) {
        setAppointments(response.appointments)
        setAppointmentsLoaded(true)
      }
      if (response.pendingAction) setPendingAppointmentAction(response.pendingAction)
      if (response.operation && response.updatedAppointment) {
        const updatedAppointment = response.updatedAppointment
        setAppointments((current) => current.map((item) => item.id === updatedAppointment.id ? updatedAppointment : item))
        setPendingAppointmentAction(undefined)
        setReschedulingAppointment(undefined)
        setRescheduleSlots([])
        setSelectedRescheduleSlot(undefined)
      }
      if (response.holdId && response.expiresAt && response.bookingSummary) {
        setHold({ holdId: response.holdId, expiresAt: response.expiresAt, summary: response.bookingSummary })
        setConversationContext((current) => ({
          ...current,
          specialtyName: response.bookingSummary?.specialty || current.specialtyName,
          requestedDate: response.bookingSummary?.date,
          requestedStartTime: response.bookingSummary?.startTime,
          reason: response.bookingSummary?.reason,
        }))
      }
      if (response.emergency || response.slotExpiredOrUnavailable) setHold(undefined)
      if (response.holdReleased) {
        setHold(undefined)
        setSelectedSlot(undefined)
      }
      if (request.action === 'decline_booking') {
        setHold(undefined)
        setSelectedSlot(undefined)
      }
      if (request.action === 'decline_action') {
        setPendingAppointmentAction(undefined)
        setReschedulingAppointment(undefined)
        setRescheduleSlots([])
        setRescheduleSlotsLoaded(false)
        setSelectedRescheduleSlot(undefined)
      }
      return response
    } catch (requestError: unknown) {
      const responseError = (requestError as { response?: { data?: AIChatResponse } }).response?.data
      const message = getErrorMessage(requestError)
      setError(message)
      setMessages((current) => [...current, { role: 'assistant', text: responseError?.reply || message }])
      if (responseError?.stopBooking) {
        releaseHoldAfterEmergency(hold, conversationId)
        setEmergencyActive(true)
        setHold(undefined)
        setSelectedDoctor(undefined)
        setSelectedSlot(undefined)
        setSlots([])
        setSlotsLoaded(false)
        setPendingAppointmentAction(undefined)
        setReschedulingAppointment(undefined)
        setRescheduleSlots([])
        setSelectedRescheduleSlot(undefined)
      }
      if (responseError?.slotExpiredOrUnavailable) {
        setHold(undefined)
        setSlots([])
        setSelectedSlot(undefined)
        setSlotsLoaded(true)
      }
      return null
    } finally {
      setLoading(false)
    }
  }

  const send = async (value = text) => {
    const message = value.trim()
    if (!message || loading) return
    setText('')
    await sendChat({ message }, message)
  }

  const loadSlots = async () => {
    if (!selectedDoctor || !date) return
    setSelectedSlot(undefined)
    setSlots([])
    setSlotsLoaded(false)
    await sendChat({
      action: 'slots',
      message: 'Tra cứu khung giờ trống',
      doctorId: selectedDoctor.id,
      date,
    }, `Tra cứu giờ trống ngày ${date}`)
    setSlotsLoaded(true)
  }

  const holdSlot = async () => {
    if (!selectedDoctor || !selectedSlot || !profileId || !date || !reason.trim()) return
    setHold(undefined)
    await sendChat({
      action: 'hold',
      message: 'Giữ chỗ khung giờ đã chọn',
      doctorId: selectedDoctor.id,
      profileId: Number(profileId),
      date,
      startTime: selectedSlot.startTime,
      reason: reason.trim(),
    }, `Giữ chỗ ${selectedSlot.startTime} ngày ${date}`)
  }

  const confirmBooking = async () => {
    if (!selectedDoctor || !selectedSlot || !hold || !profileId || !date || !reason.trim()) return
    const response = await sendChat({
      action: 'confirm_booking',
      confirmed: true,
      message: 'Xác nhận đặt lịch',
      holdId: hold.holdId,
      doctorId: selectedDoctor.id,
      profileId: Number(profileId),
      date,
      startTime: selectedSlot.startTime,
      reason: reason.trim(),
    }, 'Tôi xác nhận đặt lịch theo tóm tắt')
    if (!response?.appointmentId || !response.appointment?.code) return
    setCompletedCode(response.appointment.code)
    setHold(undefined)
    setSelectedDoctor(undefined)
    setSelectedSlot(undefined)
    setSlots([])
    setDoctors([])
    setAlternativeDoctors([])
    setDoctorSearchLoaded(false)
    setReason('')
    await loadAppointments()
  }

  const loadAppointments = async () => {
    setAppointmentsLoading(true)
    try {
      await sendChat({ action: 'list_appointments', message: 'Tra cứu lịch hẹn của tôi' }, 'Tra cứu lịch hẹn của tôi')
    } finally {
      setAppointmentsLoading(false)
    }
  }

  const declineBooking = async () => {
    if (!hold) return
    await sendChat({
      action: 'decline_booking',
      holdId: hold.holdId,
      message: 'Tôi từ chối đặt lịch',
    }, 'Tôi từ chối đặt lịch')
  }

  const declineAppointmentAction = async () => {
    if (!pendingAppointmentAction) return
    await sendChat({
      action: 'decline_action',
      message: 'Tôi từ chối yêu cầu đổi/hủy lịch',
    }, 'Tôi từ chối yêu cầu đổi/hủy lịch')
  }

  const prepareCancel = async (appointment: AIAppointmentSummary) => {
    await sendChat(
      { action: 'prepare_cancel', appointmentId: appointment.id, message: `Yêu cầu hủy lịch ${appointment.code}` },
      `Tôi muốn hủy lịch ${appointment.code}`
    )
  }

  const confirmCancel = async () => {
    const appointment = pendingAppointmentAction?.type === 'cancel' ? pendingAppointmentAction.appointment : undefined
    if (!appointment) return
    await sendChat({
      action: 'confirm_cancel',
      confirmed: true,
      appointmentId: appointment.id,
      message: `Xác nhận hủy lịch ${appointment.code}`,
    }, `Tôi xác nhận hủy lịch ${appointment.code}`)
  }

  const beginReschedule = (appointment: AIAppointmentSummary) => {
    setReschedulingAppointment(appointment)
    setRescheduleDate('')
    setRescheduleSlots([])
    setRescheduleSlotsLoaded(false)
    setSelectedRescheduleSlot(undefined)
    setPendingAppointmentAction(undefined)
  }

  const loadRescheduleSlots = async () => {
    if (!reschedulingAppointment || !rescheduleDate) return
    setSelectedRescheduleSlot(undefined)
    setRescheduleSlotsLoaded(false)
    const response = await sendChat({
      action: 'reschedule_slots',
      appointmentId: reschedulingAppointment.id,
      date: rescheduleDate,
      message: `Tra cứu giờ đổi lịch ngày ${rescheduleDate}`,
    }, `Tra cứu giờ đổi cho lịch ${reschedulingAppointment.code} ngày ${rescheduleDate}`)
    if (response?.slots) setRescheduleSlots(response.slots)
    setRescheduleSlotsLoaded(true)
  }

  const prepareReschedule = async () => {
    if (!reschedulingAppointment || !selectedRescheduleSlot) return
    await sendChat({
      action: 'prepare_reschedule',
      appointmentId: reschedulingAppointment.id,
      date: rescheduleDate,
      startTime: selectedRescheduleSlot.startTime,
      message: `Tóm tắt đổi lịch ${reschedulingAppointment.code}`,
    }, `Chuẩn bị đổi lịch ${reschedulingAppointment.code} sang ${rescheduleDate} ${selectedRescheduleSlot.startTime}`)
  }

  const confirmReschedule = async () => {
    const pending = pendingAppointmentAction
    if (pending?.type !== 'reschedule' || !pending.newDate || !pending.newStartTime) return
    await sendChat({
      action: 'confirm_reschedule',
      confirmed: true,
      appointmentId: pending.appointment.id,
      date: pending.newDate,
      startTime: pending.newStartTime,
      message: `Xác nhận đổi lịch ${pending.appointment.code}`,
    }, `Tôi xác nhận đổi lịch ${pending.appointment.code}`)
  }

  const contextDetails = [
    ['Triệu chứng', conversationContext.symptoms],
    ['Chuyên khoa', conversationContext.specialtyName],
    ['Khu vực', conversationContext.area],
    ['Ngày mong muốn', conversationContext.requestedDate],
    ['Giờ mong muốn', conversationContext.requestedStartTime],
    ['Lý do khám', conversationContext.reason],
    ['Phí tối thiểu', conversationContext.minFee != null ? `${conversationContext.minFee.toLocaleString('vi-VN')} đ` : null],
    ['Phí tối đa', conversationContext.maxFee != null ? `${conversationContext.maxFee.toLocaleString('vi-VN')} đ` : null],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '')

  return (
    <section className="flex min-h-[min(70vh,760px)] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
      <header className="flex items-start gap-3 border-b border-[#E5E7EB] p-4 sm:p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAFBF4] text-[#0D8F68]"><Bot className="h-5 w-5" /></span>
        <div>
          <PatientPageTitle className="text-xl sm:text-2xl">Trợ lý AI Doctorly</PatientPageTitle>
          <p className="mt-1 text-sm leading-5 text-[#6B7280]">Không thay thế bác sĩ · Không chẩn đoán hoặc kê đơn · Gặp dấu hiệu cấp cứu hãy gọi 115</p>
        </div>
      </header>
      {emergencyActive && (
        <div role="alert" className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:px-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p><strong>Có thể là tình huống cấp cứu.</strong> Dừng đặt lịch, gọi 115 hoặc đến cơ sở cấp cứu gần nhất. Trợ lý không bảo đảm phát hiện mọi trường hợp.</p>
        </div>
      )}
      <div aria-live="polite" aria-label="Nội dung trò chuyện" className="flex-1 space-y-3 overflow-y-auto bg-[#F7F9FA]/70 p-4 sm:p-5">
        {messages.map((message, index) => (
          <div key={index} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${message.role === 'user' ? 'ml-auto rounded-br-md bg-[#0D8F68] text-white' : 'rounded-bl-md border border-[#E5E7EB] bg-white text-[#1F2937] shadow-sm'}`}>
            {message.text}
          </div>
        ))}
        {loading && <div role="status" className="w-fit rounded-2xl rounded-bl-md border border-[#E5E7EB] bg-white px-4 py-3 text-sm text-[#6B7280]">Đang xử lý...</div>}
      </div>

      <aside aria-label="Ngữ cảnh hội thoại" className="border-t border-[#E5E7EB] bg-white px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#1F2937]">Thông tin đã ghi nhớ trong phiên</h2>
          {conversationId && <span className="text-xs text-[#6B7280]">Phiên hội thoại đang được duy trì</span>}
        </div>
        {contextDetails.length > 0 ? (
          <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {contextDetails.map(([label, value]) => (
              <div key={label} className="flex gap-1">
                <dt className="shrink-0 font-medium text-[#4B5563]">{label}:</dt>
                <dd className="text-[#6B7280]">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-1 text-sm text-[#6B7280]">Chưa có thông tin nhu cầu được ghi nhận.</p>
        )}
        {needs.length > 0 && !emergencyActive && (
          <p className="mt-2 text-xs text-[#6B7280]">Có thể cần bổ sung: {needs.join(', ')}</p>
        )}
      </aside>

      {(specialties.length > 0 || recommendedSpecialty) && !emergencyActive && (
        <div className="border-t border-[#E5E7EB] p-3 sm:p-4">
          {recommendedSpecialty && (
            <article className="mb-2 rounded-xl border border-[#0D8F68]/30 bg-[#EAFBF4] p-3">
              <div className="flex items-start gap-2">
                <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#0D8F68]" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-[#075744]">Gợi ý chuyên khoa: {recommendedSpecialty.name}</h2>
                  {recommendedSpecialty.description && <p className="mt-1 text-sm text-[#4B5563]">{recommendedSpecialty.description}</p>}
                  <p className="mt-1 text-xs text-[#6B7280]">Gợi ý hỗ trợ tìm kiếm, không phải chẩn đoán.</p>
                </div>
              </div>
            </article>
          )}
          {specialties.length > 0 && (
            <>
              <h2 className="mb-2 text-sm font-semibold text-[#1F2937]">Chuyên khoa có trong hệ thống</h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {specialties.map((specialty) => (
                  <button
                    key={specialty.id}
                    type="button"
                    disabled={loading}
                    onClick={() => { void sendChat({ message: `Tìm bác sĩ chuyên khoa ${specialty.name}` }, `Tìm bác sĩ chuyên khoa ${specialty.name}`) }}
                    className="min-w-44 rounded-xl border border-[#E5E7EB] bg-white p-3 text-left transition hover:border-[#0D8F68]/50 hover:bg-[#EAFBF4] disabled:opacity-60"
                  >
                    <span className="block text-sm font-semibold text-[#075744]">{specialty.name}</span>
                    {specialty.description && <span className="mt-1 block line-clamp-2 text-xs text-[#6B7280]">{specialty.description}</span>}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {doctors.length > 0 && !selectedDoctor && !emergencyActive && (
        <div className="max-h-60 space-y-2 overflow-y-auto border-t border-[#E5E7EB] p-3 sm:p-4">
          <p className="text-sm font-semibold text-[#1F2937]">Bác sĩ và lịch gần nhất từ dữ liệu hệ thống</p>
          {doctors.map((doctor) => (
            <div key={doctor.id} className="flex flex-col gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <p className="font-semibold text-[#075744]">{doctor.fullName}</p>
                <p className="mt-1 flex items-center gap-1 text-[#6B7280]"><Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />{doctor.specialty || 'Chưa có chuyên khoa'}</p>
                <p className="flex items-center gap-1 text-[#6B7280]"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{doctor.clinicAddress || 'Chưa có địa chỉ'}</p>
                <p className="text-[#6B7280]">Phí khám: {doctor.consultationFee.toLocaleString('vi-VN')} đ{doctor.ratingAvg !== undefined ? ` · Đánh giá ${doctor.ratingAvg.toFixed(1)}/5` : ''}</p>
                {doctor.nextAvailableSlot && <p className="flex items-center gap-1 text-[#075744]"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />Khung giờ gần nhất: {doctor.nextAvailableSlot.date} · {doctor.nextAvailableSlot.startTime}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <PatientButton type="button" disabled={loading} onClick={() => { setSelectedDoctor(doctor); setHold(undefined); setSlots([]); setSlotsLoaded(false); setSelectedSlot(undefined) }}>
                  Chọn và đặt qua trợ lý
                </PatientButton>
                <PatientButton type="button" tone="secondary" disabled={loading} onClick={() => navigate(`/patient/booking/${doctor.id}`)}>
                  Đặt thủ công
                </PatientButton>
              </div>
            </div>
          ))}
        </div>
      )}
      {doctorSearchLoaded && doctors.length === 0 && !emergencyActive && (
        <div className="border-t border-[#E5E7EB] p-3 sm:p-4">
          <p role="status" className="text-sm text-[#6B7280]">Chưa tìm thấy bác sĩ phù hợp từ dữ liệu hệ thống. Hãy thử đổi chuyên khoa, khu vực, mức phí hoặc thời gian.</p>
          <PatientButton type="button" tone="secondary" className="mt-2" onClick={() => navigate('/patient/search')}>Mở tìm kiếm và đặt lịch thủ công</PatientButton>
        </div>
      )}
      {appointmentsLoading && <p role="status" className="border-t border-[#E5E7EB] px-4 py-3 text-sm text-[#6B7280]">Đang tải lịch thuộc tài khoản của bạn...</p>}
      {appointmentsLoaded && appointments.length === 0 && !appointmentsLoading && (
        <p role="status" className="border-t border-[#E5E7EB] px-4 py-3 text-sm text-[#6B7280]">Tài khoản của bạn hiện chưa có lịch hẹn.</p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-[#E5E7EB] bg-white p-3 sm:p-4">
        <PatientButton type="button" tone="secondary" disabled={loading || appointmentsLoading} onClick={loadAppointments}>
          {appointmentsLoading ? 'Đang tải lịch hẹn...' : 'Tra cứu lịch hẹn của tôi'}
        </PatientButton>
        {!emergencyActive && <PatientButton type="button" tone="secondary" disabled={loading} onClick={() => navigate('/patient/search')}>Chuyển sang đặt lịch thủ công</PatientButton>}
      </div>

      {appointments.length > 0 && (
        <div className="max-h-72 space-y-2 overflow-y-auto border-t border-[#E5E7EB] p-3 sm:p-4">
          <h2 className="text-sm font-semibold text-[#1F2937]">Lịch hẹn thuộc tài khoản của bạn</h2>
          {appointments.map((appointment) => (
            <article key={appointment.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <p className="font-semibold text-[#075744]">{appointment.code} · {appointment.doctorName || 'Bác sĩ'}</p>
              <p className="mt-1 text-sm text-[#4B5563]">{appointment.specialty || 'Chưa có chuyên khoa'} · {appointment.facility || 'Chưa cập nhật cơ sở'}</p>
              <p className="text-sm text-[#4B5563]">{appointment.date} · {appointment.startTime}–{appointment.endTime} · {appointmentStatusLabels[appointment.status]}</p>
              {appointment.profileName && <p className="text-sm text-[#6B7280]">Hồ sơ: {appointment.profileName}</p>}
              <p className="text-sm text-[#6B7280]">Lý do: {appointment.reason || 'Chưa ghi nhận'}</p>
              {['pending', 'confirmed'].includes(appointment.status) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <PatientButton type="button" tone="secondary" disabled={loading || emergencyActive} onClick={() => beginReschedule(appointment)}>Đổi lịch</PatientButton>
                  <PatientButton type="button" tone="secondary" disabled={loading || emergencyActive} onClick={() => prepareCancel(appointment)}>Hủy lịch</PatientButton>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {reschedulingAppointment && !pendingAppointmentAction && !emergencyActive && (
        <div className="space-y-3 border-t border-[#E5E7EB] bg-white p-3 sm:p-4">
          <h2 className="text-sm font-semibold text-[#1F2937]">Chọn giờ mới cho {reschedulingAppointment.code}</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <PatientInput type="date" min={new Date().toISOString().slice(0, 10)} value={rescheduleDate} disabled={loading} onChange={(event) => { setRescheduleDate(event.target.value); setRescheduleSlots([]); setRescheduleSlotsLoaded(false); setSelectedRescheduleSlot(undefined) }} />
            <PatientButton type="button" tone="secondary" disabled={loading || !rescheduleDate} onClick={loadRescheduleSlots}>Tra cứu giờ trống</PatientButton>
          </div>
          {rescheduleSlots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {rescheduleSlots.filter((slot) => slot.available).map((slot) => (
                <button key={slot.startTime} type="button" disabled={loading} aria-pressed={selectedRescheduleSlot?.startTime === slot.startTime} onClick={() => setSelectedRescheduleSlot(slot)} className={`min-h-10 rounded-xl border px-3 py-2 text-sm ${selectedRescheduleSlot?.startTime === slot.startTime ? 'border-[#0D8F68] bg-[#0D8F68] text-white' : 'border-[#E5E7EB] bg-white text-[#1F2937]'}`}>
                  {slot.startTime}–{slot.endTime}
                </button>
              ))}
            </div>
          )}
          {rescheduleSlotsLoaded && rescheduleSlots.length === 0 && (
            <p role="status" className="text-sm text-[#6B7280]">Không có khung giờ trống cho ngày này. Hãy chọn ngày khác.</p>
          )}
          {selectedRescheduleSlot && <PatientButton type="button" disabled={loading} onClick={prepareReschedule}>Xem tóm tắt đổi lịch</PatientButton>}
          <button type="button" className="block text-sm text-[#6B7280] underline" onClick={() => { setReschedulingAppointment(undefined); setRescheduleSlots([]); setRescheduleSlotsLoaded(false) }}>Đóng</button>
        </div>
      )}

      {pendingAppointmentAction && !emergencyActive && (
        <div className="space-y-3 border-t border-amber-200 bg-amber-50 p-3 sm:p-4">
          {pendingAppointmentAction.type === 'cancel' ? (
            <>
              <h2 className="font-semibold text-amber-900">Xác nhận hủy lịch</h2>
              <p className="text-sm text-amber-900">{pendingAppointmentAction.appointment.code} · {pendingAppointmentAction.appointment.doctorName} · {pendingAppointmentAction.appointment.date} {pendingAppointmentAction.appointment.startTime}–{pendingAppointmentAction.appointment.endTime}</p>
              <PatientButton type="button" disabled={loading} onClick={confirmCancel}>Tôi xác nhận hủy</PatientButton>
            </>
          ) : (
            <>
              <h2 className="font-semibold text-amber-900">Xác nhận đổi lịch</h2>
              <p className="text-sm text-amber-900">{pendingAppointmentAction.appointment.code} · {pendingAppointmentAction.appointment.doctorName} · {pendingAppointmentAction.appointment.date} {pendingAppointmentAction.appointment.startTime} → {pendingAppointmentAction.newDate} {pendingAppointmentAction.newStartTime}–{pendingAppointmentAction.newEndTime}</p>
              <PatientButton type="button" disabled={loading} onClick={confirmReschedule}>Tôi xác nhận đổi lịch</PatientButton>
            </>
          )}
          <PatientButton type="button" tone="secondary" disabled={loading} onClick={declineAppointmentAction}>Từ chối, không thực hiện</PatientButton>
        </div>
      )}

      {selectedDoctor && !emergencyActive && (
        <div className="max-h-[45vh] space-y-3 overflow-y-auto border-t border-[#E5E7EB] bg-white p-3 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#075744]">{selectedDoctor.fullName}</p>
              <p className="text-xs text-[#6B7280]">{selectedDoctor.specialty} · {selectedDoctor.consultationFee.toLocaleString('vi-VN')} đ</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="text-sm font-medium text-[#0D8F68] underline" onClick={() => navigate(`/patient/booking/${selectedDoctor.id}`)}>Đặt thủ công</button>
              <button type="button" className="text-sm font-medium text-[#0D8F68] underline" onClick={() => { setSelectedDoctor(undefined); setHold(undefined); setSlots([]); setSlotsLoaded(false) }}>Chọn bác sĩ khác</button>
            </div>
          </div>

          {!hold && (
            <>
              {profilesError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{profilesError}</p>}
              {!profilesLoading && !profilesError && profiles.length === 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Chưa có hồ sơ bệnh nhân để đặt lịch.
                  <button type="button" className="ml-1 font-semibold underline" onClick={() => navigate('/patient/profiles')}>Quản lý hồ sơ</button>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-[#4B5563]">
                  Hồ sơ bệnh nhân
                  <select value={profileId} disabled={profilesLoading || loading} onChange={(event) => setProfileId(event.target.value)} className={`${patientControlClassName} mt-1`}>
                    <option value="">{profilesLoading ? 'Đang tải hồ sơ...' : 'Chọn hồ sơ'}</option>
                    {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.fullName}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium text-[#4B5563]">
                  Ngày khám
                  <PatientInput type="date" min={new Date().toISOString().slice(0, 10)} value={date} disabled={loading} onChange={(event) => { setDate(event.target.value); setSlots([]); setSelectedSlot(undefined); setHold(undefined) }} className="mt-1" />
                </label>
              </div>
              <label className="block text-sm font-medium text-[#4B5563]">
                Lý do khám
                <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} disabled={loading} className={`${patientControlClassName} mt-1 min-h-20 resize-y`} placeholder="Mô tả ngắn lý do khám..." />
              </label>
              <PatientButton type="button" disabled={loading || !date} onClick={loadSlots}>Tra cứu khung giờ thực tế</PatientButton>
              {slots.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium text-[#4B5563]">Chọn khung giờ còn trống</p>
                  <div className="flex flex-wrap gap-2">
                    {slots.filter((slot) => slot.available).map((slot) => (
                      <button type="button" key={slot.startTime} disabled={loading} aria-pressed={selectedSlot?.startTime === slot.startTime} onClick={() => setSelectedSlot(slot)} className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold ${selectedSlot?.startTime === slot.startTime ? 'border-[#0D8F68] bg-[#0D8F68] text-white' : 'border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#EAFBF4]'}`}>
                        {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {slotsLoaded && slots.length === 0 && (
                <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Không có khung giờ trống trong ngày đã chọn. Hãy thử ngày khác hoặc chọn bác sĩ thay thế.</p>
              )}
              {alternativeDoctors.length > 0 && (
                <div className="space-y-2 rounded-xl border border-[#E5E7EB] p-3">
                  <h3 className="text-sm font-semibold text-[#1F2937]">Bác sĩ thay thế từ dữ liệu hệ thống</h3>
                  {alternativeDoctors.map((doctor) => (
                    <div key={doctor.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>{doctor.fullName} · {doctor.specialty || 'Chưa có chuyên khoa'} · {doctor.consultationFee.toLocaleString('vi-VN')} đ</span>
                      <PatientButton type="button" tone="secondary" disabled={loading} onClick={() => { setSelectedDoctor(doctor); setSlots([]); setSlotsLoaded(false); setSelectedSlot(undefined); setAlternativeDoctors([]) }}>Chọn</PatientButton>
                    </div>
                  ))}
                </div>
              )}
              {selectedSlot && (
                <PatientButton type="button" disabled={loading || profilesLoading || !profileId || !reason.trim()} onClick={holdSlot}>
                  Giữ chỗ và xem tóm tắt
                </PatientButton>
              )}
            </>
          )}

          {hold && (
            <div className="space-y-3 rounded-xl border border-[#0D8F68]/30 bg-[#EAFBF4] p-4">
              <h2 className="font-semibold text-[#075744]">Tóm tắt lịch hẹn — cần xác nhận</h2>
              <dl className="grid gap-1 text-sm text-[#1F2937] sm:grid-cols-2">
                <div><dt className="inline font-medium">Bác sĩ: </dt><dd className="inline">{hold.summary.doctorName}</dd></div>
                <div><dt className="inline font-medium">Chuyên khoa: </dt><dd className="inline">{hold.summary.specialty || '—'}</dd></div>
                <div><dt className="inline font-medium">Hồ sơ: </dt><dd className="inline">{hold.summary.profileName}</dd></div>
                <div><dt className="inline font-medium">Thời gian: </dt><dd className="inline">{hold.summary.date} · {hold.summary.startTime}–{hold.summary.endTime}</dd></div>
                <div><dt className="inline font-medium">Phí khám: </dt><dd className="inline">{hold.summary.fee?.toLocaleString('vi-VN') ?? '—'} đ</dd></div>
                <div className="sm:col-span-2"><dt className="inline font-medium">Lý do: </dt><dd className="inline">{hold.summary.reason}</dd></div>
              </dl>
              <p className="text-xs text-[#6B7280]">Giữ chỗ đến {new Date(hold.expiresAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}. Backend sẽ kiểm tra lại trước khi đặt.</p>
              <div className="flex flex-wrap gap-2">
                <PatientButton type="button" disabled={loading} onClick={confirmBooking}>Tôi xác nhận đặt lịch</PatientButton>
                <PatientButton type="button" tone="secondary" disabled={loading} onClick={declineBooking}>Từ chối và giải phóng khung giờ</PatientButton>
              </div>
            </div>
          )}
        </div>
      )}

      {completedCode && <div role="status" className="border-t border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">Backend đã xác nhận đặt lịch thành công. Mã lịch hẹn: {completedCode}</div>}
      {error && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:mx-5">{error}</div>}
      <form onSubmit={(event) => { event.preventDefault(); void send() }} className="border-t border-[#E5E7EB] bg-white p-3 sm:p-4">
        <div className="flex gap-2">
          <PatientInput
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Nhập triệu chứng hoặc yêu cầu..."
            aria-label="Tin nhắn gửi trợ lý AI"
            className="min-w-0 flex-1"
          />
          <PatientButton type="submit" aria-label="Gửi tin nhắn" disabled={loading || !text.trim()}>
            <Send className="h-4 w-4" /><span className="hidden sm:inline">Gửi</span>
          </PatientButton>
        </div>
      </form>
    </section>
  )
}
