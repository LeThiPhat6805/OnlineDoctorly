import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { patientApi, type Doctor, type Specialty } from '@/lib/patient-public-api'
import { PatientButton, PatientCard, PatientInput, PatientPageTitle, PatientState, patientControlClassName } from '@/components/patient/patient-ui'

export default function PatientSearchPage() {
  const [params, setParams] = useSearchParams()
  const [specialties, setSpecialties] = useState<Specialty[]>([])
  const [specialtyError, setSpecialtyError] = useState('')
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState(params.get('q') || '')
  const [district, setDistrict] = useState(params.get('district') || '')
  const [specialtyId, setSpecialtyId] = useState(params.get('specialtyId') || '')
  const [sort, setSort] = useState(params.get('sort') || 'rating')
  const [selected, setSelected] = useState<number[]>([])
  const [compared, setCompared] = useState<Doctor[]>([])
  const [compareOpen, setCompareOpen] = useState(false)

  useEffect(() => {
    patientApi.specialties()
      .then(setSpecialties)
      .catch((e) => setSpecialtyError(e.response?.data?.message || 'Không thể tải danh sách chuyên khoa'))
  }, [])
  useEffect(() => {
    setLoading(true); setError('')
    patientApi.doctors({ search: params.get('q') || undefined, district: district || undefined, specialtyId: specialtyId || undefined, sort, limit: 30 })
      .then((r) => setDoctors(r.items)).catch((e) => setError(e.response?.data?.message || 'Không thể tìm kiếm')).finally(() => setLoading(false))
  }, [params, district, specialtyId, sort])

  const apply = () => setParams({ ...(searchText.trim() ? { q: searchText.trim() } : {}), district, specialtyId, sort })

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <PatientPageTitle>Tìm và so sánh bác sĩ</PatientPageTitle>
        <p className="mt-2 text-sm text-[#6B7280]">Lọc theo chuyên khoa, khu vực hoặc tiêu chí phù hợp.</p>
      </div>
      <PatientCard className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium text-[#4B5563]">
            Tên bác sĩ
            <PatientInput value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Nhập tên bác sĩ" className="mt-1.5" />
          </label>
          <label className="text-sm font-medium text-[#4B5563]">
            Chuyên khoa
            <select value={specialtyId} onChange={(e) => setSpecialtyId(e.target.value)} className={`${patientControlClassName} mt-1.5`}>
              <option value="">Tất cả chuyên khoa</option>{specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-[#4B5563]">
            Quận/Huyện
            <PatientInput value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Nhập quận/huyện" className="mt-1.5" />
          </label>
          <label className="text-sm font-medium text-[#4B5563]">
            Sắp xếp theo
            <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${patientControlClassName} mt-1.5`}>
              <option value="rating">Đánh giá cao nhất</option><option value="fee">Phí thấp nhất</option><option value="experience">Kinh nghiệm</option>
            </select>
          </label>
        </div>
        {specialtyError && <p role="alert" className="mt-3 text-sm text-red-700">{specialtyError}</p>}
        <div className="mt-4 flex justify-end">
          <PatientButton type="button" onClick={apply}>Áp dụng bộ lọc</PatientButton>
        </div>
      </PatientCard>

      {loading && <PatientState kind="loading" title="Đang tìm kiếm bác sĩ" />}
      {!loading && error && <PatientState kind="error" title="Không thể tìm kiếm bác sĩ" description={error} />}
      {!loading && !error && !doctors.length && <PatientState kind="empty" title="Không tìm thấy bác sĩ phù hợp" description="Thử điều chỉnh từ khóa hoặc bộ lọc tìm kiếm." />}
      {!loading && !error && doctors.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {doctors.map((d) => (
            <PatientCard key={d.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-[#1F2937]">{d.fullName || d.user?.fullName || 'Bác sĩ'}</h2>
                  <p className="mt-1 text-sm text-[#0D8F68]">{d.specialty?.name || 'Chưa cập nhật chuyên khoa'}</p>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-[#4B5563]">
                  <input type="checkbox" checked={selected.includes(d.id)} disabled={selected.length >= 3 && !selected.includes(d.id)} onChange={(e) => setSelected((v) => e.target.checked ? [...v, d.id] : v.filter((id) => id !== d.id))} />
                  So sánh
                </label>
              </div>
              <p className="mt-4 text-sm text-[#4B5563]">{d.ratingAvg}★ · {d.experienceYears} năm kinh nghiệm</p>
              <p className="mt-1 text-sm text-[#6B7280]">{d.clinicAddress || 'Chưa có địa chỉ'}</p>
              <p className="mt-3 font-semibold text-[#1F2937]">{Number(d.consultationFee).toLocaleString('vi-VN')}đ</p>
              <PatientButton asChild tone="secondary" className="mt-4 w-full">
                <Link to={`/patient/doctors/${d.id}`}>Xem chi tiết</Link>
              </PatientButton>
            </PatientCard>
          ))}
        </div>
      )}
      {selected.length >= 2 && (
        <PatientButton
          type="button"
          onClick={async () => {
            try { setCompared(await patientApi.compareDoctors(selected)); setCompareOpen(true) }
            catch (e: unknown) { setError((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể so sánh') }
          }}
          className="fixed bottom-5 right-5 z-10 rounded-full px-5 py-3 shadow-lg"
        >
          So sánh {selected.length} bác sĩ
        </PatientButton>
      )}
      {compareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-[#1F2937]/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="compare-title" className="w-full max-w-5xl rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="compare-title" className="text-lg font-bold text-[#1F2937]">So sánh bác sĩ</h2>
              <PatientButton type="button" tone="secondary" onClick={() => setCompareOpen(false)}>Đóng</PatientButton>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {compared.map((d) => (
                <PatientCard key={d.id} className="p-4">
                  <h3 className="font-bold text-[#1F2937]">{d.fullName || d.user?.fullName || 'Bác sĩ'}</h3>
                  <p className="mt-2 text-sm text-[#4B5563]">Chuyên khoa: {d.specialty?.name || '-'}</p>
                  <p className="text-sm text-[#4B5563]">Kinh nghiệm: {d.experienceYears} năm</p>
                  <p className="text-sm text-[#4B5563]">Giá: {Number(d.consultationFee).toLocaleString('vi-VN')}đ</p>
                  <p className="text-sm text-[#4B5563]">Đánh giá: {d.ratingAvg}★ ({d.ratingCount})</p>
                  <p className="text-sm text-[#4B5563]">Địa chỉ: {d.clinicAddress || '-'}</p>
                </PatientCard>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
