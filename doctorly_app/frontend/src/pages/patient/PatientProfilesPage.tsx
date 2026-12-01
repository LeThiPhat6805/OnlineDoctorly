import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { patientApi, type Profile } from '@/lib/patient-public-api'
import { useAuthStore } from '@/stores/authStore'
import { PatientButton, PatientCard, PatientInput, PatientPageTitle, PatientState, patientControlClassName } from '@/components/patient/patient-ui'

export default function PatientProfilesPage() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Partial<Profile> | null>(null)
  const [personal, setPersonal] = useState({ fullName: useAuthStore.getState().user?.fullName || '', phone: '', gender: '', dateOfBirth: '', address: '', avatarUrl: '' })
  const [savingPersonal, setSavingPersonal] = useState(false)
  const [personalLoading, setPersonalLoading] = useState(true)
  const [personalError, setPersonalError] = useState('')

  const load = () => {
    setLoading(true)
    setError('')
    patientApi.profiles().then(setProfiles).catch((e) => setError(e.response?.data?.message || 'Không thể tải hồ sơ')).finally(() => setLoading(false))
  }
  useEffect(() => {
    load()
    patientApi.me().then((user) => setPersonal({
      fullName: String(user.fullName || ''),
      phone: String(user.phone || ''),
      gender: String(user.gender || ''),
      dateOfBirth: String(user.dateOfBirth || ''),
      address: String(user.address || ''),
      avatarUrl: String(user.avatarUrl || ''),
    })).catch((e) => setPersonalError(e.response?.data?.message || 'Không thể tải thông tin cá nhân')).finally(() => setPersonalLoading(false))
  }, [])

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editing?.fullName || !editing.relationship) return
    try {
      if (editing.id) await patientApi.updateProfile(editing.id, editing)
      else await patientApi.createProfile(editing)
      toast.success('Đã lưu hồ sơ'); setEditing(null); load()
    } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể lưu hồ sơ') }
  }
  const remove = async (p: Profile) => {
    if (!window.confirm(`Xóa hồ sơ ${p.fullName}?`)) return
    try { await patientApi.deleteProfile(p.id); toast.success('Đã xóa hồ sơ'); load() } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể xóa hồ sơ') }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <PatientPageTitle>Hồ sơ người khám</PatientPageTitle>
          <p className="mt-2 text-sm text-[#6B7280]">Quản lý thông tin của bạn và người thân.</p>
        </div>
        <PatientButton type="button" onClick={() => setEditing({ fullName: '', relationship: 'parent', isDefault: false })}>Thêm hồ sơ</PatientButton>
      </div>
      <PatientCard className="p-5 sm:p-6">
        <h2 className="font-bold text-[#1F2937]">Thông tin cá nhân</h2>
        {personalLoading && <p role="status" className="mt-3 text-sm text-[#6B7280]">Đang tải thông tin cá nhân...</p>}
        {personalError && <p role="alert" className="mt-3 text-sm text-red-700">{personalError}</p>}
        <form onSubmit={async (event) => {
          event.preventDefault()
          setSavingPersonal(true)
          try {
            await patientApi.updateUser({
              ...personal,
              ...(personal.gender ? {} : { gender: undefined }),
            })
            toast.success('Đã cập nhật hồ sơ cá nhân')
          } catch (e: unknown) {
            toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể cập nhật')
          } finally {
            setSavingPersonal(false)
          }
        }}>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <PatientInput aria-label="Họ và tên" value={personal.fullName} onChange={(e) => setPersonal({ ...personal, fullName: e.target.value })} placeholder="Họ và tên" />
            <PatientInput aria-label="Số điện thoại" value={personal.phone} onChange={(e) => setPersonal({ ...personal, phone: e.target.value })} placeholder="Số điện thoại" />
            <select aria-label="Giới tính" value={personal.gender} onChange={(e) => setPersonal({ ...personal, gender: e.target.value })} className={patientControlClassName}><option value="">Giới tính</option><option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option></select>
            <PatientInput aria-label="Ngày sinh" type="date" value={personal.dateOfBirth} onChange={(e) => setPersonal({ ...personal, dateOfBirth: e.target.value })} />
            <PatientInput aria-label="Địa chỉ" value={personal.address} onChange={(e) => setPersonal({ ...personal, address: e.target.value })} placeholder="Địa chỉ" className="sm:col-span-2" />
            <PatientInput aria-label="URL ảnh đại diện" value={personal.avatarUrl} onChange={(e) => setPersonal({ ...personal, avatarUrl: e.target.value })} placeholder="URL ảnh đại diện" className="sm:col-span-2" />
          </div>
          <PatientButton type="submit" disabled={savingPersonal} className="mt-4">{savingPersonal ? 'Đang lưu...' : 'Cập nhật cá nhân'}</PatientButton>
        </form>
      </PatientCard>
      {loading && <PatientState kind="loading" title="Đang tải hồ sơ người khám" />}
      {!loading && error && <PatientState kind="error" title="Không thể tải hồ sơ" description={error} />}
      {!loading && !error && !profiles.length && <PatientState kind="empty" title="Chưa có hồ sơ người khám" description="Thêm hồ sơ cho người thân để đặt lịch khám." />}
      {!loading && !error && profiles.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {profiles.map((p) => (
            <PatientCard key={p.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold text-[#1F2937]">{p.fullName}</h2>
                {p.isDefault && <span className="rounded-full bg-[#EAFBF4] px-2.5 py-1 text-xs font-semibold text-[#075744]">Mặc định</span>}
              </div>
              <p className="mt-2 text-sm text-[#4B5563]">{p.relationship} · {p.gender || 'Chưa cập nhật giới tính'} · {p.dateOfBirth || 'Chưa có ngày sinh'}</p>
              <p className="mt-1 text-sm text-[#6B7280]">{p.phone || 'Chưa có số điện thoại'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <PatientButton type="button" tone="secondary" onClick={() => setEditing(p)}>Sửa</PatientButton>
                {p.relationship !== 'self' && <button type="button" onClick={() => remove(p)} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Xóa</button>}
              </div>
            </PatientCard>
          ))}
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4">
          <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title" className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:p-6">
            <h2 id="profile-dialog-title" className="text-lg font-bold text-[#1F2937]">{editing.id ? 'Sửa hồ sơ' : 'Thêm hồ sơ'}</h2>
            <div className="mt-4 space-y-3">
              <PatientInput aria-label="Họ và tên" value={editing.fullName || ''} onChange={(e) => setEditing({ ...editing, fullName: e.target.value })} placeholder="Họ và tên" />
              <select aria-label="Mối quan hệ" value={editing.relationship} onChange={(e) => setEditing({ ...editing, relationship: e.target.value as Profile['relationship'] })} className={patientControlClassName}><option value="parent">Cha/Mẹ</option><option value="child">Con</option><option value="spouse">Vợ/Chồng</option><option value="other">Khác</option></select>
              <select aria-label="Giới tính" value={editing.gender || ''} onChange={(e) => setEditing({ ...editing, gender: e.target.value as Profile['gender'] })} className={patientControlClassName}><option value="">Giới tính</option><option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option></select>
              <PatientInput aria-label="Ngày sinh" type="date" value={editing.dateOfBirth || ''} onChange={(e) => setEditing({ ...editing, dateOfBirth: e.target.value })} />
              <PatientInput aria-label="Số điện thoại" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="Số điện thoại" />
              <label className="flex items-center gap-2 text-sm text-[#4B5563]"><input type="checkbox" checked={!!editing.isDefault} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} />Đặt làm mặc định</label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <PatientButton type="button" tone="secondary" onClick={() => setEditing(null)}>Hủy</PatientButton>
              <PatientButton type="submit">Lưu</PatientButton>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
