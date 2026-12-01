import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_rating_bar/flutter_rating_bar.dart';
import '../../providers/appointment_provider.dart';
import '../../models/appointment_model.dart';
import '../../core/formatters.dart';
import '../../core/constants.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../../widgets/doctor_card.dart';
import '../../services/appointment_service.dart';

class AppointmentsScreen extends ConsumerStatefulWidget {
  const AppointmentsScreen({super.key});

  @override
  ConsumerState<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends ConsumerState<AppointmentsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _load('upcoming');
  }

  void _load(String tab) {
    final notifier = ref.read(appointmentListProvider.notifier);
    switch (tab) {
      case 'upcoming':
        notifier.load(); // lấy tất cả, lọc ở client
        break;
      case 'past':
        notifier.load(status: 'completed');
        break;
      case 'cancelled':
        notifier.load(status: 'cancelled');
        break;
    }
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Lịch hẹn của tôi'),
        bottom: TabBar(
          controller: _tabCtrl,
          onTap: (i) => _load(['upcoming', 'past', 'cancelled'][i]),
          tabs: const [
            Tab(text: 'Sắp tới'),
            Tab(text: 'Đã khám'),
            Tab(text: 'Đã hủy'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabCtrl,
        children: [
          _AppointmentList(filterFn: (a) => a.isUpcoming || a.status == 'pending' || a.status == 'confirmed'),
          _AppointmentList(filterFn: (a) => a.status == 'completed'),
          _AppointmentList(filterFn: (a) => a.status == 'cancelled' || a.status == 'no_show'),
        ],
      ),
    );
  }
}

class _AppointmentList extends ConsumerWidget {
  final bool Function(AppointmentModel) filterFn;
  const _AppointmentList({required this.filterFn});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(appointmentListProvider);

    if (state.isLoading) return const FullScreenLoader();
    if (state.error != null) return ErrorState(message: state.error!, onRetry: () => ref.read(appointmentListProvider.notifier).load());

    final items = state.items.where(filterFn).toList();
    if (items.isEmpty) return const EmptyState(message: 'Không có lịch hẹn nào', icon: Icons.calendar_today_outlined);

    return RefreshIndicator(
      onRefresh: () => ref.read(appointmentListProvider.notifier).load(),
      child: ListView.builder(
        padding: const EdgeInsets.symmetric(vertical: 8),
        itemCount: items.length,
        itemBuilder: (ctx, i) => _AppointmentCard(appointment: items[i]),
      ),
    );
  }
}

class _AppointmentCard extends ConsumerWidget {
  final AppointmentModel appointment;
  const _AppointmentCard({required this.appointment});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ap = appointment;
    final statusLabel = AppConstants.appointmentStatusLabel[ap.status] ?? ap.status;

    return Card(
      child: InkWell(
        onTap: () => context.push('/appointments/${ap.id}'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(ap.code, style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1)),
                  StatusChip(status: ap.status, label: statusLabel),
                ],
              ),
              const SizedBox(height: 8),
              if (ap.doctor != null) ...[
                Row(
                  children: [
                    const Icon(Icons.person_outline, size: 16, color: Colors.grey),
                    const SizedBox(width: 6),
                    Text(ap.doctor!.fullName, style: const TextStyle(fontWeight: FontWeight.w600)),
                  ],
                ),
                if (ap.doctor!.specialty != null) ...[
                  const SizedBox(height: 2),
                  Text(ap.doctor!.specialty!.name, style: const TextStyle(color: Colors.grey, fontSize: 12)),
                ],
              ],
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(Icons.calendar_today, size: 15, color: Colors.grey),
                  const SizedBox(width: 6),
                  Text('${formatDate(ap.appointmentDate)} lúc ${formatTime(ap.startTime)}',
                      style: const TextStyle(fontSize: 13)),
                ],
              ),
              if (ap.profile != null) ...[
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.family_restroom, size: 15, color: Colors.grey),
                    const SizedBox(width: 6),
                    Text(ap.profile!['fullName']?.toString() ?? '', style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Màn chi tiết lịch hẹn ───────────────────
class AppointmentDetailScreen extends ConsumerStatefulWidget {
  final int appointmentId;
  const AppointmentDetailScreen({super.key, required this.appointmentId});

  @override
  ConsumerState<AppointmentDetailScreen> createState() => _AppointmentDetailScreenState();
}

class _AppointmentDetailScreenState extends ConsumerState<AppointmentDetailScreen> {
  AppointmentModel? _ap;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _load() {
    // Lấy từ danh sách đã cache
    final items = ref.read(appointmentListProvider).items;
    final found = items.where((a) => a.id == widget.appointmentId).firstOrNull;
    setState(() { _ap = found; _loading = false; });
  }

  Future<void> _cancel() async {
    final reason = await _showCancelDialog();
    if (reason == null || _ap == null) return;
    try {
      await ref.read(appointmentListProvider.notifier).cancel(_ap!.id, reason: reason);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Đã hủy lịch hẹn')));
        context.pop();
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()), backgroundColor: Colors.red));
    }
  }

  Future<String?> _showCancelDialog() async {
    final ctrl = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hủy lịch hẹn'),
        content: TextField(controller: ctrl, decoration: const InputDecoration(hintText: 'Lý do hủy (tùy chọn)'), maxLines: 3),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Hủy bỏ')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, ctrl.text), child: const Text('Xác nhận hủy')),
        ],
      ),
    );
  }

  Future<void> _showReviewDialog() async {
    int rating = 5;
    final ctrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: const Text('Đánh giá bác sĩ'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              RatingBar.builder(
                initialRating: 5,
                minRating: 1,
                itemSize: 36,
                itemBuilder: (_, __) => const Icon(Icons.star, color: Colors.amber),
                onRatingUpdate: (r) => rating = r.toInt(),
              ),
              const SizedBox(height: 12),
              TextField(controller: ctrl, decoration: const InputDecoration(hintText: 'Nhận xét (tùy chọn)'), maxLines: 3),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Hủy')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Gửi đánh giá')),
          ],
        ),
      ),
    );
    if (confirmed == true && _ap != null) {
      try {
        await AppointmentService().submitReview(_ap!.id, rating, comment: ctrl.text.trim().isEmpty ? null : ctrl.text.trim());
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Cảm ơn đánh giá của bạn!')));
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()), backgroundColor: Colors.red));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return Scaffold(appBar: AppBar(), body: const FullScreenLoader());
    if (_ap == null) return Scaffold(appBar: AppBar(), body: const ErrorState(message: 'Không tìm thấy lịch hẹn'));

    final ap = _ap!;
    final statusLabel = AppConstants.appointmentStatusLabel[ap.status] ?? ap.status;

    return Scaffold(
      appBar: AppBar(title: Text('Lịch hẹn ${ap.code}')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Trạng thái
          Center(child: StatusChip(status: ap.status, label: statusLabel)),
          const SizedBox(height: 16),

          _DetailSection('Thông tin lịch hẹn', [
            _DetailRow(Icons.qr_code, 'Mã lịch', ap.code),
            _DetailRow(Icons.calendar_today, 'Ngày khám', '${formatDate(ap.appointmentDate)} lúc ${formatTime(ap.startTime)}'),
            _DetailRow(Icons.payments, 'Phí khám', formatCurrency(ap.fee)),
          ]),

          if (ap.doctor != null)
            _DetailSection('Thông tin bác sĩ', [
              _DetailRow(Icons.person, 'Bác sĩ', ap.doctor!.fullName),
              if (ap.doctor!.specialty != null) _DetailRow(Icons.category, 'Chuyên khoa', ap.doctor!.specialty!.name),
              if (ap.doctor!.clinicAddress != null) _DetailRow(Icons.location_on, 'Phòng khám', ap.doctor!.clinicAddress!),
            ]),

          if (ap.profile != null)
            _DetailSection('Bệnh nhân', [
              _DetailRow(Icons.family_restroom, 'Hồ sơ', ap.profile!['fullName']?.toString() ?? ''),
            ]),

          if (ap.reason != null && ap.reason!.isNotEmpty)
            _DetailSection('Lý do khám', [
              Padding(padding: const EdgeInsets.only(top: 4), child: Text(ap.reason!)),
            ]),

          // doctorNote: chỉ hiện khi completed
          if (ap.status == 'completed' && ap.doctorNote != null && ap.doctorNote!.isNotEmpty)
            _DetailSection('Ghi chú bác sĩ', [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: Colors.green.shade50, borderRadius: BorderRadius.circular(8)),
                child: Text(ap.doctorNote!, style: const TextStyle(height: 1.5)),
              ),
            ]),

          // Lý do hủy
          if (ap.cancelReason != null && ap.cancelReason!.isNotEmpty)
            _DetailSection('Lý do hủy', [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
                child: Text(ap.cancelReason!, style: TextStyle(color: Colors.red.shade700)),
              ),
            ]),

          const SizedBox(height: 8),
          Text('Đặt lúc: ${formatDateTime(ap.createdAt.toLocal())}', style: const TextStyle(color: Colors.grey, fontSize: 12)),
          const SizedBox(height: 20),

          // Nút hành động
          if (ap.status == 'pending' || ap.status == 'confirmed') ...[
            OutlinedButton.icon(
              onPressed: () => context.push('/booking/${ap.doctor?.id}?reschedule=${ap.id}'),
              icon: const Icon(Icons.schedule),
              label: const Text('Đổi lịch'),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _cancel,
              icon: const Icon(Icons.cancel_outlined, color: Colors.red),
              label: const Text('Hủy lịch', style: TextStyle(color: Colors.red)),
              style: OutlinedButton.styleFrom(side: const BorderSide(color: Colors.red)),
            ),
          ],
          if (ap.status == 'completed')
            ElevatedButton.icon(
              onPressed: _showReviewDialog,
              icon: const Icon(Icons.star),
              label: const Text('Đánh giá bác sĩ'),
            ),
        ],
      ),
    );
  }
}

class _DetailSection extends StatelessWidget {
  final String title;
  final List<Widget> children;
  const _DetailSection(this.title, this.children);

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 12, bottom: 8),
            child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
          ),
          ...children,
          const Divider(height: 20),
        ],
      );
}

class _DetailRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  const _DetailRow(this.icon, this.label, this.value);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(
          children: [
            Icon(icon, size: 18, color: Colors.grey),
            const SizedBox(width: 10),
            SizedBox(width: 100, child: Text(label, style: const TextStyle(color: Colors.grey, fontSize: 13))),
            Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w500))),
          ],
        ),
      );
}
