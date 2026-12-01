import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/auth_provider.dart';
import '../../services/auth_service.dart';
import '../../widgets/app_text_field.dart';
import '../../widgets/loading_button.dart';
import '../../core/formatters.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  // ─── Chỉnh sửa thông tin ─────────────────────
  Future<void> _openEditProfile() async {
    final user = ref.read(authProvider).user;
    if (user == null) return;

    final fullNameCtrl = TextEditingController(text: user.fullName);
    final phoneCtrl = TextEditingController(text: user.phone ?? '');
    final addressCtrl = TextEditingController(text: user.address ?? '');
    final avatarUrlCtrl = TextEditingController(text: user.avatarUrl ?? '');
    String? gender = user.gender;
    String? dateOfBirth = user.dateOfBirth;
    final formKey = GlobalKey<FormState>();
    bool saving = false;
    String? errorMsg;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => Padding(
          padding: EdgeInsets.only(
            left: 20, right: 20, top: 20,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Chỉnh sửa thông tin', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                      IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.pop(ctx)),
                    ],
                  ),
                  const SizedBox(height: 12),

                  if (errorMsg != null) ...[
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
                      child: Text(errorMsg!, style: TextStyle(color: Colors.red.shade700)),
                    ),
                    const SizedBox(height: 10),
                  ],

                  AppTextField(
                    controller: fullNameCtrl,
                    label: 'Họ và tên',
                    validator: (v) => (v?.trim().isEmpty ?? true) ? 'Vui lòng nhập tên' : null,
                  ),
                  const SizedBox(height: 12),
                  AppTextField(controller: phoneCtrl, label: 'Số điện thoại', keyboardType: TextInputType.phone),
                  const SizedBox(height: 12),

                  // Giới tính
                  DropdownButtonFormField<String>(
                    value: gender,
                    decoration: const InputDecoration(labelText: 'Giới tính', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'male', child: Text('Nam')),
                      DropdownMenuItem(value: 'female', child: Text('Nữ')),
                      DropdownMenuItem(value: 'other', child: Text('Khác')),
                    ],
                    onChanged: (v) => setModal(() => gender = v),
                  ),
                  const SizedBox(height: 12),

                  // Ngày sinh
                  InkWell(
                    onTap: () async {
                      final picked = await showDatePicker(
                        context: ctx,
                        initialDate: dateOfBirth != null ? DateTime.tryParse(dateOfBirth!) ?? DateTime(1990) : DateTime(1990),
                        firstDate: DateTime(1920),
                        lastDate: DateTime.now(),
                      );
                      if (picked != null) {
                        setModal(() => dateOfBirth = '${picked.year}-${picked.month.toString().padLeft(2,'0')}-${picked.day.toString().padLeft(2,'0')}');
                      }
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'Ngày sinh', border: OutlineInputBorder()),
                      child: Row(
                        children: [
                          Text(dateOfBirth != null ? formatDate(dateOfBirth!) : 'Chọn ngày sinh'),
                          const Spacer(),
                          const Icon(Icons.calendar_today, size: 18, color: Colors.grey),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),

                  AppTextField(controller: addressCtrl, label: 'Địa chỉ'),
                  const SizedBox(height: 12),
                  AppTextField(controller: avatarUrlCtrl, label: 'URL ảnh đại diện', keyboardType: TextInputType.url),
                  const SizedBox(height: 20),

                  LoadingButton(
                    loading: saving,
                    label: 'Lưu thay đổi',
                    onPressed: () async {
                      if (!formKey.currentState!.validate()) return;
                      setModal(() { saving = true; errorMsg = null; });
                      try {
                        final data = {
                          'fullName': fullNameCtrl.text.trim(),
                          if (phoneCtrl.text.trim().isNotEmpty) 'phone': phoneCtrl.text.trim(),
                          if (gender != null) 'gender': gender,
                          if (dateOfBirth != null) 'dateOfBirth': dateOfBirth,
                          if (addressCtrl.text.trim().isNotEmpty) 'address': addressCtrl.text.trim(),
                          if (avatarUrlCtrl.text.trim().isNotEmpty) 'avatarUrl': avatarUrlCtrl.text.trim(),
                        };
                        final updated = await AuthService().updateProfile(data);
                        // Cập nhật auth state
                        ref.read(authProvider.notifier).refreshMe();
                        if (ctx.mounted) {
                          Navigator.pop(ctx);
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Đã cập nhật thông tin')),
                          );
                        }
                        // Dùng updated để tránh unused variable warning
                        debugPrint('Updated: ${updated.fullName}');
                      } catch (e) {
                        setModal(() {
                          saving = false;
                          errorMsg = e.toString().replaceAll('Exception: ', '');
                        });
                      }
                    },
                  ),
                  const SizedBox(height: 8),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  // ─── Đổi mật khẩu ───────────────────────────
  Future<void> _openChangePassword() async {
    final oldCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    bool saving = false;
    String? errorMsg;
    bool showOld = false;
    bool showNew = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => Padding(
          padding: EdgeInsets.only(
            left: 20, right: 20, top: 20,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Đổi mật khẩu', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                      IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.pop(ctx)),
                    ],
                  ),
                  const SizedBox(height: 12),

                  if (errorMsg != null) ...[
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
                      child: Text(errorMsg!, style: TextStyle(color: Colors.red.shade700)),
                    ),
                    const SizedBox(height: 10),
                  ],

                  // Mật khẩu cũ
                  AppTextField(
                    controller: oldCtrl,
                    label: 'Mật khẩu hiện tại',
                    obscureText: !showOld,
                    suffixIcon: IconButton(
                      icon: Icon(showOld ? Icons.visibility_off : Icons.visibility),
                      onPressed: () => setModal(() => showOld = !showOld),
                    ),
                    validator: (v) => (v?.isEmpty ?? true) ? 'Vui lòng nhập mật khẩu hiện tại' : null,
                  ),
                  const SizedBox(height: 12),

                  // Mật khẩu mới
                  AppTextField(
                    controller: newCtrl,
                    label: 'Mật khẩu mới (tối thiểu 6 ký tự)',
                    obscureText: !showNew,
                    suffixIcon: IconButton(
                      icon: Icon(showNew ? Icons.visibility_off : Icons.visibility),
                      onPressed: () => setModal(() => showNew = !showNew),
                    ),
                    validator: (v) {
                      if (v == null || v.isEmpty) return 'Vui lòng nhập mật khẩu mới';
                      if (v.length < 6) return 'Mật khẩu tối thiểu 6 ký tự';
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),

                  // Xác nhận mật khẩu mới
                  AppTextField(
                    controller: confirmCtrl,
                    label: 'Xác nhận mật khẩu mới',
                    obscureText: !showNew,
                    validator: (v) => v != newCtrl.text ? 'Mật khẩu xác nhận không khớp' : null,
                  ),
                  const SizedBox(height: 20),

                  LoadingButton(
                    loading: saving,
                    label: 'Đổi mật khẩu',
                    onPressed: () async {
                      if (!formKey.currentState!.validate()) return;
                      setModal(() { saving = true; errorMsg = null; });
                      try {
                        await AuthService().changePassword(
                          oldPassword: oldCtrl.text,
                          newPassword: newCtrl.text,
                        );
                        if (ctx.mounted) {
                          Navigator.pop(ctx);
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Đổi mật khẩu thành công')),
                          );
                        }
                      } catch (e) {
                        setModal(() {
                          saving = false;
                          errorMsg = e.toString().replaceAll('Exception: ', '');
                        });
                      }
                    },
                  ),
                  const SizedBox(height: 8),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  // ─── Đăng xuất ──────────────────────────────
  Future<void> _logout() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Đăng xuất'),
        content: const Text('Bạn có chắc chắn muốn đăng xuất không?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Hủy')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Đăng xuất')),
        ],
      ),
    );
    if (confirm == true) {
      await ref.read(authProvider.notifier).logout();
      if (mounted) context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final theme = Theme.of(context);

    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Hồ sơ')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    final genderLabel = {
      'male': 'Nam',
      'female': 'Nữ',
      'other': 'Khác',
    }[user.gender] ?? '—';

    return Scaffold(
      appBar: AppBar(title: const Text('Hồ sơ cá nhân')),
      body: ListView(
        children: [
          // ─ Header ảnh đại diện + tên ─
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 28),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [theme.colorScheme.primary, theme.colorScheme.primaryContainer],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            child: Column(
              children: [
                // Avatar
                CircleAvatar(
                  radius: 44,
                  backgroundColor: Colors.white,
                  backgroundImage: (user.avatarUrl != null && user.avatarUrl!.isNotEmpty)
                      ? NetworkImage(user.avatarUrl!)
                      : null,
                  child: (user.avatarUrl == null || user.avatarUrl!.isEmpty)
                      ? Text(
                          user.fullName.isNotEmpty ? user.fullName[0].toUpperCase() : '?',
                          style: TextStyle(fontSize: 36, color: theme.colorScheme.primary, fontWeight: FontWeight.bold),
                        )
                      : null,
                ),
                const SizedBox(height: 10),
                Text(user.fullName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Colors.white)),
                const SizedBox(height: 4),
                Text(user.email, style: const TextStyle(color: Colors.white70, fontSize: 13)),
              ],
            ),
          ),

          // ─ Thông tin cá nhân ─
          const _SectionHeader('Thông tin cá nhân'),
          _InfoTile(icon: Icons.phone_outlined, label: 'Số điện thoại', value: user.phone ?? '—'),
          _InfoTile(icon: Icons.wc_outlined, label: 'Giới tính', value: genderLabel),
          _InfoTile(
            icon: Icons.cake_outlined,
            label: 'Ngày sinh',
            value: user.dateOfBirth != null ? formatDate(user.dateOfBirth!) : '—',
          ),
          _InfoTile(icon: Icons.location_on_outlined, label: 'Địa chỉ', value: user.address ?? '—'),

          const Divider(),

          // ─ Hành động ─
          const _SectionHeader('Tài khoản'),
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('Chỉnh sửa thông tin'),
            trailing: const Icon(Icons.chevron_right),
            onTap: _openEditProfile,
          ),
          ListTile(
            leading: const Icon(Icons.lock_outline),
            title: const Text('Đổi mật khẩu'),
            trailing: const Icon(Icons.chevron_right),
            onTap: _openChangePassword,
          ),

          const Divider(),
          const _SectionHeader('Khác'),

          ListTile(
            leading: const Icon(Icons.family_restroom),
            title: const Text('Quản lý hồ sơ người thân'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/profiles'),
          ),
          ListTile(
            leading: const Icon(Icons.notifications_outlined),
            title: const Text('Thông báo'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/notifications'),
          ),

          const Divider(),

          ListTile(
            leading: const Icon(Icons.logout, color: Colors.red),
            title: const Text('Đăng xuất', style: TextStyle(color: Colors.red)),
            onTap: _logout,
          ),
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}

// ─── Widget phụ ───────────────────────────────
class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader(this.title);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
        child: Text(
          title,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: Theme.of(context).colorScheme.primary,
            letterSpacing: 0.5,
          ),
        ),
      );
}

class _InfoTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  const _InfoTile({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) => ListTile(
        leading: Icon(icon, size: 20, color: Colors.grey),
        title: Text(label, style: const TextStyle(fontSize: 12, color: Colors.grey)),
        subtitle: Text(value, style: const TextStyle(fontSize: 15)),
        dense: true,
      );
}
