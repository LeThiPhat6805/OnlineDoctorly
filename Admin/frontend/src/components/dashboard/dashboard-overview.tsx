import { useAuthStore } from '@/stores/authStore'
import Logout from '@/components/auth/Logout'

export default function DashboardOverview() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-2">
        Xin chào, <b>{user?.fullName}</b> ({user?.role})
      </p>
      <div className="mt-4">
        <Logout />
      </div>
    </div>
  )
}