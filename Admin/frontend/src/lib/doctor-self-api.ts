import api from '@/services/api'
import type { ApprovalStatus } from '@/lib/doctor-api'

export interface MyProfile {
  id: number
  degree: string | null
  experienceYears: number
  bio: string | null
  consultationFee: string
  clinicAddress: string | null
  licenseNumber: string | null
  approvalStatus: ApprovalStatus
  rejectReason: string | null
  user: { id: number; fullName: string; email: string; phone: string | null }
  specialty: { id: number; name: string } | null
}

export interface ProfileInput {
  degree?: string
  experienceYears?: number
  bio?: string
  clinicAddress?: string
  licenseNumber?: string
  phone?: string
}

export const doctorSelfApi = {
  getProfile: () => api.get<{ item: MyProfile }>('/doctor/profile').then((r) => r.data.item),
  updateProfile: (data: ProfileInput) =>
    api.put<{ item: MyProfile }>('/doctor/profile', data).then((r) => r.data.item),
  resubmit: () => api.post<{ item: MyProfile }>('/doctor/profile/resubmit').then((r) => r.data.item),
}