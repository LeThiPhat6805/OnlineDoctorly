import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { MapPin } from 'lucide-react'

interface AuthShellProps {
  title: string
  description: string
  linkTo: string
  linkLabel: string
  children: ReactNode
}

export default function AuthShell({
  title,
  description,
  linkTo,
  linkLabel,
  children,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4 sm:p-6">
      <div className="relative grid w-full max-w-[1100px] overflow-hidden rounded-[2rem] bg-white shadow-xl md:h-[640px] md:grid-cols-2">
        {/* Panel trái */}
        <div className="relative hidden flex-col items-center overflow-hidden bg-[#064e3b] px-10 py-12 text-white md:flex">
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-black/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-6 -left-6 h-16 w-16 rounded-full bg-white" />

          <div className="flex flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white">
              <MapPin className="h-7 w-7 text-[#064e3b]" fill="currentColor" />
            </div>
            <span className="text-xl font-bold tracking-tight">doctorly</span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <h2 className="text-4xl font-extrabold">{title}</h2>
            <p className="mt-4 max-w-[260px] text-sm leading-relaxed text-emerald-200">
              {description}
            </p>
            <Link
              to={linkTo}
              className="mt-8 rounded-full border border-white/70 px-8 py-2 text-xs font-semibold tracking-wider transition hover:bg-white hover:text-[#064e3b]"
            >
              {linkLabel}
            </Link>
          </div>

          <p className="relative z-10 text-[10px] font-semibold tracking-wider text-emerald-300">
            HỆ THỐNG QUẢN TRỊ Y TẾ DOCTORLY • VN
          </p>
        </div>

        {/* Panel phải: nội dung form */}
        <div className="relative flex items-center justify-center overflow-hidden px-6 py-10 sm:px-12">
          <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#1f6b50]" />
          {children}
        </div>
      </div>
    </div>
  )
}