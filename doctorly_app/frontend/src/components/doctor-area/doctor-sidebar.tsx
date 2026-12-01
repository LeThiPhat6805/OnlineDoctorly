import { NavLink } from 'react-router'
import { LayoutDashboard, UserRound, CalendarClock, CalendarCheck, MapPin } from 'lucide-react'

const menu = [
  { to: '/doctor', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/doctor/profile', label: 'Hồ sơ cá nhân', icon: UserRound },
  { to: '/doctor/shifts', label: 'Lịch làm việc', icon: CalendarClock },
  { to: '/doctor/appointments', label: 'Lịch hẹn', icon: CalendarCheck },
]

export default function DoctorSidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-[#064e3b] text-white md:flex">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
          <MapPin className="h-5 w-5 text-[#064e3b]" fill="currentColor" />
        </div>
        <span className="text-lg font-bold tracking-tight">doctorly</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {menu.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white text-[#064e3b] shadow' : 'text-emerald-100 hover:bg-white/10'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <p className="px-6 py-4 text-[10px] font-semibold tracking-wider text-emerald-300">
        DOCTORLY DOCTOR • VN
      </p>
    </aside>
  )
}