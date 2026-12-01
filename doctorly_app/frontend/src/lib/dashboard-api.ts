import api from '@/services/api'
import type { Appointment } from '@/lib/appointment-api'

export interface AdminDashboardData {
  stats: {
    doctorCount: number
    pendingDoctorCount: number
    patientCount: number
    specialtyCount: number
    pendingShiftCount: number
    appointmentCount: number
    pendingAppointmentCount: number
  }
  recentAppointments: Pick<
    Appointment,
    'id' | 'code' | 'appointmentDate' | 'startTime' | 'status' | 'fee'
  >[] & {
    patient: { id: number; fullName: string }
    doctor: { id: number; degree: string | null; user: { fullName: string } }
  }[]
}

export const dashboardApi = {
  get: () => api.get<AdminDashboardData>('/admin/dashboard').then((r) => r.data),
}
