import { useEffect, useState } from 'react'
import { Search, Stethoscope, CalendarDays, Star, ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { patientApi, type Specialty, type Doctor } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientPageTitle, PatientState } from '@/components/patient/patient-ui'

export default function PatientHomePage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [specialties, setSpecialties] = useState<Specialty[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([patientApi.specialties(), patientApi.doctors({ limit: 6, sort: 'rating' })])
      .then(([specialtyItems, doctorResult]) => { setSpecialties(specialtyItems); setDoctors(doctorResult.items) })
      .catch((e) => setError(e.response?.data?.message || 'Không thể tải dữ liệu'))
      .finally(() => setLoading(false))
  }, [])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    navigate(`/patient/search?q=${encodeURIComponent(search.trim())}`)
  }

  if (loading) return <PatientState kind="loading" title="Đang tải trang chủ" description="Vui lòng đợi trong giây lát." headingLevel="h1" />
  if (error) return <PatientState kind="error" title="Không thể tải trang chủ" description={error} headingLevel="h1" />

  return (
    <div className="space-y-7 sm:space-y-9">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#075744] to-[#0D8F68] p-6 text-white shadow-sm sm:p-10">
        <p className="mb-3 text-sm font-semibold text-emerald-100">Chăm sóc sức khỏe, bắt đầu từ đây</p>
        <PatientPageTitle className="max-w-2xl text-white">Tìm bác sĩ phù hợp, đặt lịch khám dễ dàng</PatientPageTitle>
        <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50 sm:text-base">Tìm kiếm theo tên bác sĩ hoặc chuyên khoa và chọn lịch khám phù hợp với bạn.</p>
        <form onSubmit={submit} className="mt-6 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-lg sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center gap-2 px-2 text-[#6B7280]">
            <Search className="h-5 w-5 shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-11 w-full min-w-0 bg-transparent text-sm text-[#1F2937] outline-none placeholder:text-[#9CA3AF]"
              placeholder="Tên bác sĩ, chuyên khoa..."
              aria-label="Tên bác sĩ hoặc chuyên khoa"
            />
          </div>
          <PatientButton type="submit" className="sm:px-6">Tìm kiếm</PatientButton>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1F2937]">Chuyên khoa</h2>
          <Link to="/patient/search" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D8F68] hover:text-[#075744]">Xem tất cả <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {specialties.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {specialties.map((s) => (
              <Link key={s.id} to={`/patient/search?specialtyId=${s.id}`} className="group rounded-2xl border border-[#E5E7EB] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#0D8F68]/40 hover:shadow-md sm:p-5">
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAFBF4] text-[#0D8F68]"><Stethoscope className="h-5 w-5" /></span>
                <b className="text-sm text-[#1F2937] group-hover:text-[#075744]">{s.name}</b>
              </Link>
            ))}
          </div>
        ) : <PatientState kind="empty" title="Chưa có chuyên khoa" description="Các chuyên khoa sẽ hiển thị tại đây khi có dữ liệu." />}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-[#1F2937]">Bác sĩ nổi bật</h2>
        {doctors.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {doctors.map((d) => (
              <PatientCard key={d.id} className="p-5">
                <h3 className="font-bold text-[#1F2937]">{d.fullName || d.user?.fullName || 'Bác sĩ'}</h3>
                <p className="mt-1 text-sm text-[#0D8F68]">{d.specialty?.name || d.degree || 'Bác sĩ'}</p>
                <p className="mt-3 flex items-center gap-1 text-sm text-[#4B5563]"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{d.ratingAvg} ({d.ratingCount})</p>
                <p className="mt-2 text-sm text-[#6B7280]">{Number(d.consultationFee).toLocaleString('vi-VN')}đ / lượt khám</p>
                <Link to={`/patient/doctors/${d.id}`} className="mt-4 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#EAFBF4] px-3 py-2 text-sm font-semibold text-[#075744] transition hover:bg-[#D5F5E7]">
                  <CalendarDays className="h-4 w-4" />Xem lịch khám
                </Link>
              </PatientCard>
            ))}
          </div>
        ) : <PatientState kind="empty" title="Chưa có bác sĩ nổi bật" description="Hiện chưa có bác sĩ đang hoạt động để hiển thị." />}
      </section>
    </div>
  )
}
