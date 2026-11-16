import type { ReactNode } from 'react'

export const inputClass =
  'h-9 w-full rounded-full border border-emerald-200 bg-white px-4 text-xs text-gray-700 ' +
  'placeholder:text-gray-400 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'

interface AuthFieldProps {
  label: string
  error?: string
  children: ReactNode
}

export default function AuthField({ label, error, children }: AuthFieldProps) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 pl-3 text-[11px] text-red-500">{error}</p>}
    </div>
  )
}