import { NavLink } from 'react-router'
import {
  LayoutDashboard,
  Stethoscope,
  Users,
  CalendarCheck,
  CalendarClock,
  MapPin,
  UserRound,
} from 'lucide-react'

const menu = [
  { to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/specialties', label: 'Chuyên khoa', icon: Stethoscope },
  { to: '/doctors', label: 'Bác sĩ', icon: UserRound },
  { to: '/shifts', label: 'Duyệt lịch làm việc', icon: CalendarClock },
  { to: '/patients', label: 'Bệnh nhân', icon: Users },
  { to: '/appointments', label: 'Lịch hẹn', icon: CalendarCheck },
]

export default function AdminSidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-[#064e3b] text-white md:flex">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
          <MapPin className="h-5 w-5 text-[#064e3b]" fill="currentColor" />
        </div>
        <span className="text-lg font-bold tracking-tight">doctorly</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {menu.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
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
        DOCTORLY ADMIN • VN
      </p>
    </aside>
  )
}