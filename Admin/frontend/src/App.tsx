import { Routes, Route, Navigate } from 'react-router'
import SignupPage from '@/pages/SignupPage'
import SigninPage from '@/pages/SigninPage'
import DashboardPage from '@/pages/DashboardPage'
import DoctorPage from '@/pages/DoctorPage'
import SpecialtyPage from '@/pages/SpecialtyPage'
import DoctorManagePage from '@/pages/DoctorManagePage'
import PatientPage from '@/pages/PatientPage'
import DoctorProfilePage from '@/pages/DoctorProfilePage'
import DoctorShiftsPage from '@/pages/DoctorShiftsPage'
import ShiftReviewPage from '@/pages/ShiftReviewPage'
import AdminAppointmentsPage from '@/pages/AdminAppointmentsPage'
import DoctorAppointmentsPage from '@/pages/DoctorAppointmentsPage'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import AdminLayout from '@/components/layout/admin-layout'
import DoctorLayout from '@/components/doctor-area/doctor-layout'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/signin" replace />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/signin" element={<SigninPage />} />

      {/* Khu vực admin: dùng chung sidebar + header */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/specialties" element={<SpecialtyPage />} />
          <Route path="/doctors" element={<DoctorManagePage />} />
          <Route path="/shifts" element={<ShiftReviewPage />} />
          <Route path="/patients" element={<PatientPage />} />
          <Route path="/appointments" element={<AdminAppointmentsPage />} />
        </Route>
      </Route>

      {/* Khu vực bác sĩ */}
      <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
        <Route element={<DoctorLayout />}>
          <Route path="/doctor" element={<DoctorPage />} />
          <Route path="/doctor/profile" element={<DoctorProfilePage />} />
          <Route path="/doctor/shifts" element={<DoctorShiftsPage />} />
          <Route path="/doctor/appointments" element={<DoctorAppointmentsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/signin" replace />} />
    </Routes>
  )
}