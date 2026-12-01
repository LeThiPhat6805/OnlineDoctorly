import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/theme.dart';
import 'core/router.dart';
import 'core/dio_client.dart';
import 'providers/auth_provider.dart';

void main() {
  runApp(
    // ProviderScope bao toàn bộ app để Riverpod hoạt động
    const ProviderScope(child: DoctorlyApp()),
  );
}

class DoctorlyApp extends ConsumerWidget {
  const DoctorlyApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    // Gắn callback xử lý 401 → về màn đăng nhập
    dioClient.onUnauthorized = () {
      // Xóa auth state
      ref.read(authProvider.notifier).logout();
      router.go('/login');
    };

    return MaterialApp.router(
      title: 'Doctorly',
      theme: AppTheme.light,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      locale: const Locale('vi', 'VN'),
      supportedLocales: const [Locale('vi', 'VN')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
    );
  }
}
