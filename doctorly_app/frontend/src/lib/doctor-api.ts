import api from '@/services/api'
import type { AdminAccountInput } from '@/lib/admin-account-api'

export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface DoctorItem {
  id: number
  specialtyId: number | null
  degree: string | null
  experienceYears: number
  bio: string | null
  consultationFee: string
  clinicAddress: string | null
  licenseNumber: string | null
  approvalStatus: ApprovalStatus
  rejectReason: string | null
  user: { id: number; fullName: string; email: string; phone: string | null; status: 'active' | 'locked' }
  specialty: { id: number; name: string } | null
}

export interface DoctorUpdate {
  specialtyId?: number | null
  degree?: string
  experienceYears?: number
  consultationFee?: number
  clinicAddress?: string
  licenseNumber?: string
  bio?: string
}

export const doctorApi = {
  list: (params?: { search?: string; status?: string }) =>
    api.get<{ items: DoctorItem[] }>('/admin/doctors', { params }).then((r) => r.data.items),
  create: (data: AdminAccountInput) => api.post('/admin/doctors', data),
  update: (id: number, data: DoctorUpdate) => api.put(`/admin/doctors/${id}`, data),
  review: (id: number, status: 'approved' | 'rejected', reason?: string) =>
    api.patch(`/admin/doctors/${id}/approval`, { status, reason }),
  lock: (id: number, locked: boolean) => api.patch(`/admin/doctors/${id}/lock`, { locked }),
}