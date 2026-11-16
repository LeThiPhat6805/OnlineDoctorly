import { Loader2 } from 'lucide-react'
import { apptStatusLabel } from '@/lib/appointment-api'
import type { Appointment } from '@/lib/appointment-api'

interface Props {
  items: Appointment[]
  loading: boolean
  showDoctor?: boolean
  actions: (a: Appointment) => React.ReactNode
}

export default function AppointmentTable({ items, loading, showDoctor, actions }: Props) {
  const cols = showDoctor ? 7 : 6
  return (
    <div className="overflow-x-auto rounded-2xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
          <tr>
            <th className="px-4 py-3">Mã</th>
            <th className="px-4 py-3">Thời gian</th>
            <th className="px-4 py-3">Bệnh nhân</th>
            {showDoctor && <th className="px-4 py-3">Bác sĩ</th>}
            <th className="px-4 py-3">Lý do khám</th>
            <th className="px-4 py-3 text-center">Trạng thái</th>
            <th className="px-4 py-3 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={cols} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" /></td></tr>
          ) : items.length === 0 ? (
            <tr><td colSpan={cols} className="py-10 text-center text-gray-400">Chưa có lịch hẹn nào</td></tr>
          ) : (
            items.map((a) => (
              <tr key={a.id} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{a.code}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold">{new Date(a.appointmentDate).toLocaleDateString('vi-VN')}</p>
                  <p className="text-xs text-gray-500">{a.startTime.slice(0, 5)} - {a.endTime.slice(0, 5)}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-gray-800">{a.patient.fullName}</p>
                  <p className="text-xs text-gray-500">{a.patient.phone ?? a.patient.email}</p>
                </td>
                {showDoctor && (
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">{a.doctor.user.fullName}</p>
                    <p className="text-xs text-gray-500">{a.doctor.specialty?.name ?? ''}</p>
                  </td>
                )}
                <td className="max-w-[200px] truncate px-4 py-3 text-gray-600">{a.reason || '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${apptStatusLabel[a.status].cls}`}>
                    {apptStatusLabel[a.status].text}
                  </span>
                  {a.status === 'cancelled' && a.cancelReason && (
                    <p className="mt-1 text-[11px] text-gray-400">{a.cancelReason}</p>
                  )}
                </td>
                <td className="px-4 py-3">{actions(a)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}