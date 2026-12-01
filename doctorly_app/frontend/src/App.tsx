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
import AdminReviewsPage from '@/pages/AdminReviewsPage'
import DoctorAppointmentsPage from '@/pages/DoctorAppointmentsPage'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import AdminLayout from '@/components/layout/admin-layout'
import DoctorLayout from '@/components/doctor-area/doctor-layout'
import PatientLayout from '@/components/patient/PatientLayout'
import PatientHomePage from '@/pages/patient/PatientHomePage'
import PatientSearchPage from '@/pages/patient/PatientSearchPage'
import PatientDoctorPage from '@/pages/patient/PatientDoctorPage'
import PatientBookingPage from '@/pages/patient/PatientBookingPage'
import PatientAppointmentsPage from '@/pages/patient/PatientAppointmentsPage'
import PatientProfilesPage from '@/pages/patient/PatientProfilesPage'
import PatientNotificationsPage from '@/pages/patient/PatientNotificationsPage'
import PatientAIPage from '@/pages/patient/PatientAIPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/signin" replace />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/signin" element={<SigninPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<ProtectedRoute allowedRoles={['user']} />}>
        <Route element={<PatientLayout />}>
          <Route path="/patient" element={<PatientHomePage />} />
          <Route path="/patient/search" element={<PatientSearchPage />} />
          <Route path="/patient/doctors/:id" element={<PatientDoctorPage />} />
          <Route path="/patient/booking/:id" element={<PatientBookingPage />} />
          <Route path="/patient/appointments" element={<PatientAppointmentsPage />} />
          <Route path="/patient/profiles" element={<PatientProfilesPage />} />
          <Route path="/patient/notifications" element={<PatientNotificationsPage />} />
          <Route path="/patient/ai" element={<PatientAIPage />} />
        </Route>
      </Route>

      {/* Khu vực admin: dùng chung sidebar + header */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/specialties" element={<SpecialtyPage />} />
          <Route path="/doctors" element={<DoctorManagePage />} />
          <Route path="/shifts" element={<ShiftReviewPage />} />
          <Route path="/patients" element={<PatientPage />} />
          <Route path="/appointments" element={<AdminAppointmentsPage />} />
          <Route path="/reviews" element={<AdminReviewsPage />} />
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