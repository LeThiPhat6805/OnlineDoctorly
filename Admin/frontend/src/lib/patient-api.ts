import api from '@/services/api'

export interface Patient {
  id: number
  fullName: string
  email: string
  phone: string | null
  gender: 'male' | 'female' | 'other' | null
  dateOfBirth: string | null
  status: 'active' | 'locked'
  createdAt: string
}

export interface PatientList {
  items: Patient[]
  total: number
  page: number
  totalPages: number
}

export const patientApi = {
  list: (params: { search?: string; status?: string; page?: number }) =>
    api.get<PatientList>('/admin/patients', { params }).then((r) => r.data),
  lock: (id: number, locked: boolean) => api.patch(`/admin/patients/${id}/lock`, { locked }),
}