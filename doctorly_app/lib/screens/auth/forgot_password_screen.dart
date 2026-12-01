import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../providers/auth_provider.dart';
import '../../services/auth_service.dart';
import '../../widgets/app_text_field.dart';
import '../../widgets/loading_button.dart';

// Màn quên mật khẩu gồm 2 bước:
// Bước 1: nhập email → gửi OTP
// Bước 2: nhập OTP + mật khẩu mới → đặt lại
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _emailCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  int _step = 1; // 1 = nhập email, 2 = nhập OTP + mật khẩu mới
  bool _loading = false;
  String? _error;
  String? _success;
  bool _obscure = true;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _otpCtrl.dispose();
    _passCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendOtp() async {
    if (_emailCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Vui lòng nhập email');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ref
          .read(authServiceProvider)
          .forgotPassword(_emailCtrl.text.trim());
      setState(() {
        _step = 2;
        _success = 'Nếu email tồn tại, mã OTP đã được gửi (hạn 10 phút)';
      });
    } on DioException catch (e) {
      setState(() => _error = parseDioError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resetPassword() async {
    if (_otpCtrl.text.length != 6) {
      setState(() => _error = 'OTP gồm 6 chữ số');
      return;
    }
    if (_passCtrl.text.length < 6) {
      setState(() => _error = 'Mật khẩu tối thiểu 6 ký tự');
      return;
    }
    if (_passCtrl.text != _confirmCtrl.text) {
      setState(() => _error = 'Mật khẩu không khớp');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ref
          .read(authServiceProvider)
          .resetPassword(
            email: _emailCtrl.text.trim(),
            otp: _otpCtrl.text,
            newPassword: _passCtrl.text,
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Đặt lại mật khẩu thành công! Vui lòng đăng nhập.'),
          ),
        );
        context.go('/login');
      }
    } on DioException catch (e) {
      setState(() => _error = parseDioError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Quên mật khẩu')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Stepper indicator
            Row(
              children: [
                _StepDot(active: true, label: 'Email'),
                Expanded(
                  child: Divider(
                    color: _step >= 2
                        ? theme.colorScheme.primary
                        : Colors.grey.shade300,
                    thickness: 2,
                  ),
                ),
                _StepDot(active: _step >= 2, label: 'OTP'),
              ],
            ),
            const SizedBox(height: 32),

            if (_error != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: theme.colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  _error!,
                  style: TextStyle(color: theme.colorScheme.onErrorContainer),
                ),
              ),
              const SizedBox(height: 16),
            ],
            if (_success != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.green.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.green.shade200),
                ),
                child: Text(
                  _success!,
                  style: const TextStyle(color: Colors.green),
                ),
              ),
              const SizedBox(height: 16),
            ],

            if (_step == 1) ...[
              const Text(
                'Nhập email tài khoản để nhận mã OTP',
                style: TextStyle(color: Colors.grey),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _emailCtrl,
                label: 'Email',
                keyboardType: TextInputType.emailAddress,
              ),
              const SizedBox(height: 24),
              LoadingButton(
                onPressed: _sendOtp,
                loading: _loading,
                label: 'Gửi mã OTP',
              ),
            ] else ...[
              AppTextField(
                controller: _otpCtrl,
                label: 'Mã OTP (6 số)',
                keyboardType: TextInputType.number,
                maxLength: 6,
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _passCtrl,
                label: 'Mật khẩu mới',
                obscureText: _obscure,
                suffixIcon: IconButton(
                  icon: Icon(
                    _obscure ? Icons.visibility_off : Icons.visibility,
                  ),
                  onPressed: () => setState(() => _obscure = !_obscure),
                ),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _confirmCtrl,
                label: 'Xác nhận mật khẩu mới',
                obscureText: _obscure,
              ),
              const SizedBox(height: 24),
              LoadingButton(
                onPressed: _resetPassword,
                loading: _loading,
                label: 'Đặt lại mật khẩu',
              ),
              const SizedBox(height: 12),
              TextButton(
                onPressed: () => setState(() {
                  _step = 1;
                  _error = null;
                  _success = null;
                }),
                child: const Text('← Gửi lại OTP'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StepDot extends StatelessWidget {
  final bool active;
  final String label;
  const _StepDot({required this.active, required this.label});

  @override
  Widget build(BuildContext context) {
    final color = active
        ? Theme.of(context).colorScheme.primary
        : Colors.grey.shade300;
    return Column(
      children: [
        CircleAvatar(
          radius: 16,
          backgroundColor: color,
          child: Icon(Icons.check, color: Colors.white, size: 16),
        ),
        const SizedBox(height: 4),
        Text(label, style: TextStyle(fontSize: 11, color: color)),
      ],
    );
  }
}
