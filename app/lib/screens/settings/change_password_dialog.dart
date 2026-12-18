import 'package:flutter/material.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';

typedef SubmitChangePassword =
    Future<String?> Function(String currentPassword, String newPassword);

/// Modal dialog enabling signed-in users to change their password from Settings.
class ChangePasswordDialog extends StatefulWidget {
  const ChangePasswordDialog({super.key, this.onSubmit});

  final SubmitChangePassword? onSubmit;

  @override
  State<ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<ChangePasswordDialog> {
  final _formKey = GlobalKey<FormState>();
  final _currentCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  bool _hideCurrent = true;
  bool _hideNew = true;
  bool _hideConfirm = true;
  bool _isSubmitting = false;
  String? _serverError;

  @override
  void dispose() {
    _currentCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  String _mapServerError(BuildContext context, String raw) {
    if (raw == 'WRONG_CURRENT_PASSWORD') {
      return FeatureLabels.text(context, 'currentPasswordIncorrect');
    }
    if (raw == 'SAME_PASSWORD') {
      return FeatureLabels.text(context, 'passwordSameAsCurrent');
    }
    if (raw == 'SESSION_EXPIRED') {
      return FeatureLabels.text(context, 'sessionExpiredRelogin');
    }
    return raw;
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;
    setState(() {
      _isSubmitting = true;
      _serverError = null;
    });

    final submitFn =
        widget.onSubmit ??
        (current, next) => AuthService().changePassword(
          currentPassword: current,
          newPassword: next,
        );
    final err = await submitFn(_currentCtrl.text, _newCtrl.text);
    if (!mounted) return;

    if (err == null) {
      Navigator.of(context).pop(true);
      return;
    }

    setState(() {
      _isSubmitting = false;
      _serverError = _mapServerError(context, err);
    });
  }

  Widget _buildPasswordField({
    required TextEditingController controller,
    required String label,
    required bool obscured,
    required VoidCallback onToggleObscure,
    required String? Function(String?) validator,
  }) {
    return TextFormField(
      controller: controller,
      obscureText: obscured,
      enabled: !_isSubmitting,
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
        suffixIcon: IconButton(
          icon: Icon(obscured ? Icons.visibility : Icons.visibility_off),
          onPressed: onToggleObscure,
        ),
      ),
      validator: validator,
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(FeatureLabels.text(context, 'changePassword')),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildPasswordField(
                controller: _currentCtrl,
                label: FeatureLabels.text(context, 'currentPassword'),
                obscured: _hideCurrent,
                onToggleObscure: () => setState(() => _hideCurrent = !_hideCurrent),
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return FeatureLabels.text(context, 'currentPassword');
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              _buildPasswordField(
                controller: _newCtrl,
                label: FeatureLabels.text(context, 'newPassword'),
                obscured: _hideNew,
                onToggleObscure: () => setState(() => _hideNew = !_hideNew),
                validator: (value) {
                  if (value == null || value.length < 8) {
                    return FeatureLabels.text(context, 'passwordMinLength');
                  }
                  if (value == _currentCtrl.text) {
                    return FeatureLabels.text(context, 'passwordSameAsCurrent');
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              _buildPasswordField(
                controller: _confirmCtrl,
                label: FeatureLabels.text(context, 'confirmNewPassword'),
                obscured: _hideConfirm,
                onToggleObscure: () => setState(() => _hideConfirm = !_hideConfirm),
                validator: (value) {
                  if (value != _newCtrl.text) {
                    return FeatureLabels.text(context, 'passwordMismatch');
                  }
                  return null;
                },
              ),
              if (_serverError != null) ...[
                const SizedBox(height: 12),
                Text(
                  _serverError!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isSubmitting ? null : () => Navigator.of(context).pop(false),
          child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
        ),
        FilledButton(
          onPressed: _isSubmitting ? null : _submit,
          child: _isSubmitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Text(FeatureLabels.text(context, 'changePassword')),
        ),
      ],
    );
  }
}
