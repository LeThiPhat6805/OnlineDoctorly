import AuthShell from '@/components/auth/auth-shell'
import SigninForm from '@/components/auth/signin-form'

export default function SigninPage() {
  return (
    <AuthShell
      title="Chào Mừng Trở Lại!"
      description="Đăng nhập để tiếp tục quản lý lịch khám và dữ liệu phòng khám."
      linkTo="/signup"
      linkLabel="ĐĂNG KÝ"
    >
      <SigninForm />
    </AuthShell>
  )
}