import { Clock, XCircle, CheckCircle2, Loader2 } from 'lucide-react'
import type { MyProfile } from '@/lib/doctor-self-api'

interface Props {
  profile: MyProfile
  onResubmit?: () => void
  resubmitting?: boolean
}

export default function ApprovalBanner({ profile, onResubmit, resubmitting }: Props) {
  if (profile.approvalStatus === 'approved') {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        Hồ sơ đã được duyệt. Bạn có thể đăng ký lịch làm việc.
      </div>
    )
  }

  if (profile.approvalStatus === 'pending') {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        <Clock className="h-5 w-5 shrink-0" />
        Hồ sơ đang chờ quản trị viên duyệt. Bạn chưa thể đăng ký lịch làm việc.
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <div className="flex items-center gap-3">
        <XCircle className="h-5 w-5 shrink-0" />
        <span>
          Hồ sơ bị từ chối{profile.rejectReason ? `: ${profile.rejectReason}` : ''}. Hãy cập nhật hồ sơ rồi gửi lại.
        </span>
      </div>
      {onResubmit && (
        <button
          onClick={onResubmit}
          disabled={resubmitting}
          className="flex items-center gap-2 rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {resubmitting && <Loader2 className="h-3 w-3 animate-spin" />}
          Gửi lại hồ sơ
        </button>
      )}
    </div>
  )
}