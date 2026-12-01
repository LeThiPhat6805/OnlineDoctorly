import { Menu } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import Logout from '@/components/auth/Logout'

interface AdminHeaderProps {
  onOpenMenu: () => void
}

export default function AdminHeader({ onOpenMenu }: AdminHeaderProps) {
  const user = useAuthStore((s) => s.user)

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-3 sm:px-6">
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Mở menu quản trị"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#064e3b] hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h2 className="text-sm font-semibold text-gray-700">Trang quản trị</h2>
      </div>
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <div className="min-w-0 text-right leading-tight">
          <p className="max-w-28 truncate text-sm font-semibold text-gray-800 sm:max-w-none">{user?.fullName}</p>
          <p className="text-[11px] uppercase tracking-wide text-emerald-700">{user?.role}</p>
        </div>
        <Logout className="shrink-0 px-3 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm" />
      </div>
    </header>
  )
}