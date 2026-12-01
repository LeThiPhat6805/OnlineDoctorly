import AuthShell from '@/components/auth/auth-shell'
import SignupForm from '@/components/auth/signup-form'

export default function SignupPage() {
  return (
    <AuthShell
      title="Chào Mừng!"
      description="Khởi tạo tài khoản quản trị để kết nối & điều hành dữ liệu y khoa phòng khám trong hệ thống."
      linkTo="/signin"
      linkLabel="ĐĂNG NHẬP"
    >
      <SignupForm />
    </AuthShell>
  )
}