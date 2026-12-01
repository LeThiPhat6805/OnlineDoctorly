import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter_rating_bar/flutter_rating_bar.dart';
import '../models/doctor_model.dart';
import '../core/formatters.dart';
import '../core/theme.dart';

// Card bác sĩ dùng lại ở nhiều màn
class DoctorCard extends StatelessWidget {
  final DoctorModel doctor;
  final VoidCallback onTap;
  // Dùng cho màn so sánh: hiển thị checkbox chọn
  final bool selectable;
  final bool selected;
  final VoidCallback? onSelect;

  const DoctorCard({
    super.key,
    required this.doctor,
    required this.onTap,
    this.selectable = false,
    this.selected = false,
    this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              // Avatar bác sĩ
              ClipRRect(
                borderRadius: BorderRadius.circular(40),
                child: doctor.avatarUrl != null
                    ? CachedNetworkImage(
                        imageUrl: doctor.avatarUrl!,
                        width: 72,
                        height: 72,
                        fit: BoxFit.cover,
                        placeholder: (_, __) => Container(
                          width: 72,
                          height: 72,
                          color: Colors.grey.shade200,
                          child: const Icon(Icons.person, size: 40, color: Colors.grey),
                        ),
                        errorWidget: (_, __, ___) => Container(
                          width: 72,
                          height: 72,
                          color: theme.colorScheme.primaryContainer,
                          child: Icon(Icons.person, size: 40, color: theme.colorScheme.primary),
                        ),
                      )
                    : Container(
                        width: 72,
                        height: 72,
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primaryContainer,
                          borderRadius: BorderRadius.circular(40),
                        ),
                        child: Icon(Icons.person, size: 40, color: theme.colorScheme.primary),
                      ),
              ),
              const SizedBox(width: 12),
              // Thông tin
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      doctor.degree != null
                          ? '${doctor.degree}. ${doctor.fullName}'
                          : doctor.fullName,
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (doctor.specialty != null) ...[
                      const SizedBox(height: 2),
                      Text(doctor.specialty!.name,
                          style: TextStyle(color: theme.colorScheme.primary, fontSize: 13)),
                    ],
                    const SizedBox(height: 4),
                    // Đánh giá
                    Row(
                      children: [
                        RatingBarIndicator(
                          rating: doctor.ratingDouble,
                          itemSize: 14,
                          itemBuilder: (_, __) => const Icon(Icons.star, color: Colors.amber),
                        ),
                        const SizedBox(width: 4),
                        Text('${doctor.ratingAvg} (${doctor.ratingCount})',
                            style: const TextStyle(fontSize: 12, color: Colors.grey)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    // Phí
                    Text(
                      formatCurrency(doctor.consultationFee),
                      style: TextStyle(
                          color: theme.colorScheme.secondary,
                          fontWeight: FontWeight.w600,
                          fontSize: 14),
                    ),
                    if (doctor.nextAvailableSlot != null) ...[
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Icon(Icons.schedule, size: 12, color: Colors.green.shade600),
                          const SizedBox(width: 4),
                          Text(
                            'Sớm nhất: ${formatDate(doctor.nextAvailableSlot!.date)} ${doctor.nextAvailableSlot!.startTime}',
                            style: TextStyle(fontSize: 11, color: Colors.green.shade600),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              // Checkbox chọn so sánh
              if (selectable)
                Checkbox(value: selected, onChanged: (_) => onSelect?.call()),
            ],
          ),
        ),
      ),
    );
  }
}

// Chip trạng thái lịch hẹn
class StatusChip extends StatelessWidget {
  final String status;
  final String label;

  const StatusChip({super.key, required this.status, required this.label});

  @override
  Widget build(BuildContext context) {
    final color = AppTheme.statusColor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withAlpha(25),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withAlpha(80)),
      ),
      child: Text(label, style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: 12)),
    );
  }
}
