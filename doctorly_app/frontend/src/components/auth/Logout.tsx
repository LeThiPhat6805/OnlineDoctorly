import { useNavigate } from 'react-router'
import { useAuthStore } from '@/stores/authStore'
import { cn } from 'cn'

interface Props {
  className?: string
}

export default function Logout({ className }: Props) {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)

  return (
    <button
      onClick={() => {
        logout()
        navigate('/signin', { replace: true })
      }}
      className={cn(
        'rounded-full bg-[#0e8a5f] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0b7550]',
        className
      )}
    >
      Đăng xuất
    </button>
  )
}