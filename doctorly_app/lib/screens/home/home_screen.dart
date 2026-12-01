import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shimmer/shimmer.dart';
import '../../providers/auth_provider.dart';
import '../../providers/doctor_provider.dart';
import '../../providers/appointment_provider.dart';
import '../../providers/notification_provider.dart';
import '../../screens/appointments/appointments_screen.dart';
import '../../screens/notifications/notifications_screen.dart';
import '../../screens/profile/profile_screen.dart';
import '../../widgets/doctor_card.dart';
import '../../widgets/states.dart';
import '../../core/theme.dart';

class HomeScreen extends ConsumerStatefulWidget {
  final int initialTab;

  const HomeScreen({super.key, this.initialTab = 0});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  int _navIndex = 0;

  @override
  void initState() {
    super.initState();
    _navIndex = widget.initialTab;
    // Tải dữ liệu ban đầu
    Future.microtask(() {
      ref.read(doctorListProvider.notifier).load(reset: true);
    });
  }

  @override
  void didUpdateWidget(covariant HomeScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTab != widget.initialTab) {
      setState(() => _navIndex = widget.initialTab);
      if (_navIndex == 1) {
        ref.read(appointmentListProvider.notifier).load();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Lấy số thông báo chưa đọc cho badge
    final unreadAsync = ref.watch(unreadCountProvider);
    final unread = unreadAsync.valueOrNull ?? 0;

    // Danh sách trang — tạo inline để tránh lỗi const với màn hình có state
    final pages = [
      const _HomeTab(),
      const AppointmentsScreen(),
      const NotificationsScreen(),
      const ProfileScreen(),
    ];

    return Scaffold(
      body: IndexedStack(index: _navIndex, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _navIndex,
        onDestinationSelected: (i) {
          setState(() => _navIndex = i);
          // Khi chuyển sang tab Lịch hẹn → tải lại
          if (i == 1) {
            ref.read(appointmentListProvider.notifier).load();
          }
          // Khi chuyển sang tab Thông báo → refresh badge
          if (i == 2) {
            ref.invalidate(unreadCountProvider);
          }
        },
        destinations: [
          const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Trang chủ'),
          const NavigationDestination(icon: Icon(Icons.calendar_month_outlined), selectedIcon: Icon(Icons.calendar_month), label: 'Lịch hẹn'),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: const Icon(Icons.notifications),
            ),
            label: 'Thông báo',
          ),
          const NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Hồ sơ'),
        ],
      ),
    );
  }
}

// ─── Tab Trang chủ ────────────────────────────
class _HomeTab extends ConsumerWidget {
  const _HomeTab();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    final specialtiesAsync = ref.watch(specialtiesProvider);
    final doctorState = ref.watch(doctorListProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Doctorly'),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            onPressed: () => context.push('/doctors'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(specialtiesProvider);
          await ref.read(doctorListProvider.notifier).refresh();
        },
        child: ListView(
          padding: const EdgeInsets.all(0),
          children: [
            // ─ Header chào ─
            Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [AppTheme.primary, AppTheme.primaryLight],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Xin chào, ${user?.fullName.split(' ').last ?? ''}! 👋',
                      style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 4),
                  const Text('Bạn cần khám hôm nay?',
                      style: TextStyle(color: Colors.white70, fontSize: 14)),
                  const SizedBox(height: 16),
                  // Ô tìm kiếm
                  GestureDetector(
                    onTap: () => context.push('/doctors'),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        boxShadow: [BoxShadow(color: Colors.black12, blurRadius: 4)],
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.search, color: Colors.grey.shade500),
                          const SizedBox(width: 8),
                          Text('Tìm bác sĩ, chuyên khoa...', style: TextStyle(color: Colors.grey.shade500)),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // ─ Chuyên khoa ─
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Chuyên khoa', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                  TextButton(
                    onPressed: () => context.push('/doctors'),
                    child: const Text('Xem tất cả'),
                  ),
                ],
              ),
            ),

            SizedBox(
              height: 100,
              child: specialtiesAsync.when(
                loading: () => _ShimmerRow(count: 5, width: 80, height: 90),
                error: (e, _) => Center(child: Text('Lỗi tải chuyên khoa', style: TextStyle(color: Colors.grey))),
                data: (specialties) => ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  scrollDirection: Axis.horizontal,
                  itemCount: specialties.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (ctx, i) {
                    final sp = specialties[i];
                    return GestureDetector(
                      onTap: () => context.push('/doctors', extra: {'specialtyId': sp.id}),
                      child: SizedBox(
                        width: 80,
                        child: Column(
                          children: [
                            Container(
                              width: 60,
                              height: 60,
                              decoration: BoxDecoration(
                                color: theme.colorScheme.primaryContainer,
                                borderRadius: BorderRadius.circular(16),
                              ),
                              child: sp.iconUrl != null
                                  ? ClipRRect(
                                      borderRadius: BorderRadius.circular(16),
                                      child: Image.network(sp.iconUrl!, fit: BoxFit.cover,
                                          errorBuilder: (_, __, ___) => Icon(Icons.medical_services, color: theme.colorScheme.primary)),
                                    )
                                  : Icon(Icons.medical_services, color: theme.colorScheme.primary, size: 28),
                            ),
                            const SizedBox(height: 6),
                            Text(sp.name, style: const TextStyle(fontSize: 11), textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),

            // ─ Bác sĩ nổi bật ─
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Bác sĩ nổi bật', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                  TextButton(onPressed: () => context.push('/doctors'), child: const Text('Xem tất cả')),
                ],
              ),
            ),

            if (doctorState.isLoading && doctorState.items.isEmpty)
              Column(children: List.generate(3, (_) => _ShimmerCard()))
            else if (doctorState.error != null && doctorState.items.isEmpty)
              EmptyState(message: 'Không thể tải danh sách bác sĩ', icon: Icons.error_outline, onRetry: () => ref.read(doctorListProvider.notifier).refresh(), retryLabel: 'Thử lại')
            else
              ...doctorState.items.take(5).map(
                (d) => DoctorCard(
                  doctor: d,
                  onTap: () => context.push('/doctors/${d.id}'),
                ),
              ),

            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }
}

// ─── Shimmer loading helpers ──────────────────
class _ShimmerRow extends StatelessWidget {
  final int count;
  final double width;
  final double height;
  const _ShimmerRow({required this.count, required this.width, required this.height});
  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
        baseColor: Colors.grey.shade200,
        highlightColor: Colors.grey.shade100,
        child: ListView.separated(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          scrollDirection: Axis.horizontal,
          itemCount: count,
          separatorBuilder: (_, __) => const SizedBox(width: 10),
          itemBuilder: (_, __) => Container(
            width: width,
            height: height,
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
          ),
        ),
      );
}

class _ShimmerCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
        baseColor: Colors.grey.shade200,
        highlightColor: Colors.grey.shade100,
        child: Container(
          margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
          height: 110,
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
        ),
      );
}
