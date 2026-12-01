import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../providers/auth_provider.dart';
import '../screens/auth/splash_screen.dart';
import '../screens/auth/login_screen.dart';
import '../screens/auth/register_screen.dart';
import '../screens/auth/forgot_password_screen.dart';
import '../screens/home/home_screen.dart';
import '../screens/doctor/doctor_list_screen.dart';
import '../screens/doctor/doctor_detail_screen.dart';
import '../screens/doctor/doctor_compare_screen.dart';
import '../screens/booking/booking_screen.dart';
import '../screens/appointments/appointments_screen.dart';
import '../screens/profile/profiles_screen.dart';
import '../screens/notifications/notifications_screen.dart';
import '../screens/profile/profile_screen.dart';

// Router toàn ứng dụng — dùng GoRouter
final routerProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final loggedIn = ref.read(authProvider).isAuthenticated;
      final onAuth =
          state.matchedLocation == '/login' ||
          state.matchedLocation == '/register' ||
          state.matchedLocation == '/forgot-password' ||
          state.matchedLocation == '/splash';

      // Đang ở splash: không redirect
      if (state.matchedLocation == '/splash') return null;

      // Chưa đăng nhập mà vào màn cần auth
      if (!loggedIn && !onAuth) return '/login';

      // Đã đăng nhập mà vào màn auth
      if (loggedIn && onAuth) return '/home';

      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
      GoRoute(
        path: '/forgot-password',
        builder: (_, __) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: '/home',
        builder: (_, state) => HomeScreen(
          initialTab: state.uri.queryParameters['tab'] == 'appointments'
              ? 1
              : 0,
        ),
      ),

      // ─ Bác sĩ ─────────────────────────────
      // /doctors/compare PHẢI đứng TRƯỚC /doctors/:id để tránh conflict
      GoRoute(
        path: '/doctors/compare',
        builder: (_, __) => const DoctorCompareScreen(),
      ),
      GoRoute(
        path: '/doctors',
        builder: (_, state) {
          // Nhận specialtyId từ extra khi tap chuyên khoa trên HomeScreen
          final extra = state.extra as Map<String, dynamic>?;
          final specialtyId = extra?['specialtyId'] as int?;
          return DoctorListScreen(initialSpecialtyId: specialtyId);
        },
      ),
      GoRoute(
        path: '/doctors/:id',
        builder: (_, state) {
          final doctorId = int.parse(state.pathParameters['id']!);
          return DoctorDetailScreen(doctorId: doctorId);
        },
      ),

      // ─ Đặt lịch ───────────────────────────
      GoRoute(
        path: '/booking/:doctorId',
        builder: (_, state) {
          final doctorId = int.parse(state.pathParameters['doctorId']!);
          // Đổi lịch: query param reschedule=<appointmentId>
          final rescheduleId = state.uri.queryParameters['reschedule'];
          return BookingScreen(
            doctorId: doctorId,
            rescheduleAppointmentId: rescheduleId != null
                ? int.tryParse(rescheduleId)
                : null,
          );
        },
      ),

      // ─ Lịch hẹn ───────────────────────────
      GoRoute(
        path: '/appointments/:id',
        builder: (_, state) {
          final appointmentId = int.parse(state.pathParameters['id']!);
          return AppointmentDetailScreen(appointmentId: appointmentId);
        },
      ),

      // ─ Hồ sơ người thân ───────────────────
      GoRoute(path: '/profiles', builder: (_, __) => const ProfilesScreen()),

      // ─ Thông báo ──────────────────────────
      GoRoute(
        path: '/notifications',
        builder: (_, __) => const NotificationsScreen(),
      ),

      // ─ Hồ sơ cá nhân ──────────────────────
      GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
    ],
  );
});
