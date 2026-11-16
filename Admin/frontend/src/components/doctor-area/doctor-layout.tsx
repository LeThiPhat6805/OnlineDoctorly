import { Outlet } from 'react-router'
import { useAuthStore } from '@/stores/authStore'
import Logout from '@/components/auth/Logout'
import DoctorSidebar from './doctor-sidebar'

export default function DoctorLayout() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className="flex h-screen bg-gray-50">
      <DoctorSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-6">
          <h2 className="text-sm font-semibold text-gray-700">Khu vực bác sĩ</h2>
          <div className="flex items-center gap-4">
            <div className="text-right leading-tight">
              <p className="text-sm font-semibold text-gray-800">{user?.fullName}</p>
              <p className="text-[11px] uppercase tracking-wide text-emerald-700">{user?.role}</p>
            </div>
            <Logout />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}