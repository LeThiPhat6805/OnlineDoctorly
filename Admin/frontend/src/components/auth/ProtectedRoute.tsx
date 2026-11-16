import { Navigate, Outlet } from 'react-router'
import { useAuthStore } from '@/stores/authStore'
import type { AuthUser } from '@/stores/authStore'
import { getHomePath } from '@/lib/roles'

interface Props {
  allowedRoles?: AuthUser['role'][]
}

export default function ProtectedRoute({ allowedRoles }: Props) {
  const { token, user } = useAuthStore()

  if (!token || !user) return <Navigate to="/signin" replace />

  // Sai vai trò thì đưa về trang chủ của vai trò đó
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePath(user.role)} replace />
  }
  return <Outlet />
}