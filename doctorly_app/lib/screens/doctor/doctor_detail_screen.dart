import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_rating_bar/flutter_rating_bar.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../../providers/doctor_provider.dart';
import '../../widgets/states.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../services/public_service.dart';

class DoctorDetailScreen extends ConsumerWidget {
  final int doctorId;
  const DoctorDetailScreen({super.key, required this.doctorId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final doctorAsync = ref.watch(doctorDetailProvider(doctorId));

    return doctorAsync.when(
      loading: () => Scaffold(appBar: AppBar(), body: const FullScreenLoader()),
      error: (e, _) => Scaffold(
        appBar: AppBar(),
        body: ErrorState(message: e.toString(), onRetry: () => ref.invalidate(doctorDetailProvider(doctorId))),
      ),
      data: (doctor) => Scaffold(
        body: CustomScrollView(
          slivers: [
            // ─ AppBar với ảnh ─
            SliverAppBar(
              expandedHeight: 220,
              pinned: true,
              flexibleSpace: FlexibleSpaceBar(
                title: Text(doctor.fullName, style: const TextStyle(fontSize: 15)),
                background: doctor.avatarUrl != null
                    ? CachedNetworkImage(imageUrl: doctor.avatarUrl!, fit: BoxFit.cover)
                    : Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(colors: [AppTheme.primary, AppTheme.primaryLight]),
                        ),
                        child: const Icon(Icons.person, size: 100, color: Colors.white38),
                      ),
              ),
            ),

            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Tên + chuyên khoa
                    Text(
                      doctor.degree != null ? '${doctor.degree}. ${doctor.fullName}' : doctor.fullName,
                      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
                    ),
                    if (doctor.specialty != null) ...[
                      const SizedBox(height: 4),
                      Chip(
                        label: Text(doctor.specialty!.name),
                        backgroundColor: Theme.of(context).colorScheme.primaryContainer,
                        padding: EdgeInsets.zero,
                        materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ],
                    const SizedBox(height: 16),

                    // Thẻ thông tin nhanh
                    Row(
                      children: [
                        _InfoCard(icon: Icons.work_outline, label: 'Kinh nghiệm', value: '${doctor.experienceYears} năm'),
                        const SizedBox(width: 10),
                        _InfoCard(
                          icon: Icons.payments_outlined,
                          label: 'Phí khám',
                          value: formatCurrency(doctor.consultationFee),
                          valueColor: Theme.of(context).colorScheme.secondary,
                        ),
                        const SizedBox(width: 10),
                        _InfoCard(
                          icon: Icons.star_rounded,
                          label: 'Đánh giá',
                          value: '${doctor.ratingAvg}/5',
                          valueColor: Colors.amber.shade700,
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // Địa chỉ
                    if (doctor.clinicAddress != null) ...[
                      _SectionTitle('Phòng khám'),
                      Row(
                        children: [
                          const Icon(Icons.location_on_outlined, size: 18, color: Colors.grey),
                          const SizedBox(width: 6),
                          Expanded(child: Text(doctor.clinicAddress!, style: const TextStyle(color: Colors.grey))),
                        ],
                      ),
                      const SizedBox(height: 16),
                    ],

                    // Giới thiệu
                    if (doctor.bio != null && doctor.bio!.isNotEmpty) ...[
                      _SectionTitle('Giới thiệu'),
                      Text(doctor.bio!, style: const TextStyle(height: 1.6)),
                      const SizedBox(height: 16),
                    ],

                    // Đánh giá
                    _SectionTitle('Đánh giá (${doctor.ratingCount})'),
                    Row(
                      children: [
                        Text(doctor.ratingAvg, style: const TextStyle(fontSize: 36, fontWeight: FontWeight.bold)),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            RatingBarIndicator(
                              rating: doctor.ratingDouble,
                              itemSize: 20,
                              itemBuilder: (_, __) => const Icon(Icons.star, color: Colors.amber),
                            ),
                            Text('${doctor.ratingCount} lượt đánh giá', style: const TextStyle(color: Colors.grey, fontSize: 12)),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // Reviews list
                    _ReviewsList(doctorId: doctorId),
                    const SizedBox(height: 100), // space for FAB
                  ],
                ),
              ),
            ),
          ],
        ),

        // Nút đặt lịch
        floatingActionButton: FloatingActionButton.extended(
          onPressed: () => context.push('/booking/$doctorId'),
          icon: const Icon(Icons.calendar_today),
          label: const Text('Đặt lịch khám'),
        ),
        floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color? valueColor;
  const _InfoCard({required this.icon, required this.label, required this.value, this.valueColor});

  @override
  Widget build(BuildContext context) => Expanded(
        child: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: Colors.grey.shade50,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: Colors.grey.shade200),
          ),
          child: Column(
            children: [
              Icon(icon, size: 22, color: Theme.of(context).colorScheme.primary),
              const SizedBox(height: 4),
              Text(value, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: valueColor)),
              Text(label, style: const TextStyle(fontSize: 11, color: Colors.grey)),
            ],
          ),
        ),
      );
}

class _SectionTitle extends StatelessWidget {
  final String title;
  const _SectionTitle(this.title);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
      );
}

// Danh sách review (lazy load)
class _ReviewsList extends ConsumerStatefulWidget {
  final int doctorId;
  const _ReviewsList({required this.doctorId});

  @override
  ConsumerState<_ReviewsList> createState() => _ReviewsListState();
}

class _ReviewsListState extends ConsumerState<_ReviewsList> {
  List<dynamic> _reviews = [];
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final result = await ref.read(publicServiceProvider).getDoctorReviews(widget.doctorId);
      if (mounted) setState(() { _reviews = result['items'] as List; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
    if (_reviews.isEmpty) return const Padding(padding: EdgeInsets.all(8), child: Text('Chưa có đánh giá nào.', style: TextStyle(color: Colors.grey)));

    return Column(
      children: _reviews.take(3).map<Widget>((r) {
        final review = r as Map<String, dynamic>;
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                RatingBarIndicator(
                  rating: (review['rating'] as num).toDouble(),
                  itemSize: 16,
                  itemBuilder: (_, __) => const Icon(Icons.star, color: Colors.amber),
                ),
                if (review['comment'] != null) ...[
                  const SizedBox(height: 6),
                  Text(review['comment'] as String, style: const TextStyle(fontSize: 13)),
                ],
              ],
            ),
          ),
        );
      }).toList(),
    );
  }
}
