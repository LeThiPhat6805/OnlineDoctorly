import { NavLink } from 'react-router'
import {
  LayoutDashboard,
  Stethoscope,
  Users,
  CalendarCheck,
  CalendarClock,
  MapPin,
  UserRound,
  Star,
  X,
} from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'

const menu = [
  { to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/specialties', label: 'Chuyên khoa', icon: Stethoscope },
  { to: '/doctors', label: 'Bác sĩ', icon: UserRound },
  { to: '/shifts', label: 'Duyệt lịch làm việc', icon: CalendarClock },
  { to: '/patients', label: 'Bệnh nhân', icon: Users },
  { to: '/appointments', label: 'Lịch hẹn', icon: CalendarCheck },
  { to: '/reviews', label: 'Đánh giá', icon: Star },
]

interface AdminSidebarProps {
  mobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
}

function AdminBrand() {
  return (
    <div className="flex items-center gap-3 px-6 py-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
        <MapPin className="h-5 w-5 text-[#064e3b]" fill="currentColor" />
      </div>
      <span className="text-lg font-bold tracking-tight">doctorly</span>
    </div>
  )
}

function AdminNavigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Điều hướng quản trị" className="flex-1 space-y-1 overflow-y-auto px-3">
      {menu.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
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
  )
}

export default function AdminSidebar({ mobileOpen, onMobileOpenChange }: AdminSidebarProps) {
  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col bg-[#064e3b] text-white md:flex">
        <AdminBrand />
        <AdminNavigation />
        <p className="px-6 py-4 text-[10px] font-semibold tracking-wider text-emerald-300">
          DOCTORLY ADMIN • VN
        </p>
      </aside>

      <Dialog open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="fixed left-0 top-0 flex h-dvh w-72 max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-[#064e3b] p-0 text-white shadow-xl sm:max-w-none"
        >
          <DialogTitle className="sr-only">Menu quản trị</DialogTitle>
          <div className="flex items-center justify-between">
            <AdminBrand />
            <DialogClose asChild>
              <button
                type="button"
                aria-label="Đóng menu quản trị"
                className="mr-4 flex h-10 w-10 items-center justify-center rounded-xl text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <X className="h-5 w-5" />
              </button>
            </DialogClose>
          </div>
          <AdminNavigation onNavigate={() => onMobileOpenChange(false)} />
          <p className="px-6 py-4 text-[10px] font-semibold tracking-wider text-emerald-300">
            DOCTORLY ADMIN • VN
          </p>
        </DialogContent>
      </Dialog>
    </>
  )
}