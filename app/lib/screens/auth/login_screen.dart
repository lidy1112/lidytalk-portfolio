import 'package:lidytalk/screens/auth/social_account_buttons.dart';
import 'package:lidytalk/widgets/brand_mark.dart';
import 'package:lidytalk/widgets/language_selector.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
// AuthErrorMessage import 추가
import 'package:lidytalk/widgets/top_banner_ad.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/feature_labels.dart';

class LoginScreen extends StatefulWidget {
  final String? initialEmail;

  const LoginScreen({super.key, this.initialEmail});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _rememberEmail = false;

  static const String _prefEmailKey = 'remembered_email';
  static const String _prefRememberKey = 'remember_email_preference';

  @override
  void initState() {
    super.initState();
    if (widget.initialEmail != null && widget.initialEmail!.isNotEmpty) {
      _emailController.text = widget.initialEmail!;
      _loadRememberPreference();
    } else {
      _loadRememberedEmail();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final noticeKey = context.read<AuthProvider>().consumeSessionNotice();
      if (noticeKey != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, noticeKey))),
        );
      }
    });
  }

  Future<void> _loadRememberPreference() async {
    final prefs = await SharedPreferences.getInstance();
    final bool remember = prefs.getBool(_prefRememberKey) ?? false;
    if (!mounted) return;
    setState(() {
      _rememberEmail = remember;
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _loadRememberedEmail() async {
    final prefs = await SharedPreferences.getInstance();
    final bool remember = prefs.getBool(_prefRememberKey) ?? false;
    if (!mounted) return;
    setState(() {
      _rememberEmail = remember;
      if (_rememberEmail) {
        _emailController.text = prefs.getString(_prefEmailKey) ?? '';
      }
    });
  }

  Future<void> _saveLoginPreference(String email) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_prefRememberKey, _rememberEmail);
    if (_rememberEmail) {
      await prefs.setString(_prefEmailKey, email);
    } else {
      await prefs.remove(_prefEmailKey);
    }
  }

  Future<void> _login() async {
    Provider.of<AuthProvider>(context, listen: false).clearError();

    if (!_formKey.currentState!.validate()) {
      return;
    }

    if (mounted) {
      setState(() {
        _isLoading = true;
      });
    }

    final email = _emailController.text.trim();
    final password = _passwordController.text;
    FocusScope.of(context).unfocus();

    try {
      final authProvider = Provider.of<AuthProvider>(context, listen: false);
      await _saveLoginPreference(email);

      bool success = await authProvider.login(email, password);

      if (!mounted) return;

      if (success) {
        await Navigator.pushReplacementNamed(context, '/main');
        return;
      }
    } catch (e) {
      debugPrint('Login screen error: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Login failed: $e')));
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _forgotPassword() async {
    Provider.of<AuthProvider>(context, listen: false).clearError();
    final localizations = AppLocalizations.of(context);

    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            localizations?.validEmailRequired ?? "Please enter a valid email",
          ),
        ),
      );
      return;
    }

    setState(() {
      _isLoading = true;
    });

    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final localeTag = context.read<LocaleProvider>().localeTag;
    bool success = await authProvider.requestPasswordReset(
      email,
      locale: localeTag,
    );

    if (mounted) {
      setState(() {
        _isLoading = false;
      });
      if (success) {
        final sentMsg =
            localizations?.passwordResetEmailSent ??
            "Password reset email sent (if account exists).";
        final delayedHint = FeatureLabels.text(
          context,
          'emailDeliveryDelayedHint',
        );
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('$sentMsg\n$delayedHint'),
            duration: const Duration(seconds: 6),
          ),
        );
      } else {
        final failureMsg = FeatureLabels.emailDeliveryMessage(
          context,
          authProvider.errorCode,
        );
        await showDialog<void>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: Text(
              FeatureLabels.text(context, 'emailDeliveryFailedTitle'),
            ),
            content: Text(failureMsg),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: Text(localizations?.ok ?? 'OK'),
              ),
            ],
          ),
        );
      }
    }
  }

  void _navigateToSignup() {
    Navigator.pushNamed(context, '/signup');
  }

  @override
  Widget build(BuildContext context) {
    // Create a fallback mechanism for when AppLocalizations.of(context) returns null
    AppLocalizations? localizations;
    try {
      localizations = AppLocalizations.of(context);
      if (localizations == null) {
        // If localizations is null, we'll use default values in the UI
        debugPrint("Warning: AppLocalizations.of(context) returned null");
      }
    } catch (e) {
      debugPrint("Error getting localizations: $e");
      // We'll use default values in the UI
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(localizations?.loginTitle ?? "Login"),
        actions: const [LanguageSelector()],
      ),
      body: SafeArea(
        child: Column(
          children: [
            const TopBannerAd(),
            Expanded(
              child: LayoutBuilder(
                builder: (context, constraints) => SingleChildScrollView(
                  child: Center(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        minHeight: constraints.maxHeight,
                        maxWidth: DevicePlatform.formMaxWidth,
                      ),
                      child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: <Widget>[
                            const BrandMark(size: 64),
                            const SizedBox(height: 12),
                            Text(
                              'LidyTalk',
                              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 24),
                            TextFormField(
                              controller: _emailController,
                              decoration: InputDecoration(
                                labelText: localizations?.emailHint ?? "Email",
                              ),
                              keyboardType: TextInputType.emailAddress,
                              textInputAction: TextInputAction.next,
                              validator: (value) {
                                if (value == null ||
                                    value.isEmpty ||
                                    !value.contains('@')) {
                                  return localizations?.validEmailRequired ??
                                      "Please enter a valid email";
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 16),
                            TextFormField(
                              controller: _passwordController,
                              decoration: InputDecoration(
                                labelText:
                                    localizations?.passwordHint ?? "Password",
                              ),
                              obscureText: true,
                              textInputAction: TextInputAction.done,
                              onFieldSubmitted: (_) {
                                if (!_isLoading) _login();
                              },
                              validator: (value) {
                                if (value == null || value.isEmpty) {
                                  return localizations?.passwordRequired ??
                                      "Please enter a password";
                                }
                                return null;
                              },
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(
                                vertical: 8.0,
                              ),
                              child: Row(
                                children: [
                                  Checkbox(
                                    value: _rememberEmail,
                                    onChanged: (bool? value) {
                                      setState(() {
                                        _rememberEmail = value ?? false;
                                      });
                                    },
                                  ),
                                  Text(
                                    localizations?.rememberEmail ??
                                        "Remember Email",
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            _isLoading
                                ? const CircularProgressIndicator()
                                : SizedBox(
                                    width: double.infinity,
                                    child: FilledButton(
                                      style: FilledButton.styleFrom(
                                        minimumSize: const Size(0, 48),
                                      ),
                                      onPressed: _login,
                                      child: Text(
                                        localizations?.loginButton ?? "Login",
                                      ),
                                    ),
                                  ),
                            Consumer<AuthProvider>(
                              builder: (context, auth, _) {
                                if (auth.errorMessage.isNotEmpty) {
                                  return Padding(
                                    padding: const EdgeInsets.only(top: 16.0),
                                    child: Text(
                                      auth.errorMessage ==
                                              'Invalid email or password.'
                                          ? (localizations
                                                    ?.invalidCredentials ??
                                                auth.errorMessage)
                                          : auth.errorMessage,
                                      style: TextStyle(
                                        color: Theme.of(context).colorScheme.error,
                                      ),
                                      textAlign: TextAlign.center,
                                    ),
                                  );
                                }
                                return const SizedBox.shrink();
                              },
                            ),
                            const SizedBox(height: 12),
                            SizedBox(
                              width: double.infinity,
                              child: OutlinedButton.icon(
                                onPressed: _isLoading
                                    ? null
                                    : _navigateToSignup,
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 48),
                                ),
                                icon: const Icon(
                                  Icons.person_add_alt_1_outlined,
                                  size: 20,
                                ),
                                label: Text.rich(
                                  TextSpan(
                                    text:
                                        "${localizations?.noAccount ?? "Don't have an account?"} ",
                                    children: [
                                      TextSpan(
                                        text:
                                            localizations?.signupButton ??
                                            "Sign Up",
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ],
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                              ),
                            ),
                            const SizedBox(height: 8),
                            const SocialAccountButtons(),
                            TextButton(
                              onPressed: _isLoading ? null : _forgotPassword,
                              child: Text(
                                localizations?.forgotPassword ??
                                    "Forgot Password?",
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            ),
          ],
        ),
      ),
    );
  }
}
