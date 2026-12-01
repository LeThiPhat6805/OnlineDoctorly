import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/doctor_provider.dart';
import '../../widgets/doctor_card.dart';
import '../../widgets/states.dart';
import '../../widgets/app_text_field.dart';

class DoctorListScreen extends ConsumerStatefulWidget {
  final int? initialSpecialtyId;
  const DoctorListScreen({super.key, this.initialSpecialtyId});

  @override
  ConsumerState<DoctorListScreen> createState() => _DoctorListScreenState();
}

class _DoctorListScreenState extends ConsumerState<DoctorListScreen> {
  final _searchCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      final notifier = ref.read(doctorListProvider.notifier);
      var filter = const DoctorFilter();
      if (widget.initialSpecialtyId != null) {
        filter = filter.copyWith(specialtyId: widget.initialSpecialtyId);
      }
      notifier.applyFilter(filter);
    });

    // Infinite scroll
    _scrollCtrl.addListener(() {
      if (_scrollCtrl.position.pixels >= _scrollCtrl.position.maxScrollExtent - 200) {
        ref.read(doctorListProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  void _showFilterSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _FilterSheet(
        currentFilter: ref.read(doctorListProvider).filter,
        onApply: (f) => ref.read(doctorListProvider.notifier).applyFilter(f),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(doctorListProvider);
    final compareIds = ref.watch(compareIdsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Danh sách bác sĩ'),
        actions: [
          // Nút so sánh
          if (compareIds.isNotEmpty)
            TextButton.icon(
              onPressed: compareIds.length >= 2
                  ? () => context.push('/doctors/compare')
                  : null,
              icon: const Icon(Icons.compare_arrows, color: Colors.white),
              label: Text('So sánh (${compareIds.length})', style: const TextStyle(color: Colors.white)),
            ),
        ],
      ),
      body: Column(
        children: [
          // Thanh tìm kiếm + filter
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchCtrl,
                    decoration: InputDecoration(
                      hintText: 'Tìm theo tên bác sĩ...',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: _searchCtrl.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear),
                              onPressed: () {
                                _searchCtrl.clear();
                                ref.read(doctorListProvider.notifier).applyFilter(
                                    state.filter.copyWith(search: ''));
                              })
                          : null,
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    onSubmitted: (v) => ref.read(doctorListProvider.notifier)
                        .applyFilter(state.filter.copyWith(search: v)),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _showFilterSheet,
                  icon: const Icon(Icons.tune),
                  tooltip: 'Bộ lọc',
                ),
              ],
            ),
          ),

          // Chip filter đang áp dụng
          if (state.filter.specialtyId != null ||
              state.filter.district != null ||
              state.filter.minRating != null)
            SizedBox(
              height: 36,
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                children: [
                  if (state.filter.specialtyId != null)
                    _FilterChip(
                      label: 'Chuyên khoa #${state.filter.specialtyId}',
                      onRemove: () => ref.read(doctorListProvider.notifier)
                          .applyFilter(state.filter.copyWith(clearSpecialty: true)),
                    ),
                  if (state.filter.district != null)
                    _FilterChip(
                      label: state.filter.district!,
                      onRemove: () => ref.read(doctorListProvider.notifier)
                          .applyFilter(state.filter.copyWith(clearDistrict: true)),
                    ),
                  if (state.filter.minRating != null)
                    _FilterChip(
                      label: '≥ ${state.filter.minRating} ★',
                      onRemove: () => ref.read(doctorListProvider.notifier)
                          .applyFilter(state.filter.copyWith(clearMinRating: true)),
                    ),
                ],
              ),
            ),

          // Số kết quả
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Row(
              children: [
                Text('${state.total} bác sĩ', style: const TextStyle(color: Colors.grey, fontSize: 13)),
              ],
            ),
          ),

          // Danh sách
          Expanded(
            child: state.isLoading && state.items.isEmpty
                ? const FullScreenLoader()
                : state.error != null && state.items.isEmpty
                    ? ErrorState(
                        message: state.error!,
                        onRetry: () => ref.read(doctorListProvider.notifier).refresh(),
                      )
                    : state.items.isEmpty
                        ? const EmptyState(
                            message: 'Không tìm thấy bác sĩ phù hợp',
                            icon: Icons.person_search,
                          )
                        : RefreshIndicator(
                            onRefresh: () => ref.read(doctorListProvider.notifier).refresh(),
                            child: ListView.builder(
                              controller: _scrollCtrl,
                              itemCount: state.items.length + (state.hasMore ? 1 : 0),
                              itemBuilder: (ctx, i) {
                                if (i == state.items.length) {
                                  return const Padding(
                                    padding: EdgeInsets.all(16),
                                    child: Center(child: CircularProgressIndicator()),
                                  );
                                }
                                final doctor = state.items[i];
                                final isSelected = compareIds.contains(doctor.id);
                                return DoctorCard(
                                  doctor: doctor,
                                  onTap: () => context.push('/doctors/${doctor.id}'),
                                  selectable: true,
                                  selected: isSelected,
                                  onSelect: () {
                                    final ids = [...compareIds];
                                    if (isSelected) {
                                      ids.remove(doctor.id);
                                    } else if (ids.length < 3) {
                                      ids.add(doctor.id);
                                    } else {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(content: Text('Chỉ so sánh tối đa 3 bác sĩ')),
                                      );
                                    }
                                    ref.read(compareIdsProvider.notifier).state = ids;
                                  },
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}

// ─── Filter chip ─────────────────────────────
class _FilterChip extends StatelessWidget {
  final String label;
  final VoidCallback onRemove;
  const _FilterChip({required this.label, required this.onRemove});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: Chip(
          label: Text(label, style: const TextStyle(fontSize: 12)),
          deleteIcon: const Icon(Icons.close, size: 14),
          onDeleted: onRemove,
          materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
          padding: EdgeInsets.zero,
        ),
      );
}

// ─── Bottom sheet lọc ────────────────────────
class _FilterSheet extends StatefulWidget {
  final DoctorFilter currentFilter;
  final void Function(DoctorFilter) onApply;
  const _FilterSheet({required this.currentFilter, required this.onApply});

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late TextEditingController _districtCtrl;
  late TextEditingController _minFeeCtrl;
  late TextEditingController _maxFeeCtrl;
  double? _minRating;
  String _sort = 'rating';

  @override
  void initState() {
    super.initState();
    _districtCtrl = TextEditingController(text: widget.currentFilter.district ?? '');
    _minFeeCtrl = TextEditingController(
        text: widget.currentFilter.minFee?.toString() ?? '');
    _maxFeeCtrl = TextEditingController(
        text: widget.currentFilter.maxFee?.toString() ?? '');
    _minRating = widget.currentFilter.minRating;
    _sort = widget.currentFilter.sort;
  }

  @override
  void dispose() {
    _districtCtrl.dispose();
    _minFeeCtrl.dispose();
    _maxFeeCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 20),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Bộ lọc', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                TextButton(
                  onPressed: () {
                    setState(() { _districtCtrl.clear(); _minFeeCtrl.clear(); _maxFeeCtrl.clear(); _minRating = null; _sort = 'rating'; });
                  },
                  child: const Text('Xóa tất cả'),
                ),
              ],
            ),
            const SizedBox(height: 12),
            AppTextField(controller: _districtCtrl, label: 'Khu vực / Quận huyện'),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: AppTextField(controller: _minFeeCtrl, label: 'Phí tối thiểu (đ)', keyboardType: TextInputType.number)),
                const SizedBox(width: 12),
                Expanded(child: AppTextField(controller: _maxFeeCtrl, label: 'Phí tối đa (đ)', keyboardType: TextInputType.number)),
              ],
            ),
            const SizedBox(height: 12),
            const Text('Đánh giá tối thiểu', style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [null, 3.0, 4.0, 4.5].map((r) => ChoiceChip(
                label: Text(r == null ? 'Tất cả' : '≥ $r ★'),
                selected: _minRating == r,
                onSelected: (_) => setState(() => _minRating = r),
              )).toList(),
            ),
            const SizedBox(height: 12),
            const Text('Sắp xếp theo', style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                ('rating', 'Đánh giá'),
                ('fee', 'Phí thấp nhất'),
                ('experience', 'Kinh nghiệm'),
              ].map(((String, String) s) => ChoiceChip(
                label: Text(s.$2),
                selected: _sort == s.$1,
                onSelected: (_) => setState(() => _sort = s.$1),
              )).toList(),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  widget.onApply(widget.currentFilter.copyWith(
                    district: _districtCtrl.text.trim().isEmpty ? null : _districtCtrl.text.trim(),
                    minFee: double.tryParse(_minFeeCtrl.text),
                    maxFee: double.tryParse(_maxFeeCtrl.text),
                    minRating: _minRating,
                    sort: _sort,
                  ));
                },
                child: const Text('Áp dụng'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
