import { useAuthStore } from '@/stores/authStore'
import Logout from '@/components/auth/Logout'

export default function AdminHeader() {
  const user = useAuthStore((s) => s.user)

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-6">
      <h2 className="text-sm font-semibold text-gray-700">Trang quản trị</h2>
      <div className="flex items-center gap-4">
        <div className="text-right leading-tight">
          <p className="text-sm font-semibold text-gray-800">{user?.fullName}</p>
          <p className="text-[11px] uppercase tracking-wide text-emerald-700">{user?.role}</p>
        </div>
        <Logout />
      </div>
    </header>
  )
}