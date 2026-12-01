import { Bell, CalendarDays, Home, MapPin, MessageCircle, Search, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { useAuthStore } from '@/stores/authStore'
import Logout from '@/components/auth/Logout'

const menu = [
  { to: '/patient', label: 'Trang chủ', icon: Home },
  { to: '/patient/search', label: 'Tìm kiếm', icon: Search },
  { to: '/patient/appointments', label: 'Lịch hẹn', icon: CalendarDays },
  { to: '/patient/profiles', label: 'Hồ sơ', icon: UserRound },
  { to: '/patient/notifications', label: 'Thông báo', icon: Bell },
  { to: '/patient/ai', label: 'Trợ lý AI', icon: MessageCircle },
]

export default function PatientLayout() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className="min-h-screen bg-[#F7F9FA] text-[#1F2937] md:flex">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 flex-col bg-[#075744] text-white md:flex">
        <NavLink to="/patient" className="flex items-center gap-3 px-6 py-6 font-bold tracking-tight">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#075744]">
            <MapPin className="h-5 w-5" fill="currentColor" />
          </span>
          <span className="text-lg">doctorly</span>
        </NavLink>

        <nav aria-label="Điều hướng bệnh nhân" className="flex-1 space-y-1 px-3">
          {menu.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/patient'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-[#075744] shadow'
                    : 'text-emerald-100 hover:bg-white/10'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <p className="px-6 py-4 text-[10px] font-semibold tracking-wider text-emerald-200">
          DOCTORLY PATIENT • VN
        </p>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col md:ml-64">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2 md:gap-0">
            <NavLink to="/patient" className="flex items-center gap-2 font-bold text-[#075744] md:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAFBF4]">
                <MapPin className="h-4 w-4" fill="currentColor" />
              </span>
              doctorly
            </NavLink>
            <h1 className="hidden text-sm font-semibold text-[#1F2937] md:block">Khu vực bệnh nhân</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="min-w-0 max-w-[108px] text-right leading-tight sm:max-w-none">
              <p className="truncate text-xs font-semibold text-[#1F2937] sm:text-sm">{user?.fullName}</p>
              <p className="text-[10px] uppercase tracking-wide text-[#0D8F68] sm:text-[11px]">Bệnh nhân</p>
            </div>
            <Logout className="rounded-lg bg-[#0D8F68] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B7550] sm:px-5 sm:text-sm" />
          </div>
        </header>

        <nav aria-label="Điều hướng bệnh nhân" className="grid grid-cols-3 gap-2 border-b border-[#E5E7EB] bg-white p-3 md:hidden">
          {menu.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/patient'}
              className={({ isActive }) =>
                `flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-[#EAFBF4] text-[#075744]'
                    : 'text-[#4B5563] hover:bg-[#F7F9FA]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
