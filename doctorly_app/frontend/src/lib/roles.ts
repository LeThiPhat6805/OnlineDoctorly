import type { AuthUser } from '@/stores/authStore'

// Trang chủ của từng vai trò
export const getHomePath = (role: AuthUser['role']) =>
  role === 'admin' ? '/dashboard' : role === 'doctor' ? '/doctor' : '/patient'