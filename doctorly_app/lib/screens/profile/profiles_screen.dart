import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/appointment_provider.dart';
import '../../core/constants.dart';
import '../../widgets/states.dart';
import '../../widgets/app_text_field.dart';
import '../../widgets/loading_button.dart';
import '../../models/patient_profile_model.dart';

class ProfilesScreen extends ConsumerStatefulWidget {
  const ProfilesScreen({super.key});

  @override
  ConsumerState<ProfilesScreen> createState() => _ProfilesScreenState();
}

class _ProfilesScreenState extends ConsumerState<ProfilesScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(profileListProvider.notifier).load());
  }

  @override
  Widget build(BuildContext context) {
    final profilesAsync = ref.watch(profileListProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Hồ sơ người thân')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showForm(context),
        icon: const Icon(Icons.add),
        label: const Text('Thêm hồ sơ'),
      ),
      body: profilesAsync.when(
        loading: () => const FullScreenLoader(),
        error: (e, _) => ErrorState(message: e.toString(), onRetry: () => ref.read(profileListProvider.notifier).load()),
        data: (profiles) => profiles.isEmpty
            ? const EmptyState(message: 'Chưa có hồ sơ nào\nNhấn + để thêm hồ sơ người thân', icon: Icons.family_restroom)
            : RefreshIndicator(
                onRefresh: () => ref.read(profileListProvider.notifier).load(),
                child: ListView.builder(
                  itemCount: profiles.length,
                  itemBuilder: (ctx, i) => _ProfileTile(
                    profile: profiles[i],
                    onEdit: () => _showForm(context, profile: profiles[i]),
                    onDelete: () => _confirmDelete(profiles[i]),
                  ),
                ),
              ),
      ),
    );
  }

  Future<void> _confirmDelete(PatientProfileModel profile) async {
    if (profile.relationship == 'self') {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Không thể xóa hồ sơ bản thân')));
      return;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Xóa hồ sơ'),
        content: Text('Bạn có chắc muốn xóa hồ sơ "${profile.fullName}"?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Hủy')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Xóa')),
        ],
      ),
    );
    if (ok == true) {
      await ref.read(profileListProvider.notifier).delete(profile.id);
    }
  }

  Future<void> _showForm(BuildContext context, {PatientProfileModel? profile}) async {
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _ProfileForm(profile: profile),
    );
  }
}

class _ProfileTile extends StatelessWidget {
  final PatientProfileModel profile;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  const _ProfileTile({required this.profile, required this.onEdit, required this.onDelete});

  @override
  Widget build(BuildContext context) {
    final relationLabel = AppConstants.relationshipLabel[profile.relationship] ?? profile.relationship;
    final genderLabel = AppConstants.genderLabel[profile.gender] ?? '';

    return Card(
      child: ListTile(
        leading: CircleAvatar(
          child: Text(profile.fullName.substring(0, 1).toUpperCase()),
        ),
        title: Row(
          children: [
            Text(profile.fullName, style: const TextStyle(fontWeight: FontWeight.bold)),
            if (profile.isDefault) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(color: Colors.blue.shade100, borderRadius: BorderRadius.circular(10)),
                child: const Text('Mặc định', style: TextStyle(fontSize: 10, color: Colors.blue)),
              ),
            ],
          ],
        ),
        subtitle: Text('$relationLabel • $genderLabel'),
        trailing: profile.relationship == 'self'
            ? null
            : PopupMenuButton<String>(
                onSelected: (v) => v == 'edit' ? onEdit() : onDelete(),
                itemBuilder: (_) => const [
                  PopupMenuItem(value: 'edit', child: Text('Chỉnh sửa')),
                  PopupMenuItem(value: 'delete', child: Text('Xóa', style: TextStyle(color: Colors.red))),
                ],
              ),
        onTap: profile.relationship == 'self' ? onEdit : null,
      ),
    );
  }
}

class _ProfileForm extends ConsumerStatefulWidget {
  final PatientProfileModel? profile;
  const _ProfileForm({this.profile});

  @override
  ConsumerState<_ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends ConsumerState<_ProfileForm> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String _relationship = 'parent';
  String? _gender;
  DateTime? _dob;
  bool _isDefault = false;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    if (widget.profile != null) {
      final p = widget.profile!;
      _nameCtrl.text = p.fullName;
      _phoneCtrl.text = p.phone ?? '';
      _relationship = p.relationship;
      _gender = p.gender;
      _isDefault = p.isDefault;
      if (p.dateOfBirth != null) _dob = DateTime.tryParse(p.dateOfBirth!);
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_nameCtrl.text.trim().isEmpty) return;
    setState(() => _loading = true);
    final data = {
      'fullName': _nameCtrl.text.trim(),
      'relationship': _relationship,
      if (_gender != null) 'gender': _gender,
      if (_dob != null) 'dateOfBirth': _dob!.toIso8601String().substring(0, 10),
      if (_phoneCtrl.text.isNotEmpty) 'phone': _phoneCtrl.text.trim(),
      'isDefault': _isDefault,
    };
    try {
      if (widget.profile != null) {
        await ref.read(profileListProvider.notifier).update(widget.profile!.id, data);
      } else {
        await ref.read(profileListProvider.notifier).create(data);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()), backgroundColor: Colors.red));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 20),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.profile == null ? 'Thêm hồ sơ người thân' : 'Chỉnh sửa hồ sơ',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 16),
            AppTextField(controller: _nameCtrl, label: 'Họ và tên *', validator: (v) => null),
            const SizedBox(height: 12),
            if (widget.profile?.relationship != 'self') ...[
              const Text('Mối quan hệ', style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                children: AppConstants.relationshipLabel.entries
                    .where((e) => e.key != 'self')
                    .map((e) => ChoiceChip(
                          label: Text(e.value),
                          selected: _relationship == e.key,
                          onSelected: (_) => setState(() => _relationship = e.key),
                        ))
                    .toList(),
              ),
              const SizedBox(height: 12),
            ],
            const Text('Giới tính', style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              children: AppConstants.genderLabel.entries.map((e) => ChoiceChip(
                    label: Text(e.value),
                    selected: _gender == e.key,
                    onSelected: (_) => setState(() => _gender = e.key),
                  )).toList(),
            ),
            const SizedBox(height: 12),
            AppTextField(controller: _phoneCtrl, label: 'Số điện thoại', keyboardType: TextInputType.phone),
            const SizedBox(height: 12),
            Row(
              children: [
                const Text('Đặt làm mặc định'),
                const Spacer(),
                Switch(value: _isDefault, onChanged: (v) => setState(() => _isDefault = v)),
              ],
            ),
            const SizedBox(height: 16),
            LoadingButton(onPressed: _submit, loading: _loading, label: widget.profile == null ? 'Thêm hồ sơ' : 'Lưu thay đổi'),
          ],
        ),
      ),
    );
  }
}
