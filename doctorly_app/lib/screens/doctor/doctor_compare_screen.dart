import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/doctor_provider.dart';
import '../../widgets/states.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';

class DoctorCompareScreen extends ConsumerWidget {
  const DoctorCompareScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final compareAsync = ref.watch(compareDoctorsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('So sánh bác sĩ'),
        actions: [
          TextButton(
            onPressed: () {
              ref.read(compareIdsProvider.notifier).state = [];
              Navigator.pop(context);
            },
            child: const Text('Xóa', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
      body: compareAsync.when(
        loading: () => const FullScreenLoader(),
        error: (e, _) => ErrorState(message: e.toString()),
        data: (doctors) {
          if (doctors.isEmpty) {
            return const EmptyState(message: 'Chọn ít nhất 2 bác sĩ để so sánh', icon: Icons.compare_arrows);
          }

          final rows = [
            ('Học vị', doctors.map((d) => d.degree ?? '—').toList()),
            ('Chuyên khoa', doctors.map((d) => d.specialty?.name ?? '—').toList()),
            ('Kinh nghiệm', doctors.map((d) => '${d.experienceYears} năm').toList()),
            ('Phí khám', doctors.map((d) => formatCurrency(d.consultationFee)).toList()),
            ('Đánh giá', doctors.map((d) => '${d.ratingAvg}★ (${d.ratingCount})').toList()),
            ('Địa chỉ', doctors.map((d) => d.clinicAddress ?? '—').toList()),
            ('Lịch trống', doctors.map((d) {
              if (d.nextAvailableSlot == null) return 'Chưa có';
              return '${formatDate(d.nextAvailableSlot!.date)}\n${d.nextAvailableSlot!.startTime}';
            }).toList()),
          ];

          return SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: SingleChildScrollView(
              child: DataTable(
                headingRowColor: WidgetStatePropertyAll(AppTheme.primary.withAlpha(20)),
                columnSpacing: 20,
                columns: [
                  const DataColumn(label: Text('Tiêu chí', style: TextStyle(fontWeight: FontWeight.bold))),
                  ...doctors.map((d) => DataColumn(
                        label: SizedBox(
                          width: 120,
                          child: Text(
                            d.fullName,
                            style: const TextStyle(fontWeight: FontWeight.bold),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      )),
                ],
                rows: rows.map((row) {
                  final label = row.$1;
                  final values = row.$2;
                  return DataRow(
                    cells: [
                      DataCell(Text(label, style: const TextStyle(fontWeight: FontWeight.w600))),
                      ...values.map((v) => DataCell(
                            SizedBox(
                              width: 120,
                              child: Text(v, style: const TextStyle(fontSize: 13)),
                            ),
                          )),
                    ],
                  );
                }).toList(),
              ),
            ),
          );
        },
      ),
    );
  }
}
