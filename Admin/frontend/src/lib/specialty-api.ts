import api from '@/services/api'

export interface Specialty {
  id: number
  name: string
  description: string | null
  iconUrl: string | null
  isActive: boolean
  doctorCount: number
}

export interface SpecialtyInput {
  name: string
  description?: string
}

export const specialtyApi = {
  list: (params?: { search?: string; active?: string }) =>
    api.get<{ items: Specialty[] }>('/admin/specialties', { params }).then((r) => r.data.items),
  create: (data: SpecialtyInput) => api.post('/admin/specialties', data),
  update: (id: number, data: Partial<SpecialtyInput> & { isActive?: boolean }) =>
    api.put(`/admin/specialties/${id}`, data),
  remove: (id: number) => api.delete(`/admin/specialties/${id}`),
}