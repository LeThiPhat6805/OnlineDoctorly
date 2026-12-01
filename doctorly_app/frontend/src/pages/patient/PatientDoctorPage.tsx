import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CalendarDays, MapPin, Star } from 'lucide-react'
import { patientApi, type Doctor } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientPageTitle, PatientState } from '@/components/patient/patient-ui'

export default function PatientDoctorPage() {
  const { id } = useParams()
  const [doctor, setDoctor] = useState<Doctor>()
  const [dates, setDates] = useState<string[]>([])
  const [reviews, setReviews] = useState<unknown[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) {
      setError('Đường dẫn bác sĩ không hợp lệ')
      setLoading(false)
      return
    }
    Promise.all([patientApi.doctor(Number(id)), patientApi.workDates(Number(id)), patientApi.doctorReviews(Number(id))])
      .then(([d, ds, rs]) => { setDoctor(d); setDates(ds); setReviews(rs) })
      .catch((e) => setError(e.response?.data?.message || 'Không thể tải thông tin bác sĩ'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <PatientState kind="loading" title="Đang tải hồ sơ bác sĩ" headingLevel="h1" />
  if (error) return <PatientState kind="error" title="Không thể tải hồ sơ bác sĩ" description={error} headingLevel="h1" />
  if (!doctor) return <PatientState kind="empty" title="Không tìm thấy hồ sơ bác sĩ" description="Bác sĩ có thể không còn hoạt động hoặc đường dẫn không hợp lệ." headingLevel="h1" />

  return (
    <div className="space-y-5 sm:space-y-6">
      <PatientCard className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#0D8F68]">{doctor.specialty?.name || 'Chưa cập nhật chuyên khoa'}</p>
            <PatientPageTitle className="mt-1">{doctor.fullName || doctor.user?.fullName || 'Bác sĩ'}</PatientPageTitle>
            <p className="mt-2 text-[#4B5563]">{doctor.degree || 'Bác sĩ'} · {doctor.experienceYears} năm kinh nghiệm</p>
          </div>
          <PatientButton asChild className="w-full sm:w-auto">
            <Link to={`/patient/booking/${doctor.id}`}><CalendarDays className="h-4 w-4" />Đặt lịch khám</Link>
          </PatientButton>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#EAFBF4] p-4">
            <b className="flex items-center gap-1 text-[#1F2937]"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{doctor.ratingAvg}</b>
            <p className="mt-1 text-sm text-[#6B7280]">{doctor.ratingCount} đánh giá</p>
          </div>
          <div className="rounded-xl bg-[#F7F9FA] p-4">
            <b className="text-[#1F2937]">{Number(doctor.consultationFee).toLocaleString('vi-VN')}đ</b>
            <p className="mt-1 text-sm text-[#6B7280]">Phí khám</p>
          </div>
          <div className="rounded-xl bg-[#F7F9FA] p-4">
            <b className="text-[#1F2937]">{dates.length} ngày</b>
            <p className="mt-1 text-sm text-[#6B7280]">Có lịch trống</p>
          </div>
        </div>
        {doctor.bio && <div className="mt-6"><h2 className="font-bold text-[#1F2937]">Giới thiệu</h2><p className="mt-2 whitespace-pre-line leading-6 text-[#4B5563]">{doctor.bio}</p></div>}
        {doctor.clinicAddress && <div className="mt-5"><h2 className="font-bold text-[#1F2937]">Địa chỉ phòng khám</h2><p className="mt-2 flex items-start gap-2 text-[#4B5563]"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0D8F68]" />{doctor.clinicAddress}</p></div>}
      </PatientCard>
      <PatientCard className="p-5 sm:p-6">
        <h2 className="font-bold text-[#1F2937]">Ngày có lịch trống</h2>
        {dates.length
          ? <div className="mt-3 flex flex-wrap gap-2">{dates.map((d) => <span key={d} className="rounded-full bg-[#EAFBF4] px-3 py-1.5 text-sm font-medium text-[#075744]">{d}</span>)}</div>
          : <p className="mt-3 text-sm text-[#6B7280]">Chưa có lịch trống.</p>}
      </PatientCard>
      <PatientCard className="p-5 sm:p-6">
        <h2 className="font-bold text-[#1F2937]">Đánh giá</h2>
        {reviews.length
          ? <p className="mt-3 text-sm text-[#4B5563]">{reviews.length} nhận xét gần đây.</p>
          : <p className="mt-3 text-sm text-[#6B7280]">Chưa có đánh giá.</p>}
      </PatientCard>
    </div>
  )
}
