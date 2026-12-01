import api from '@/services/api'

export interface AdminReview {
  id: number
  rating: number
  comment: string | null
  isHidden: boolean
  createdAt: string
  patient: { id: number; fullName: string }
  appointment: { id: number; code: string; appointmentDate: string }
  doctor: {
    id: number
    user: { fullName: string }
    specialty: { name: string } | null
  }
}

export const adminReviewApi = {
  list: (params: { page: number; hidden?: boolean }) =>
    api.get<{ items: AdminReview[]; total: number; totalPages: number }>(
      '/admin/appointments/reviews',
      { params },
    ).then((response) => response.data),
  setVisibility: (id: number, isHidden: boolean) =>
    api.patch(`/admin/appointments/reviews/${id}/visibility`, { isHidden }),
}
