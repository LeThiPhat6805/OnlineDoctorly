import api from '@/services/api'

export type ApptStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'

export interface Appointment {
  id: number
  code: string
  appointmentDate: string
  startTime: string
  endTime: string
  status: ApptStatus
  reason: string | null
  doctorNote: string | null
  cancelReason: string | null
  fee: string
  patient: { id: number; fullName: string; email: string; phone: string | null }
  doctor: { id: number; degree: string | null; user: { fullName: string }; specialty: { name: string } | null }
}

export const apptStatusLabel: Record<ApptStatus, { text: string; cls: string }> = {
  pending: { text: 'Chờ xác nhận', cls: 'bg-amber-100 text-amber-700' },
  confirmed: { text: 'Đã xác nhận', cls: 'bg-blue-100 text-blue-700' },
  completed: { text: 'Hoàn thành', cls: 'bg-emerald-100 text-emerald-700' },
  cancelled: { text: 'Đã hủy', cls: 'bg-gray-100 text-gray-500' },
  no_show: { text: 'Không đến', cls: 'bg-red-100 text-red-700' },
}

export const apptTabs = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'cancelled', label: 'Đã hủy' },
]

export const doctorApptApi = {
  list: (params: { status?: string; date?: string }) =>
    api.get<{ items: Appointment[] }>('/doctor/appointments', { params }).then((r) => r.data.items),
  setStatus: (id: number, status: string, extra?: { note?: string; reason?: string }) =>
    api.patch(`/doctor/appointments/${id}/status`, { status, ...extra }),
}

export const adminApptApi = {
  list: (params: { status?: string; date?: string; search?: string; page?: number }) =>
    api
      .get<{ items: Appointment[]; total: number; totalPages: number }>('/admin/appointments', { params })
      .then((r) => r.data),
  cancel: (id: number, reason?: string) => api.patch(`/admin/appointments/${id}/cancel`, { reason }),
}