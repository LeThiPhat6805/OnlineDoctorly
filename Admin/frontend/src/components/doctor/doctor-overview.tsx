import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { doctorSelfApi } from '@/lib/doctor-self-api'
import type { MyProfile } from '@/lib/doctor-self-api'
import ApprovalBanner from '@/components/doctor-area/approval-banner'

export default function DoctorOverview() {
  const [profile, setProfile] = useState<MyProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [resubmitting, setResubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      setProfile(await doctorSelfApi.getProfile())
    } catch {
      toast.error('Không tải được hồ sơ')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleResubmit = async () => {
    setResubmitting(true)
    try {
      setProfile(await doctorSelfApi.resubmit())
      toast.success('Đã gửi lại hồ sơ')
    } catch (err) {
      toast.error(axios.isAxiosError(err) ? err.response?.data?.message ?? 'Lỗi' : 'Lỗi')
    } finally {
      setResubmitting(false)
    }
  }

  if (loading) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-gray-400" />
  if (!profile) return null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#064e3b]">Xin chào, {profile.user.fullName}</h1>
        <p className="text-sm text-gray-500">Tổng quan tài khoản bác sĩ</p>
      </div>

      <ApprovalBanner profile={profile} onResubmit={handleResubmit} resubmitting={resubmitting} />

      <div className="grid gap-4 sm:grid-cols-3">
        <InfoCard label="Chuyên khoa" value={profile.specialty?.name ?? 'Chưa được gán'} />
        <InfoCard label="Phí khám" value={`${Number(profile.consultationFee).toLocaleString('vi-VN')}đ`} />
        <InfoCard label="Kinh nghiệm" value={`${profile.experienceYears} năm`} />
      </div>
    </div>
  )
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-2 text-lg font-bold text-[#064e3b]">{value}</p>
    </div>
  )
}