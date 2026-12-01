import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/appointment_model.dart';
import '../models/patient_profile_model.dart';
import '../services/appointment_service.dart';

final appointmentServiceProvider = Provider((_) => AppointmentService());
final profileServiceProvider = Provider((_) => ProfileService());

// ─── Danh sách lịch hẹn ──────────────────────
class AppointmentListState {
  final List<AppointmentModel> items;
  final int total;
  final bool isLoading;
  final String? error;

  const AppointmentListState({
    this.items = const [],
    this.total = 0,
    this.isLoading = false,
    this.error,
  });

  AppointmentListState copyWith({
    List<AppointmentModel>? items,
    int? total,
    bool? isLoading,
    String? error,
    bool clearError = false,
  }) =>
      AppointmentListState(
        items: items ?? this.items,
        total: total ?? this.total,
        isLoading: isLoading ?? this.isLoading,
        error: clearError ? null : (error ?? this.error),
      );
}

class AppointmentListNotifier extends StateNotifier<AppointmentListState> {
  final AppointmentService _service;

  AppointmentListNotifier(this._service) : super(const AppointmentListState());

  Future<void> load({String? status, String? from, String? to, int page = 1}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final result = await _service.getMyAppointments(
          status: status, from: from, to: to, page: page);
      state = state.copyWith(
        items: result['items'] as List<AppointmentModel>,
        total: result['total'] as int,
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  Future<void> cancel(int id, {String? reason}) async {
    await _service.cancelAppointment(id, reason: reason);
    // Xóa item khỏi danh sách và cập nhật lại
    final updated = state.items.map((a) {
      if (a.id == id) {
        return AppointmentModel.fromJson({
          ...a.toJson(),
          'status': 'cancelled',
          'cancelReason': reason,
          'activeSlotKey': null,
        });
      }
      return a;
    }).toList();
    state = state.copyWith(items: updated);
  }
}

final appointmentListProvider =
    StateNotifierProvider<AppointmentListNotifier, AppointmentListState>(
  (ref) => AppointmentListNotifier(ref.read(appointmentServiceProvider)),
);

// ─── Hồ sơ người thân ────────────────────────
class ProfileListNotifier extends StateNotifier<AsyncValue<List<PatientProfileModel>>> {
  final ProfileService _service;

  ProfileListNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> load() async {
    state = const AsyncValue.loading();
    try {
      final profiles = await _service.getProfiles();
      state = AsyncValue.data(profiles);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> create(Map<String, dynamic> data) async {
    await _service.createProfile(data);
    await load();
  }

  Future<void> update(int id, Map<String, dynamic> data) async {
    await _service.updateProfile(id, data);
    await load();
  }

  Future<void> delete(int id) async {
    await _service.deleteProfile(id);
    await load();
  }
}

final profileListProvider =
    StateNotifierProvider<ProfileListNotifier, AsyncValue<List<PatientProfileModel>>>(
  (ref) => ProfileListNotifier(ref.read(profileServiceProvider)),
);
