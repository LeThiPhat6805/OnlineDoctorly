import api from '@/services/api'

export interface Specialty { id: number; name: string; description?: string; iconUrl?: string }
export interface Doctor {
  id: number
  fullName?: string
  user?: { fullName: string; avatarUrl?: string }
  avatarUrl?: string
  degree?: string
  experienceYears: number
  bio?: string
  consultationFee: string
  clinicAddress?: string
  ratingAvg: string
  ratingCount: number
  specialty?: { id: number; name: string }
  nextAvailableSlot?: { date: string; startTime: string } | null
}
export interface Profile {
  id: number
  fullName: string
  relationship: 'self' | 'parent' | 'child' | 'spouse' | 'other'
  gender?: 'male' | 'female' | 'other'
  dateOfBirth?: string
  phone?: string
  isDefault: boolean
}
export interface Appointment {
  id: number
  code: string
  appointmentDate: string
  startTime: string
  endTime: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
  reason?: string
  doctorNote?: string
  cancelReason?: string
  fee: string
  profile?: Profile
  doctor?: { id: number; degree?: string; clinicAddress?: string; consultationFee: string; user: { fullName: string; avatarUrl?: string }; specialty?: { name: string } }
}
export interface NotificationItem {
  id: number
  type: string
  title: string
  content: string
  isRead: boolean
  appointmentId?: number
  createdAt: string
}

export interface AIChatDoctor {
  id: number
  fullName: string
  degree?: string
  specialty?: string
  clinicAddress?: string
  consultationFee: number
  ratingAvg?: number
  nextAvailableSlot?: { date: string; startTime: string } | null
}
export interface AIChatSlot {
  startTime: string
  endTime: string
  available: boolean
}
export interface AIChatSpecialty {
  id: number
  name: string
  description?: string
}
export interface AIConversationState {
  symptoms?: string | null
  specialtyId?: number | null
  specialtyName?: string | null
  area?: string | null
  minFee?: number | null
  maxFee?: number | null
  requestedDate?: string | null
  requestedStartTime?: string | null
  reason?: string | null
}
export interface AIBookingSummary {
  doctorName: string
  specialty?: string
  profileName: string
  date: string
  startTime: string
  endTime: string
  reason: string
  fee: number | null
}
export interface AIAppointmentSummary {
  id: number
  code: string
  doctorId: number
  doctorName: string | null
  facility: string | null
  specialty: string | null
  profileName: string | null
  date: string
  startTime: string
  endTime: string
  status: Appointment['status']
  reason: string | null
}
export interface AIChatResponse {
  conversationId: string
  reply: string
  doctors?: AIChatDoctor[]
  alternativeDoctors?: AIChatDoctor[]
  specialties?: AIChatSpecialty[]
  specialty?: AIChatSpecialty | null
  state?: AIConversationState
  needs?: string[]
  slots?: AIChatSlot[]
  doctorId?: number
  date?: string
  holdId?: number
  expiresAt?: string
  bookingSummary?: AIBookingSummary
  appointmentId?: number
  appointment?: { id: number; code: string }
  updatedAppointment?: AIAppointmentSummary
  appointments?: AIAppointmentSummary[]
  pendingAction?: {
    type: 'cancel' | 'reschedule'
    appointment: AIAppointmentSummary
    newDate?: string
    newStartTime?: string
    newEndTime?: string
  }
  operation?: 'cancelled' | 'rescheduled'
  emergency?: boolean
  stopBooking?: boolean
  holdReleased?: boolean
  confirmationRequired?: boolean
  slotExpiredOrUnavailable?: boolean
  suggestions?: string[]
}
export interface AIChatRequest {
  message: string
  conversationId?: string
  action?: 'slots' | 'hold' | 'confirm_booking' | 'decline_booking' | 'list_appointments' | 'prepare_cancel' | 'confirm_cancel' | 'reschedule_slots' | 'prepare_reschedule' | 'confirm_reschedule' | 'decline_action'
  confirmed?: boolean
  doctorId?: number
  profileId?: number
  date?: string
  startTime?: string
  reason?: string
  holdId?: number
  appointmentId?: number
}

export const patientApi = {
  me: () => api.get<{ user: Record<string, unknown> }>('/auth/me').then((r) => r.data.user),
  specialties: () => api.get<{ items: Specialty[] }>('/specialties').then((r) => r.data.items),
  doctors: (params: Record<string, string | number | undefined>) =>
    api.get<{ items: Doctor[]; total: number }>('/doctors', { params }).then((r) => r.data),
  doctor: (id: number) => api.get<{ item: Doctor }>(`/doctors/${id}`).then((r) => r.data.item),
  workDates: (id: number) => api.get<{ dates: string[] }>(`/doctors/${id}/work-dates`).then((r) => r.data.dates),
  slots: (doctorId: number, date: string) =>
    api.get<{ slots: { startTime: string; endTime: string; available: boolean }[] }>('/appointments/slots', { params: { doctorId, date } }).then((r) => r.data.slots),
  hold: (doctorId: number, date: string, startTime: string) =>
    api.post<{ holdId: number }>('/appointments/holds', { doctorId, date, startTime }).then((r) => r.data),
  profiles: () => api.get<{ items: Profile[] }>('/profiles').then((r) => r.data.items),
  createProfile: (data: Partial<Profile>) => api.post<{ item: Profile }>('/profiles', data).then((r) => r.data.item),
  updateProfile: (id: number, data: Partial<Profile>) => api.put<{ item: Profile }>(`/profiles/${id}`, data).then((r) => r.data.item),
  deleteProfile: (id: number) => api.delete(`/profiles/${id}`),
  updateUser: (data: Record<string, unknown>) => api.put('/auth/profile', data),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (email: string, otp: string, newPassword: string) => api.post('/auth/reset-password', { email, otp, newPassword }),
  createAppointment: (data: { doctorId: number; date: string; startTime: string; reason?: string; profileId?: number; holdId?: number }) =>
    api.post<{ item: Appointment }>('/appointments', data).then((r) => r.data.item),
  appointments: (params: Record<string, string | number | undefined>) =>
    api.get<{ items: Appointment[]; total: number }>('/appointments/mine', { params }).then((r) => r.data),
  cancelAppointment: (id: number, reason?: string) => api.patch(`/appointments/${id}/cancel`, { reason }),
  rescheduleAppointment: (id: number, date: string, startTime: string) =>
    api.patch<{ item: Appointment }>(`/appointments/${id}/reschedule`, { date, startTime }).then((r) => r.data.item),
  review: (id: number, rating: number, comment?: string) => api.post(`/appointments/${id}/review`, { rating, comment }),
  doctorReviews: (id: number) => api.get<{ items: unknown[] }>(`/doctors/${id}/reviews`).then((r) => r.data.items),
  compareDoctors: (ids: number[]) => api.get<{ items: Doctor[] }>(`/doctors/compare`, { params: { ids: ids.join(',') } }).then((r) => r.data.items),
  notifications: (page = 1) => api.get<{ items: NotificationItem[]; total: number }>('/notifications', { params: { page } }).then((r) => r.data),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data.count),
  markRead: (id: number) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  aiChat: (data: AIChatRequest) => api.post<AIChatResponse>('/ai/chat', data).then((r) => r.data),
}
