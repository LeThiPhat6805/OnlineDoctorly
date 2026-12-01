import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:table_calendar/table_calendar.dart';
import 'package:dio/dio.dart';

import '../../providers/doctor_provider.dart';
import '../../providers/appointment_provider.dart';
import '../../services/appointment_service.dart';
import '../../services/auth_service.dart';
import '../../models/patient_profile_model.dart';
import '../../models/doctor_model.dart';
import '../../models/appointment_model.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../../widgets/loading_button.dart';

class BookingScreen extends ConsumerStatefulWidget {
  final int doctorId;
  // ID lịch hẹn cần đổi lịch (null = đặt mới)
  final int? rescheduleAppointmentId;
  const BookingScreen({
    super.key,
    required this.doctorId,
    this.rescheduleAppointmentId,
  });

  @override
  ConsumerState<BookingScreen> createState() => _BookingScreenState();
}

class _BookingScreenState extends ConsumerState<BookingScreen> {
  // Bước đặt lịch: 0=hồ sơ, 1=ngày, 2=giờ, 3=lý do, 4=xác nhận
  int _step = 0;

  // Dữ liệu đã chọn
  PatientProfileModel? _selectedProfile;
  DateTime? _selectedDay;
  Map<String, dynamic>?
  _selectedSlot; // {startTime, endTime, shiftId, available}
  String _reason = '';

  // Dữ liệu tải về
  List<String> _workDates = [];
  List<Map<String, dynamic>> _slots = [];
  Map<String, dynamic>? _slotsInfo;
  final Map<String, _PendingSlotHold> _pendingHolds = {};

  bool _loadingDates = false;
  bool _loadingSlots = false;
  bool _submitting = false;
  String? _error;

  final _reasonCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadProfiles();
    _loadWorkDates();
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadProfiles() async {
    await ref.read(profileListProvider.notifier).load();
    // Tự chọn profile default
    final profiles = ref.read(profileListProvider).value ?? [];
    if (profiles.isNotEmpty && mounted) {
      setState(
        () => _selectedProfile = profiles.firstWhere(
          (p) => p.isDefault,
          orElse: () => profiles.first,
        ),
      );
    }
  }

  Future<void> _loadWorkDates() async {
    setState(() {
      _loadingDates = true;
      _error = null;
    });
    try {
      final from = DateTime.now().toIso8601String().substring(0, 10);
      final to = DateTime.now()
          .add(const Duration(days: 60))
          .toIso8601String()
          .substring(0, 10);
      final dates = await ref
          .read(publicServiceProvider)
          .getDoctorWorkDates(widget.doctorId, from: from, to: to);
      setState(() {
        _workDates = dates;
        _loadingDates = false;
      });
    } catch (e) {
      setState(() {
        _loadingDates = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _loadSlots(DateTime day) async {
    setState(() {
      _loadingSlots = true;
      _error = null;
      _slots = [];
      _selectedSlot = null;
    });
    try {
      final dateStr = day.toIso8601String().substring(0, 10);
      final info = await AppointmentService().getSlots(
        widget.doctorId,
        dateStr,
      );
      final rawSlots = info['slots'] as List;
      setState(() {
        _slotsInfo = info;
        _slots = rawSlots.cast<Map<String, dynamic>>();
        _loadingSlots = false;
      });
    } catch (e) {
      setState(() {
        _loadingSlots = false;
        _error = e.toString();
      });
    }
  }

  Future<int> _getHoldId(String date, String startTime) async {
    final key = _slotHoldKey(date, startTime);
    final currentHold = _pendingHolds[key];
    if (currentHold != null &&
        currentHold.matches(widget.doctorId, date, startTime) &&
        currentHold.expiresAt.isAfter(DateTime.now())) {
      return currentHold.id;
    }

    final response = await AppointmentService().holdSlot(
      doctorId: widget.doctorId,
      date: date,
      startTime: startTime,
    );
    final holdId = response['holdId'];
    final expiresAtValue = response['expiresAt'];
    if (holdId is! num || expiresAtValue is! String) {
      throw const FormatException('Phản hồi giữ chỗ không hợp lệ');
    }

    final expiresAt = DateTime.tryParse(expiresAtValue);
    if (expiresAt == null || !expiresAt.isAfter(DateTime.now())) {
      throw const FormatException('Giữ chỗ đã hết hạn. Vui lòng thử lại.');
    }

    final hold = _PendingSlotHold(
      id: holdId.toInt(),
      doctorId: widget.doctorId,
      date: date,
      startTime: startTime,
      expiresAt: expiresAt,
    );
    _pendingHolds[key] = hold;
    return hold.id;
  }

  String _slotHoldKey(String date, String startTime) => '$date|$startTime';

  Future<void> _submit() async {
    if (_selectedProfile == null ||
        _selectedDay == null ||
        _selectedSlot == null)
      return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    final dateStr = _selectedDay!.toIso8601String().substring(0, 10);
    final startTime = _selectedSlot!['startTime'] as String;

    try {
      AppointmentModel appt;
      if (widget.rescheduleAppointmentId != null) {
        // Đổi lịch: gọi PATCH /appointments/:id/reschedule
        appt = await AppointmentService().rescheduleAppointment(
          widget.rescheduleAppointmentId!,
          dateStr,
          startTime,
        );
      } else {
        final holdId = await _getHoldId(dateStr, startTime);
        if (!mounted) return;

        appt = await AppointmentService().createAppointment(
          doctorId: widget.doctorId,
          date: dateStr,
          startTime: startTime,
          reason: _reason.isEmpty ? null : _reason,
          profileId: _selectedProfile!.id,
          holdId: holdId,
        );
        _pendingHolds.remove(_slotHoldKey(dateStr, startTime));
      }

      if (mounted) {
        showDialog(
          context: context,
          barrierDismissible: false,
          builder: (_) => AlertDialog(
            icon: const Icon(
              Icons.check_circle_rounded,
              color: Colors.green,
              size: 56,
            ),
            title: Text(
              widget.rescheduleAppointmentId != null
                  ? 'Đổi lịch thành công!'
                  : 'Đặt lịch thành công!',
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('Mã lịch hẹn:', style: TextStyle(color: Colors.grey)),
                const SizedBox(height: 4),
                SelectableText(
                  appt.code,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 2,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Ngày: ${formatDate(dateStr)}\nGiờ: ${formatTime(_selectedSlot!['startTime'] as String)}',
                  textAlign: TextAlign.center,
                ),
              ],
            ),
            actions: [
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  context.go('/home?tab=appointments');
                },
                child: const Text('Xem lịch hẹn'),
              ),
            ],
          ),
        );
      }
    } on FormatException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } on DioException catch (e) {
      final hold = _pendingHolds[_slotHoldKey(dateStr, startTime)];
      final hasCurrentHold =
          hold != null &&
          hold.matches(widget.doctorId, dateStr, startTime) &&
          hold.expiresAt.isAfter(DateTime.now());
      if (e.response?.statusCode == 409) {
        // Khung giờ bị trùng → reload slots
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Khung giờ này vừa có người giữ hoặc đặt, vui lòng chọn giờ khác',
            ),
            backgroundColor: Colors.red,
          ),
        );
        await _loadSlots(_selectedDay!);
        setState(() => _step = 2); // quay về bước chọn giờ
      } else {
        final message =
            e.response?.data['message']?.toString() ?? 'Lỗi đặt lịch';
        if (e.response?.statusCode == 400 && message.startsWith('Mã giữ chỗ')) {
          _pendingHolds.remove(_slotHoldKey(dateStr, startTime));
        }
        setState(
          () => _error = hasCurrentHold
              ? '$message. Nếu rời màn hình, giữ chỗ sẽ tự hết hạn sau tối đa 5 phút.'
              : message,
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final doctorAsync = ref.watch(doctorDetailProvider(widget.doctorId));

    return PopScope(
      canPop: !_submitting,
      child: Scaffold(
        appBar: AppBar(
          title: Text(
            'Đặt lịch${doctorAsync.valueOrNull != null ? " — ${doctorAsync.valueOrNull!.fullName}" : ""}',
          ),
        ),
        body: Column(
          children: [
            // Stepper indicator
            _StepperBar(currentStep: _step, totalSteps: 5),

            if (_error != null)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.red.shade200),
                ),
                child: Text(
                  _error!,
                  style: TextStyle(color: Colors.red.shade700),
                ),
              ),

            Expanded(child: _buildStep(doctorAsync.valueOrNull)),
          ],
        ),
        bottomNavigationBar: _buildBottomBar(),
      ),
    );
  }

  Widget _buildStep(DoctorModel? doctor) {
    switch (_step) {
      case 0:
        return _buildProfileStep();
      case 1:
        return _buildDateStep();
      case 2:
        return _buildTimeStep();
      case 3:
        return _buildReasonStep();
      case 4:
        return _buildConfirmStep(doctor);
      default:
        return const SizedBox();
    }
  }

  // Bước 0: Chọn hồ sơ
  Widget _buildProfileStep() {
    final profilesAsync = ref.watch(profileListProvider);
    return profilesAsync.when(
      loading: () => const FullScreenLoader(),
      error: (e, _) =>
          ErrorState(message: e.toString(), onRetry: _loadProfiles),
      data: (profiles) => profiles.isEmpty
          ? EmptyState(
              message: 'Chưa có hồ sơ. Vui lòng thêm hồ sơ người dùng.',
              icon: Icons.person_add,
              onRetry: () => context.push('/profiles'),
              retryLabel: 'Thêm hồ sơ',
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const Text(
                  'Chọn hồ sơ bệnh nhân',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),
                ...profiles.map(
                  (p) => RadioListTile<int>(
                    value: p.id,
                    groupValue: _selectedProfile?.id,
                    title: Text(
                      p.fullName,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      '${_relationLabel(p.relationship)} • ${_genderLabel(p.gender)}',
                    ),
                    onChanged: (_) => setState(() => _selectedProfile = p),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    tileColor: _selectedProfile?.id == p.id
                        ? Theme.of(context).colorScheme.primaryContainer
                              .withAlpha(80)
                        : null,
                  ),
                ),
                const SizedBox(height: 8),
                TextButton.icon(
                  onPressed: () => context.push('/profiles'),
                  icon: const Icon(Icons.add),
                  label: const Text('Thêm hồ sơ người thân'),
                ),
              ],
            ),
    );
  }

  // Bước 1: Chọn ngày
  Widget _buildDateStep() {
    if (_loadingDates) return const FullScreenLoader();

    final availableDates = _workDates.map((d) => DateTime.parse(d)).toSet();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: const Text(
            'Chọn ngày khám',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
          ),
        ),
        TableCalendar(
          firstDay: DateTime.now(),
          lastDay: DateTime.now().add(const Duration(days: 60)),
          focusedDay: _selectedDay ?? DateTime.now(),
          selectedDayPredicate: (d) =>
              _selectedDay != null && isSameDay(d, _selectedDay!),
          enabledDayPredicate: (d) =>
              availableDates.any((a) => isSameDay(a, d)),
          onDaySelected: (selected, _) {
            setState(() {
              _selectedDay = selected;
              _step = 2;
            });
            _loadSlots(selected);
          },
          calendarStyle: CalendarStyle(
            todayDecoration: BoxDecoration(
              color: AppTheme.primaryLight.withAlpha(80),
              shape: BoxShape.circle,
            ),
            selectedDecoration: BoxDecoration(
              color: AppTheme.primary,
              shape: BoxShape.circle,
            ),
            disabledTextStyle: const TextStyle(color: Colors.grey),
          ),
          headerStyle: const HeaderStyle(
            formatButtonVisible: false,
            titleCentered: true,
          ),
          availableCalendarFormats: const {CalendarFormat.month: 'Tháng'},
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 14,
                height: 14,
                decoration: BoxDecoration(
                  color: AppTheme.primary,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 6),
              const Text('Có lịch trống', style: TextStyle(fontSize: 12)),
              const SizedBox(width: 16),
              Container(
                width: 14,
                height: 14,
                decoration: const BoxDecoration(
                  color: Colors.grey,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 6),
              const Text(
                'Không có lịch',
                style: TextStyle(fontSize: 12, color: Colors.grey),
              ),
            ],
          ),
        ),
      ],
    );
  }

  // Bước 2: Chọn giờ
  Widget _buildTimeStep() {
    if (_loadingSlots) return const FullScreenLoader();
    if (_slots.isEmpty)
      return const EmptyState(
        message: 'Không có khung giờ trống trong ngày này',
        icon: Icons.schedule,
      );

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Chọn giờ khám — ${formatDate(_selectedDay?.toIso8601String().substring(0, 10))}',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
        if (_slotsInfo != null)
          Padding(
            padding: const EdgeInsets.only(top: 4, bottom: 12),
            child: Text(
              'Phí khám: ${formatCurrency(_slotsInfo!['fee'])}',
              style: TextStyle(
                color: Theme.of(context).colorScheme.secondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 2.2,
          ),
          itemCount: _slots.length,
          itemBuilder: (ctx, i) {
            final slot = _slots[i];
            final available = slot['available'] as bool;
            final isSelected = _selectedSlot?['startTime'] == slot['startTime'];

            return GestureDetector(
              onTap: available
                  ? () => setState(() {
                      _selectedSlot = slot;
                    })
                  : null,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                decoration: BoxDecoration(
                  color: !available
                      ? Colors.grey.shade100
                      : isSelected
                      ? AppTheme.primary
                      : Colors.white,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: !available
                        ? Colors.grey.shade300
                        : isSelected
                        ? AppTheme.primary
                        : Colors.grey.shade300,
                  ),
                ),
                alignment: Alignment.center,
                child: Text(
                  formatTime(slot['startTime'] as String),
                  style: TextStyle(
                    color: !available
                        ? Colors.grey.shade400
                        : isSelected
                        ? Colors.white
                        : Colors.black87,
                    fontWeight: isSelected
                        ? FontWeight.bold
                        : FontWeight.normal,
                    fontSize: 14,
                  ),
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey.shade300),
                borderRadius: BorderRadius.circular(4),
              ),
            ),
            const SizedBox(width: 8),
            const Text(
              'Không khả dụng',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
            const SizedBox(width: 16),
            Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                color: AppTheme.primary,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
            const SizedBox(width: 8),
            const Text('Đang chọn', style: TextStyle(fontSize: 12)),
          ],
        ),
      ],
    );
  }

  // Bước 3: Lý do khám
  Widget _buildReasonStep() => Padding(
    padding: const EdgeInsets.all(16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Lý do khám (tùy chọn)',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _reasonCtrl,
          maxLines: 5,
          maxLength: 500,
          decoration: const InputDecoration(
            hintText: 'Mô tả triệu chứng hoặc lý do khám...',
            border: OutlineInputBorder(),
          ),
          onChanged: (v) => _reason = v,
        ),
      ],
    ),
  );

  // Bước 4: Xác nhận
  Widget _buildConfirmStep(DoctorModel? doctor) {
    final dateStr = _selectedDay?.toIso8601String().substring(0, 10) ?? '';
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Xác nhận thông tin',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 20),
        _ConfirmRow(
          icon: Icons.person,
          label: 'Bệnh nhân',
          value: _selectedProfile?.fullName ?? '',
        ),
        _ConfirmRow(
          icon: Icons.medical_services,
          label: 'Bác sĩ',
          value: doctor?.fullName ?? '',
        ),
        if (doctor?.specialty != null)
          _ConfirmRow(
            icon: Icons.category,
            label: 'Chuyên khoa',
            value: doctor!.specialty!.name,
          ),
        _ConfirmRow(
          icon: Icons.calendar_today,
          label: 'Ngày khám',
          value: formatDate(dateStr),
        ),
        _ConfirmRow(
          icon: Icons.schedule,
          label: 'Giờ khám',
          value: formatTime(_selectedSlot?['startTime']?.toString()),
        ),
        _ConfirmRow(
          icon: Icons.payments,
          label: 'Phí khám',
          value: formatCurrency(_slotsInfo?['fee']),
        ),
        if (_reason.isNotEmpty)
          _ConfirmRow(icon: Icons.note, label: 'Lý do', value: _reason),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.blue.shade50,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.blue.shade200),
          ),
          child: const Row(
            children: [
              Icon(Icons.info_outline, color: Colors.blue, size: 18),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Lịch hẹn sẽ chờ xác nhận từ bác sĩ.',
                  style: TextStyle(color: Colors.blue, fontSize: 13),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildBottomBar() {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
        child: Row(
          children: [
            if (_step > 0)
              Expanded(
                child: OutlinedButton(
                  onPressed: _submitting ? null : () => setState(() => _step--),
                  child: const Text('Quay lại'),
                ),
              ),
            if (_step > 0) const SizedBox(width: 12),
            Expanded(
              flex: 2,
              child: _step == 4
                  ? LoadingButton(
                      onPressed: _submit,
                      loading: _submitting,
                      label: 'Xác nhận đặt lịch',
                      icon: Icons.check_circle_outline,
                    )
                  : ElevatedButton(
                      onPressed: _canNext() ? _goNext : null,
                      child: Text(_step == 3 ? 'Xem xác nhận' : 'Tiếp theo'),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  bool _canNext() {
    switch (_step) {
      case 0:
        return _selectedProfile != null;
      case 1:
        return _selectedDay != null;
      case 2:
        return _selectedSlot != null;
      default:
        return true;
    }
  }

  void _goNext() {
    if (_step == 1 && _selectedDay != null && _slots.isEmpty) {
      _loadSlots(_selectedDay!);
    }
    setState(() => _step++);
  }

  String _relationLabel(String r) {
    const m = {
      'self': 'Bản thân',
      'parent': 'Bố/Mẹ',
      'child': 'Con',
      'spouse': 'Vợ/Chồng',
      'other': 'Khác',
    };
    return m[r] ?? r;
  }

  String _genderLabel(String? g) {
    const m = {'male': 'Nam', 'female': 'Nữ', 'other': 'Khác'};
    return m[g] ?? '';
  }
}

class _PendingSlotHold {
  final int id;
  final int doctorId;
  final String date;
  final String startTime;
  final DateTime expiresAt;

  const _PendingSlotHold({
    required this.id,
    required this.doctorId,
    required this.date,
    required this.startTime,
    required this.expiresAt,
  });

  bool matches(int doctorId, String date, String startTime) =>
      this.doctorId == doctorId &&
      this.date == date &&
      this.startTime == startTime;
}

class _StepperBar extends StatelessWidget {
  final int currentStep;
  final int totalSteps;
  const _StepperBar({required this.currentStep, required this.totalSteps});

  @override
  Widget build(BuildContext context) {
    final labels = ['Hồ sơ', 'Ngày', 'Giờ', 'Lý do', 'Xác nhận'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Row(
        children: List.generate(totalSteps * 2 - 1, (i) {
          if (i.isOdd) {
            return Expanded(
              child: Container(
                height: 2,
                color: (i ~/ 2) < currentStep
                    ? AppTheme.primary
                    : Colors.grey.shade200,
              ),
            );
          }
          final step = i ~/ 2;
          final done = step < currentStep;
          final active = step == currentStep;
          return Column(
            children: [
              CircleAvatar(
                radius: 14,
                backgroundColor: done || active
                    ? AppTheme.primary
                    : Colors.grey.shade200,
                child: done
                    ? const Icon(Icons.check, size: 14, color: Colors.white)
                    : Text(
                        '${step + 1}',
                        style: TextStyle(
                          color: active ? Colors.white : Colors.grey,
                          fontSize: 12,
                        ),
                      ),
              ),
              const SizedBox(height: 2),
              Text(
                labels[step],
                style: TextStyle(
                  fontSize: 9,
                  color: active ? AppTheme.primary : Colors.grey,
                ),
              ),
            ],
          );
        }),
      ),
    );
  }
}

class _ConfirmRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  const _ConfirmRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Row(
      children: [
        Icon(icon, size: 20, color: AppTheme.primary),
        const SizedBox(width: 12),
        SizedBox(
          width: 100,
          child: Text(
            label,
            style: const TextStyle(color: Colors.grey, fontSize: 13),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
        ),
      ],
    ),
  );
}
