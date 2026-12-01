import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/specialty_model.dart';
import '../models/doctor_model.dart';
import '../services/public_service.dart';

final publicServiceProvider = Provider((_) => PublicService());

// ─── Specialties ─────────────────────────────
final specialtiesProvider = FutureProvider<List<SpecialtyModel>>((ref) {
  return ref.watch(publicServiceProvider).getSpecialties();
});

// ─── Danh sách bác sĩ (có filter) ───────────
class DoctorFilter {
  final int? specialtyId;
  final String search;
  final String? district;
  final double? minFee;
  final double? maxFee;
  final double? minRating;
  final String sort;
  final int page;

  const DoctorFilter({
    this.specialtyId,
    this.search = '',
    this.district,
    this.minFee,
    this.maxFee,
    this.minRating,
    this.sort = 'rating',
    this.page = 1,
  });

  DoctorFilter copyWith({
    int? specialtyId,
    String? search,
    String? district,
    double? minFee,
    double? maxFee,
    double? minRating,
    String? sort,
    int? page,
    bool clearSpecialty = false,
    bool clearDistrict = false,
    bool clearMinFee = false,
    bool clearMaxFee = false,
    bool clearMinRating = false,
  }) =>
      DoctorFilter(
        specialtyId: clearSpecialty ? null : (specialtyId ?? this.specialtyId),
        search: search ?? this.search,
        district: clearDistrict ? null : (district ?? this.district),
        minFee: clearMinFee ? null : (minFee ?? this.minFee),
        maxFee: clearMaxFee ? null : (maxFee ?? this.maxFee),
        minRating: clearMinRating ? null : (minRating ?? this.minRating),
        sort: sort ?? this.sort,
        page: page ?? this.page,
      );
}

// State cho màn danh sách bác sĩ
class DoctorListState {
  final List<DoctorModel> items;
  final int total;
  final int page;
  final bool isLoading;
  final String? error;
  final DoctorFilter filter;

  const DoctorListState({
    this.items = const [],
    this.total = 0,
    this.page = 1,
    this.isLoading = false,
    this.error,
    this.filter = const DoctorFilter(),
  });

  bool get hasMore => items.length < total;

  DoctorListState copyWith({
    List<DoctorModel>? items,
    int? total,
    int? page,
    bool? isLoading,
    String? error,
    DoctorFilter? filter,
    bool clearError = false,
  }) =>
      DoctorListState(
        items: items ?? this.items,
        total: total ?? this.total,
        page: page ?? this.page,
        isLoading: isLoading ?? this.isLoading,
        error: clearError ? null : (error ?? this.error),
        filter: filter ?? this.filter,
      );
}

class DoctorListNotifier extends StateNotifier<DoctorListState> {
  final PublicService _service;

  DoctorListNotifier(this._service) : super(const DoctorListState());

  Future<void> load({bool reset = false}) async {
    if (state.isLoading) return;
    final filter = reset ? state.filter.copyWith(page: 1) : state.filter;
    state = state.copyWith(isLoading: true, clearError: true, filter: filter);

    try {
      final result = await _service.getDoctors(
        specialtyId: filter.specialtyId,
        search: filter.search,
        district: filter.district,
        minFee: filter.minFee,
        maxFee: filter.maxFee,
        minRating: filter.minRating,
        sort: filter.sort,
        page: filter.page,
      );
      final newItems = result['items'] as List<DoctorModel>;
      state = state.copyWith(
        items: reset ? newItems : [...state.items, ...newItems],
        total: result['total'] as int,
        page: filter.page,
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  void applyFilter(DoctorFilter filter) {
    state = state.copyWith(filter: filter.copyWith(page: 1), items: []);
    load(reset: true);
  }

  Future<void> loadMore() async {
    if (!state.hasMore || state.isLoading) return;
    state = state.copyWith(filter: state.filter.copyWith(page: state.page + 1));
    await load();
  }

  Future<void> refresh() async {
    state = state.copyWith(items: [], page: 1, filter: state.filter.copyWith(page: 1));
    await load(reset: true);
  }
}

final doctorListProvider = StateNotifierProvider<DoctorListNotifier, DoctorListState>(
  (ref) => DoctorListNotifier(ref.read(publicServiceProvider)),
);

// ─── Chi tiết bác sĩ ─────────────────────────
final doctorDetailProvider = FutureProvider.family<DoctorModel, int>((ref, id) {
  return ref.watch(publicServiceProvider).getDoctorDetail(id);
});

// ─── So sánh bác sĩ: danh sách id đang chọn ─
final compareIdsProvider = StateProvider<List<int>>((_) => []);

final compareDoctorsProvider = FutureProvider<List<DoctorModel>>((ref) {
  final ids = ref.watch(compareIdsProvider);
  if (ids.isEmpty) return Future.value([]);
  return ref.watch(publicServiceProvider).compareDoctors(ids);
});
