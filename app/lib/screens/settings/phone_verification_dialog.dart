import 'package:firebase_auth/firebase_auth.dart' hide AuthProvider;
import 'package:flutter/material.dart';
import 'package:intl_phone_field/intl_phone_field.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/phone_number_format.dart';
import 'package:provider/provider.dart';

typedef RequestPhoneCodeFn = Future<void> Function({
  required String e164PhoneNumber,
  required void Function(String verificationId) onCodeSent,
  required Future<void> Function(PhoneAuthCredential credential) onAutoVerified,
  required void Function(String errorMessage) onError,
});

typedef ExchangePhoneCredentialFn = Future<String?> Function({
  PhoneAuthCredential? credential,
  String? verificationId,
  String? smsCode,
});

typedef SubmitVerifiedPhoneTokenFn = Future<String?> Function(String idToken);

/// Modal dialog allowing users who signed up without a phone number to verify
/// and bind a phone number via Firebase SMS authentication.
class PhoneVerificationDialog extends StatefulWidget {
  const PhoneVerificationDialog({
    super.key,
    this.initialCountryCode,
    this.onRequestCode,
    this.onExchangeCredential,
    this.onSubmitIdToken,
  });

  final String? initialCountryCode;
  final RequestPhoneCodeFn? onRequestCode;
  final ExchangePhoneCredentialFn? onExchangeCredential;
  final SubmitVerifiedPhoneTokenFn? onSubmitIdToken;

  @override
  State<PhoneVerificationDialog> createState() =>
      _PhoneVerificationDialogState();
}

class _PhoneVerificationDialogState extends State<PhoneVerificationDialog> {
  final _phoneCtrl = TextEditingController();
  final _smsCodeCtrl = TextEditingController();
  final _codeFormKey = GlobalKey<FormState>();

  String _e164Phone = '';
  String? _verificationId;
  bool _isBusy = false;
  String? _statusMessage;
  String? _errorMessage;

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _smsCodeCtrl.dispose();
    super.dispose();
  }

  String _mapSubmitError(BuildContext context, String raw) {
    if (raw == 'PHONE_ALREADY_REGISTERED') {
      return FeatureLabels.text(context, 'phoneAlreadyRegistered');
    }
    return raw;
  }

  Future<void> _requestCode() async {
    if (_isBusy) return;
    if (_e164Phone.isEmpty) {
      setState(() {
        _errorMessage = AppLocalizations.of(context)?.phoneNumber ?? 'Phone';
      });
      return;
    }

    setState(() {
      _isBusy = true;
      _errorMessage = null;
      _statusMessage = null;
    });

    final requestFn = widget.onRequestCode ?? _defaultRequestCode;
    await requestFn(
      e164PhoneNumber: _e164Phone,
      onCodeSent: (verificationId) {
        if (!mounted) return;
        setState(() {
          _isBusy = false;
          _verificationId = verificationId;
          _statusMessage = AppLocalizations.of(context)?.enterCodeSentToPhone;
        });
      },
      onAutoVerified: (credential) async {
        if (!mounted) return;
        if (credential.smsCode != null) {
          _smsCodeCtrl.text = credential.smsCode!;
        }
        await _verifyCode(credential: credential);
      },
      onError: (message) {
        if (!mounted) return;
        setState(() {
          _isBusy = false;
          _errorMessage = message;
        });
      },
    );
  }

  Future<void> _defaultRequestCode({
    required String e164PhoneNumber,
    required void Function(String verificationId) onCodeSent,
    required Future<void> Function(PhoneAuthCredential credential) onAutoVerified,
    required void Function(String errorMessage) onError,
  }) async {
    try {
      await FirebaseAuth.instance.verifyPhoneNumber(
        phoneNumber: e164PhoneNumber,
        timeout: const Duration(seconds: 60),
        verificationCompleted: onAutoVerified,
        verificationFailed: (FirebaseAuthException error) {
          onError(
            firebasePhoneErrorMessage(
              error,
              context: mounted ? context : null,
            ),
          );
        },
        codeSent: (String verificationId, int? resendToken) {
          onCodeSent(verificationId);
        },
        codeAutoRetrievalTimeout: (_) {},
      );
    } on FirebaseAuthException catch (error) {
      onError(
        firebasePhoneErrorMessage(
          error,
          context: mounted ? context : null,
        ),
      );
    } catch (error) {
      onError(error.toString());
    }
  }

  Future<String?> _defaultExchangeCredential({
    PhoneAuthCredential? credential,
    String? verificationId,
    String? smsCode,
  }) async {
    final authCredential =
        credential ??
        PhoneAuthProvider.credential(
          verificationId: verificationId!,
          smsCode: smsCode!,
        );
    final userCredential =
        await FirebaseAuth.instance.signInWithCredential(authCredential);
    return userCredential.user?.getIdToken(true);
  }

  Future<void> _verifyCode({PhoneAuthCredential? credential}) async {
    if (credential == null && !_codeFormKey.currentState!.validate()) return;
    if (credential == null && _verificationId == null) return;

    setState(() {
      _isBusy = true;
      _errorMessage = null;
    });

    try {
      final exchangeFn =
          widget.onExchangeCredential ?? _defaultExchangeCredential;
      final idToken = await exchangeFn(
        credential: credential,
        verificationId: _verificationId,
        smsCode: _smsCodeCtrl.text.trim(),
      );
      if (idToken == null || idToken.isEmpty) {
        throw StateError('Missing verified Firebase ID token');
      }

      if (!mounted) return;
      final submitFn =
          widget.onSubmitIdToken ??
          (token) => context.read<AuthProvider>().registerVerifiedPhone(token);
      final err = await submitFn(idToken);
      if (!mounted) return;

      if (err == null) {
        Navigator.of(context).pop(true);
      } else {
        setState(() {
          _isBusy = false;
          _errorMessage = _mapSubmitError(context, err);
        });
      }
    } on FirebaseAuthException catch (error) {
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _errorMessage = firebasePhoneErrorMessage(error, context: context);
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _errorMessage = error.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;

    return AlertDialog(
      title: Text(FeatureLabels.text(context, 'registerPhoneTitle')),
      content: SingleChildScrollView(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 340),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                FeatureLabels.text(context, 'registerPhoneSubtitle'),
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 16),
              IntlPhoneField(
                controller: _phoneCtrl,
                enabled: !_isBusy,
                initialCountryCode:
                    widget.initialCountryCode ?? defaultPhoneCountryIsoCode(),
                decoration: InputDecoration(
                  labelText: l10n?.phoneNumber ?? 'Phone Number',
                  border: const OutlineInputBorder(),
                ),
                onChanged: (phone) {
                  _e164Phone = toFirebaseE164Phone(
                    countryCode: phone.countryCode,
                    nationalNumber: phone.number,
                  );
                },
                onCountryChanged: (country) {
                  final digits = _phoneCtrl.text.replaceAll(RegExp(r'\D'), '');
                  _e164Phone = digits.isEmpty
                      ? ''
                      : toFirebaseE164Phone(
                          countryCode: '+${country.fullCountryCode}',
                          nationalNumber: digits,
                        );
                },
              ),
              const SizedBox(height: 8),
              FilledButton.tonal(
                key: const ValueKey('settings-send-phone-code-btn'),
                onPressed: _isBusy ? null : _requestCode,
                child: Text(
                  l10n?.sendVerificationCode ?? 'Send Verification Code',
                ),
              ),
              if (_statusMessage != null) ...[
                const SizedBox(height: 10),
                Text(
                  _statusMessage!,
                  style: TextStyle(color: colorScheme.primary, fontSize: 13),
                ),
              ],
              if (_verificationId != null) ...[
                const SizedBox(height: 14),
                Form(
                  key: _codeFormKey,
                  child: TextFormField(
                    key: const ValueKey('settings-phone-sms-code-field'),
                    controller: _smsCodeCtrl,
                    enabled: !_isBusy,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    decoration: InputDecoration(
                      labelText:
                          l10n?.verificationCode ?? 'Verification Code',
                      counterText: '',
                    ),
                    validator: (value) {
                      if (value == null || value.trim().length != 6) {
                        return l10n?.enter6DigitCode ?? 'Enter 6-digit code';
                      }
                      return null;
                    },
                  ),
                ),
              ],
              if (_errorMessage != null) ...[
                const SizedBox(height: 10),
                Text(
                  _errorMessage!,
                  style: TextStyle(color: colorScheme.error, fontSize: 13),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isBusy ? null : () => Navigator.of(context).pop(false),
          child: Text(l10n?.cancel ?? 'Cancel'),
        ),
        if (_verificationId != null)
          FilledButton(
            key: const ValueKey('settings-verify-phone-btn'),
            onPressed: _isBusy ? null : () => _verifyCode(),
            child: _isBusy
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(l10n?.verifyPhone ?? 'Verify'),
          ),
      ],
    );
  }
}
