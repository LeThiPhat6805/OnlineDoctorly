import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { CalendarCheck, CalendarClock, RefreshCw, Stethoscope, Users } from 'lucide-react'
import { toast } from 'sonner'
import { dashboardApi } from '@/lib/dashboard-api'
import type { AdminDashboardData } from '@/lib/dashboard-api'
import { apptStatusLabel } from '@/lib/appointment-api'
import { useAuthStore } from '@/stores/authStore'

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? error.response?.data?.message ?? 'Không kết nối được server'
    : 'Không tải được dữ liệu tổng quan'

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN')

export default function DashboardOverview() {
  const user = useAuthStore((s) => s.user)
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await dashboardApi.get())
    } catch (error) {
      setData(null)
      toast.error(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const stats = data?.stats
  const cards = [
    { label: 'Bác sĩ', value: stats?.doctorCount, note: `${stats?.pendingDoctorCount ?? 0} chờ duyệt`, icon: Stethoscope },
    { label: 'Bệnh nhân', value: stats?.patientCount, note: 'Tài khoản đăng ký', icon: Users },
    { label: 'Chuyên khoa', value: stats?.specialtyCount, note: 'Tổng số chuyên khoa', icon: Stethoscope },
    { label: 'Ca chờ duyệt', value: stats?.pendingShiftCount, note: 'Bác sĩ đã đăng ký', icon: CalendarClock },
    { label: 'Lịch hẹn', value: stats?.appointmentCount, note: `${stats?.pendingAppointmentCount ?? 0} chờ xác nhận`, icon: CalendarCheck },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064e3b]">Tổng quan</h1>
          <p className="mt-1 text-sm text-gray-500">
            Xin chào, <b>{user?.fullName}</b>. Số liệu được tải trực tiếp từ MySQL.
          </p>
        </div>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Thống kê">
        {cards.map(({ label, value, note, icon: Icon }) => (
          <article key={label} className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">{label}</p>
              <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#064e3b]">
              {loading || !data ? '—' : (value ?? 0).toLocaleString('vi-VN')}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {loading ? 'Đang tải...' : data ? note : 'Không có dữ liệu'}
            </p>
          </article>
        ))}
      </section>

      {!loading && !data && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Không tải được thống kê. Hãy thử làm mới hoặc kiểm tra kết nối Backend.
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-bold text-gray-800">Lịch hẹn mới nhất</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-emerald-50 text-left text-xs uppercase tracking-wide text-emerald-900">
              <tr>
                <th className="px-5 py-3">Mã lịch</th>
                <th className="px-5 py-3">Bệnh nhân</th>
                <th className="px-5 py-3">Bác sĩ</th>
                <th className="px-5 py-3">Ngày, giờ</th>
                <th className="px-5 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="py-9 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
              ) : !data ? (
                <tr><td colSpan={5} className="py-9 text-center text-red-500">Không tải được dữ liệu lịch hẹn</td></tr>
              ) : !data.recentAppointments.length ? (
                <tr><td colSpan={5} className="py-9 text-center text-gray-400">Chưa có lịch hẹn</td></tr>
              ) : data.recentAppointments.map((appointment) => {
                const status = apptStatusLabel[appointment.status]
                return (
                  <tr key={appointment.id} className="border-t">
                    <td className="px-5 py-3 font-semibold">{appointment.code}</td>
                    <td className="px-5 py-3">{appointment.patient.fullName}</td>
                    <td className="px-5 py-3">{appointment.doctor.user.fullName}</td>
                    <td className="px-5 py-3">
                      {formatDate(appointment.appointmentDate)} · {appointment.startTime.slice(0, 5)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.cls}`}>
                        {status.text}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}