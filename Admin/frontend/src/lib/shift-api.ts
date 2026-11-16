import api from '@/services/api'

export type ShiftStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface Shift {
  id: number
  doctorId: number
  workDate: string
  startTime: string
  endTime: string
  slotMinutes: number
  status: ShiftStatus
  rejectReason: string | null
  doctor?: { id: number; degree: string | null; user: { fullName: string; email: string } }
}

export const shiftStatusLabel: Record<ShiftStatus, { text: string; cls: string }> = {
  pending: { text: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-700' },
  approved: { text: 'Đã duyệt', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { text: 'Từ chối', cls: 'bg-red-100 text-red-700' },
  cancelled: { text: 'Đã hủy', cls: 'bg-gray-100 text-gray-500' },
}

export const doctorShiftApi = {
  list: () => api.get<{ items: Shift[] }>('/doctor/shifts').then((r) => r.data.items),
  create: (d: { workDate: string; startTime: string; endTime: string; slotMinutes: number }) =>
    api.post('/doctor/shifts', d),
  cancel: (id: number) => api.delete(`/doctor/shifts/${id}`),
}

export const adminShiftApi = {
  list: (params: { status?: string; date?: string }) =>
    api.get<{ items: Shift[] }>('/admin/shifts', { params }).then((r) => r.data.items),
  review: (ids: number[], status: 'approved' | 'rejected', reason?: string) =>
    api.patch('/admin/shifts/review', { ids, status, reason }),
}