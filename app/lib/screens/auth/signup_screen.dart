import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/providers/auth_provider.dart'
    as app_auth; // Use prefix
// Adjust path
import 'package:firebase_auth/firebase_auth.dart'; // Import for Firebase Auth Exception
import 'package:intl_phone_field/intl_phone_field.dart'; // Import intl_phone_field
import 'package:intl_phone_field/phone_number.dart';
// Remove MainScreen import, add LoginScreen import
// import 'package:lidytalk/screens/main/main_screen.dart';
// Import LoginScreen
import 'package:lidytalk/l10n/app_localizations.dart'; // Import localizations from correct path
import 'package:lidytalk/config/app_navigation.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/manual_localizations.dart';
import 'package:lidytalk/utils/phone_number_format.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
// Import PhoneNumber

// Enum to manage signup steps
enum SignupStep {
  emailVerificationRequest,
  emailVerificationCheck,
  phoneVerification,
  userDetails,
  registrationComplete,
}

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  SignupStep _currentStep = SignupStep.emailVerificationRequest;
  final _emailController = TextEditingController();
  final _phoneController =
      TextEditingController(); // Keep for IntlPhoneField number part if needed
  final _smsCodeController = TextEditingController();
  final _nameController = TextEditingController();
  final _nicknameController = TextEditingController();
  final _userIdController = TextEditingController();
  final _invitedByController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  // FocusNode for userId field
  final _userIdFocusNode = FocusNode();

  // UserId validation state
  bool _isCheckingUserId = false;
  bool?
  _isUserIdAvailable; // null = not checked, true = available, false = taken
  String? _userIdError;

  String? _firebaseVerificationId; // To store Firebase verification ID
  String?
  _fullPhoneNumber; // To store the complete phone number from IntlPhoneField
  String?
  _firebasePhoneNumber; // E.164 number used only for Firebase verification
  late String _selectedPhoneCountryCode;
  final _emailFormKey = GlobalKey<FormState>();
  final _phoneFormKey = GlobalKey<FormState>();
  final _detailsFormKey = GlobalKey<FormState>();
  bool _isLoading = false;
  String _errorMessage = '';
  String _statusMessage = '';

  String get _initialPhoneCountryCode => defaultPhoneCountryIsoCode();

  void _updatePhoneNumber(PhoneNumber phone) {
    _selectedPhoneCountryCode = phone.countryISOCode;
    _fullPhoneNumber = phone.completeNumber;
    _firebasePhoneNumber = toFirebaseE164Phone(
      countryCode: phone.countryCode,
      nationalNumber: phone.number,
    );
  }

  void _updatePhoneNumberForCountry(dynamic country) {
    _selectedPhoneCountryCode = country.code;
    final nationalNumber = _phoneController.text.replaceAll(RegExp(r'\D'), '');
    if (nationalNumber.isEmpty) {
      _fullPhoneNumber = null;
      _firebasePhoneNumber = null;
      return;
    }

    final countryCode = '+${country.fullCountryCode}';
    _fullPhoneNumber = '$countryCode$nationalNumber';
    _firebasePhoneNumber = toFirebaseE164Phone(
      countryCode: countryCode,
      nationalNumber: nationalNumber,
    );
  }

  // --- Password Checklist State (using ValueNotifier) ---
  final ValueNotifier<bool> _isPasswordLengthValid = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _hasLowercase = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _hasNumber = ValueNotifier<bool>(false);
  Timer? _delayedVerificationHintTimer;
  Timer? _verificationPollTimer;
  bool _isPollingVerification = false;
  // Add more notifiers if needed

  @override
  void initState() {
    super.initState();
    _selectedPhoneCountryCode = _initialPhoneCountryCode;
    final initialInviter = pendingInviteUserId?.trim() ?? '';
    if (initialInviter.isNotEmpty) {
      _invitedByController.text = initialInviter;
    }
    // Add listener to reset check status when userId changes
    _userIdController.addListener(() {
      if (_isUserIdAvailable != null) {
        setState(() {
          _isUserIdAvailable = null;
          _userIdError = null;
        });
      }
    });
  }

  @override
  void dispose() {
    _stopVerificationTimers();
    _emailController.dispose();
    _phoneController.dispose();
    _smsCodeController.dispose();
    _nameController.dispose();
    _nicknameController.dispose();
    _userIdController.dispose();
    _invitedByController.dispose();
    _userIdFocusNode.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    // Dispose notifiers
    _isPasswordLengthValid.dispose();
    _hasLowercase.dispose();
    _hasNumber.dispose();
    super.dispose();
  }

  // --- Password Validation Logic (updates Notifiers, no setState) ---
  void _validatePassword(String password) {
    // Assign to the .value property of the ValueNotifier
    _isPasswordLengthValid.value = password.length >= 8;
    _hasLowercase.value = password.contains(RegExp(r'[a-z]'));
    _hasNumber.value = password.contains(RegExp(r'[0-9]'));
    // Update other notifiers if added
  }

  // --- UserId Validation Logic ---
  Future<void> _checkUserIdAvailability(String userId) async {
    // Reset state
    setState(() {
      _isUserIdAvailable = null;
      _userIdError = null;
    });

    // Validate format (3-30 chars, alphanumeric and ._-)
    if (userId.length < 3 || userId.length > 30) {
      setState(() {
        _userIdError = 'User ID must be 3-30 characters';
        _isUserIdAvailable = false;
      });
      return;
    }

    if (!RegExp(r'^[a-zA-Z0-9._-]+$').hasMatch(userId)) {
      setState(() {
        _userIdError = 'User ID can only contain letters, numbers, and ._-';
        _isUserIdAvailable = false;
      });
      return;
    }

    // Check availability with API
    setState(() => _isCheckingUserId = true);

    try {
      final authProvider = Provider.of<app_auth.AuthProvider>(
        context,
        listen: false,
      );
      final isAvailable = await authProvider.checkUserIdAvailable(userId);

      setState(() {
        _isCheckingUserId = false;
        _isUserIdAvailable = isAvailable;
        if (!isAvailable) {
          _userIdError =
              'This User ID is already taken. Please choose another.';
        }
      });
    } catch (e) {
      setState(() {
        _isCheckingUserId = false;
        _userIdError = 'Error checking User ID availability';
        _isUserIdAvailable = false;
      });
    }
  }

  // --- Step Navigation ---
  void _nextStep() {
    setState(() {
      _errorMessage = ''; // Clear error on step change
      switch (_currentStep) {
        case SignupStep.emailVerificationRequest:
          _currentStep = SignupStep.emailVerificationCheck;
          break;
        case SignupStep.emailVerificationCheck:
          _currentStep = SignupStep.phoneVerification;
          break;
        case SignupStep.phoneVerification:
          _currentStep = SignupStep.userDetails;
          break;
        case SignupStep.userDetails:
          // This case should ideally trigger final registration
          _currentStep = SignupStep.registrationComplete;
          break;
        case SignupStep.registrationComplete:
          // Navigate away or show success message
          Navigator.of(context).pop(); // Go back for now
          break;
      }
    });
  }

  void _previousStep() {
    if (_currentStep == SignupStep.emailVerificationCheck) {
      _stopVerificationTimers();
    }
    setState(() {
      _errorMessage = ''; // Clear error on step change
      switch (_currentStep) {
        case SignupStep.emailVerificationCheck:
          _currentStep = SignupStep.emailVerificationRequest;
          break;
        case SignupStep.phoneVerification:
          _currentStep = SignupStep.emailVerificationCheck;
          break;
        case SignupStep.userDetails:
          _currentStep = SignupStep.phoneVerification;
          break;
        // Cannot go back from request or complete steps easily here
        case SignupStep.emailVerificationRequest:
        case SignupStep.registrationComplete:
          Navigator.of(
            context,
          ).pop(); // Go back to previous screen (e.g., Login)
          break;
      }
    });
  }

  // --- API/Firebase Calls (Placeholders) ---

  void _stopVerificationTimers() {
    _delayedVerificationHintTimer?.cancel();
    _delayedVerificationHintTimer = null;
    _verificationPollTimer?.cancel();
    _verificationPollTimer = null;
  }

  void _startVerificationPolling() {
    _verificationPollTimer?.cancel();
    _verificationPollTimer = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _pollEmailVerificationInBackground(),
    );
  }

  Future<void> _pollEmailVerificationInBackground() async {
    if (!mounted ||
        _currentStep != SignupStep.emailVerificationCheck ||
        _isLoading ||
        _isPollingVerification) {
      return;
    }
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) return;

    _isPollingVerification = true;
    try {
      final authService = AuthService();
      final isVerified = await authService.checkEmailVerificationStatus(email);
      if (!mounted || _currentStep != SignupStep.emailVerificationCheck) {
        return;
      }
      if (isVerified) {
        _stopVerificationTimers();
        _nextStep();
      } else if (authService.lastEmailBounceCode != null) {
        _stopVerificationTimers();
        final bounceMsg = FeatureLabels.emailDeliveryMessage(
          context,
          authService.lastEmailBounceCode,
        );
        setState(() => _errorMessage = bounceMsg);
        await _showMailDeliveryAlert(bounceMsg);
      }
    } finally {
      _isPollingVerification = false;
    }
  }

  void _scheduleDelayedVerificationHint() {
    _delayedVerificationHintTimer?.cancel();
    _delayedVerificationHintTimer = Timer(const Duration(seconds: 15), () {
      if (!mounted || _currentStep != SignupStep.emailVerificationCheck) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            FeatureLabels.text(context, 'emailDeliveryDelayedHint'),
          ),
          duration: const Duration(seconds: 6),
        ),
      );
    });
  }

  void _useAnotherEmail() {
    _stopVerificationTimers();
    setState(() {
      _currentStep = SignupStep.emailVerificationRequest;
      _errorMessage = '';
      _statusMessage = '';
    });
  }

  Future<void> _showMailDeliveryAlert(String message) async {
    if (!mounted) return;
    final canSwitchEmail = _currentStep == SignupStep.emailVerificationCheck;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(FeatureLabels.text(context, 'emailDeliveryFailedTitle')),
        content: Text(message),
        actions: [
          if (canSwitchEmail)
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                _useAnotherEmail();
              },
              child: Text(FeatureLabels.text(context, 'emailChangeButton')),
            ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text(AppLocalizations.of(context)?.ok ?? 'OK'),
          ),
        ],
      ),
    );
  }

  Future<void> _requestEmailVerification({bool advanceStep = true}) async {
    if (_isLoading) return;
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _errorMessage = 'Please enter a valid email.');
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = '';
      _statusMessage = '';
    });

    // Use the prefixed provider
    final authProvider = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    );

    // Get current locale
    final currentLocale = Localizations.localeOf(context).languageCode;

    bool success = await authProvider.requestEmailVerification(
      email,
      locale: currentLocale, // Add locale parameter
    );

    if (mounted) {
      setState(() => _isLoading = false);
      if (success) {
        _scheduleDelayedVerificationHint();
        _startVerificationPolling();
        if (advanceStep) {
          _nextStep();
        } else {
          setState(
            () => _statusMessage =
                AppLocalizations.of(context)?.emailVerificationSent(email) ??
                'Verification email re-sent.',
          );
        }
      } else {
        final localizedError = FeatureLabels.emailDeliveryMessage(
          context,
          authProvider.errorCode,
        );
        setState(() {
          _errorMessage = localizedError;
        });
        await _showMailDeliveryAlert(localizedError);
      }
    }
  }

  Future<void> _checkEmailVerification() async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      // Should not happen if previous step validated, but good practice
      setState(() => _errorMessage = 'Invalid email.');
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    final authProvider = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    );
    bool isVerified = await authProvider.checkEmailVerificationStatus(email);

    if (mounted) {
      setState(() => _isLoading = false);
      if (isVerified) {
        _stopVerificationTimers();
        _nextStep();
      } else if (authProvider.errorCode != null) {
        _stopVerificationTimers();
        final bounceMessage = FeatureLabels.emailDeliveryMessage(
          context,
          authProvider.errorCode,
        );
        setState(() => _errorMessage = bounceMessage);
        await _showMailDeliveryAlert(bounceMessage);
      } else {
        // Error message is set in the provider
        _errorMessage = authProvider.errorMessage.isNotEmpty
            ? authProvider.errorMessage
            : 'Email not verified. Please check your inbox/spam folder and click the link.';
        setState(() {});
      }
    }
  }

  Future<void> _requestPhoneVerification() async {
    // Firebase requires E.164. Keep _fullPhoneNumber for the backend's
    // existing storage format, but use the normalized value for Firebase.
    final phoneNumber = _firebasePhoneNumber;
    if (phoneNumber == null || phoneNumber.isEmpty) {
      setState(() => _errorMessage = 'Please enter a valid phone number.');
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = '';
      _firebaseVerificationId = null; // Reset verification ID on new request
    });

    try {
      await FirebaseAuth.instance.verifyPhoneNumber(
        phoneNumber: phoneNumber,
        verificationCompleted: (PhoneAuthCredential credential) async {
          if (!mounted || _currentStep != SignupStep.phoneVerification) return;
          // Auto-retrieval or instant verification (Android only)
          debugPrint("Phone verification completed automatically");
          setState(() {
            _isLoading = false;
            if (credential.smsCode != null) {
              _smsCodeController.text = credential.smsCode!;
            }
            _statusMessage =
                'Verification completed automatically. Verifying...';
          });
          await _verifyPhoneNumber(credential: credential);
        },
        verificationFailed: (FirebaseAuthException e) {
          if (!mounted || _currentStep != SignupStep.phoneVerification) return;
          debugPrint("Phone verification failed: ${e.code} - ${e.message}");
          setState(() {
            _isLoading = false;
            _errorMessage = _phoneVerificationErrorMessage(e);
          });
        },
        codeSent: (String verificationId, int? resendToken) {
          if (!mounted || _currentStep != SignupStep.phoneVerification) return;
          debugPrint("Phone verification code sent");
          setState(() {
            _isLoading = false;
            _firebaseVerificationId = verificationId; // Store verification ID
            _errorMessage = '';
            _statusMessage = 'Verification code sent. Please enter it below.';
          });
        },
        codeAutoRetrievalTimeout: (String verificationId) {
          debugPrint("Phone code auto-retrieval timed out");
          // Keep verificationId as codeSent should have already set it
          if (mounted) {
            // Add mounted check here
            setState(() {
              // Optionally update UI to indicate timeout if needed
            });
          }
        },
        timeout: const Duration(seconds: 60), // Timeout duration
      );
    } on FirebaseAuthException catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = _phoneVerificationErrorMessage(e);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = 'Phone verification failed: $e';
      });
    }
  }

  String _phoneVerificationErrorMessage(FirebaseAuthException error) {
    final code = error.code.toLowerCase();
    final message = error.message ?? '';
    if (code == 'billing-not-enabled' ||
        message.toUpperCase().contains('BILLING_NOT_ENABLED')) {
      return 'Firebase 전화번호 인증 결제가 활성화되지 않았습니다.';
    }
    if (code == 'too-many-requests') {
      return '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.';
    }
    return 'Verification failed: ${error.message ?? error.code}';
  }

  // Accept an optional credential for auto-retrieval scenarios
  Future<void> _verifyPhoneNumber({PhoneAuthCredential? credential}) async {
    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    PhoneAuthCredential? authCredential = credential;

    // If credential wasn't provided (manual entry), create it
    if (authCredential == null) {
      final smsCode = _smsCodeController.text.trim();
      if (smsCode.isEmpty || _firebaseVerificationId == null) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Verification ID or SMS code is missing.';
        });
        return;
      }
      try {
        authCredential = PhoneAuthProvider.credential(
          verificationId: _firebaseVerificationId!,
          smsCode: smsCode,
        );
      } catch (e) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Failed to create credential: ${e.toString()}';
        });
        return;
      }
    }

    try {
      // Creating a credential does not validate the SMS code with Firebase.
      await FirebaseAuth.instance.signInWithCredential(authCredential);
      debugPrint('Phone verification succeeded');
      // --- Verification Successful ---
      if (mounted) {
        setState(() => _isLoading = false);
        _nextStep(); // Move to the next step (User Details)
      }
    } on FirebaseAuthException catch (e) {
      debugPrint("Failed to verify phone credential: ${e.code} - ${e.message}");
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = "Invalid code or verification failed: ${e.message}";
        });
      }
    } catch (e) {
      debugPrint("An unexpected error occurred during phone verification: $e");
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = "An unexpected error occurred.";
        });
      }
    }
  }

  Future<void> _registerUser() async {
    // Assumes the form in _buildUserDetailsStep has been validated before calling this
    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    final authProvider = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    );
    final name = _nameController.text.trim();
    final phone = _fullPhoneNumber; // Optional phone number
    // The production API requires a non-empty name even though the app labels
    // this field as optional. Use the already-required nickname as a sensible
    // fallback so registration does not fail when the name is left blank.
    final registrationName = name.isNotEmpty
        ? name
        : _nicknameController.text.trim();

    final userData = await authProvider.registerUser(
      email: _emailController.text.trim(),
      password: _passwordController.text,
      nickname: _nicknameController.text.trim(),
      userId: _userIdController.text.trim(),
      name: registrationName.isNotEmpty ? registrationName : null,
      phone: (phone != null && phone.isNotEmpty) ? phone : null,
      invitedBy: _invitedByController.text.trim().isNotEmpty
          ? _invitedByController.text.trim()
          : null,
    );

    if (mounted) {
      setState(() => _isLoading = false);
      if (userData != null) {
        // Registration successful (backend confirmed)
        _nextStep(); // Move to completion step
      } else {
        final strings = AppLocalizations.of(context)!;
        setState(() {
          if (authProvider.registrationFailureStatus == 401) {
            _currentStep = SignupStep.emailVerificationRequest;
            _errorMessage = strings.emailNotVerified;
          } else {
            _errorMessage = strings.registrationFailed;
          }
        });
      }
    }
  }

  // --- UI Building ---

  void _showLanguagePicker() async {
    final localeProvider = Provider.of<LocaleProvider>(context, listen: false);
    final current = localeProvider.locale;
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) {
        final options = ManualLocalizations.getSupportedLanguageOptions(
          context,
        );
        return SafeArea(
          child: ListView(
            shrinkWrap: true,
            children: [
              Padding(
                padding: const EdgeInsets.all(16.0),
                child: Text(
                  ManualLocalizations.getTranslation(context, 'language'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              const Divider(height: 1),
              RadioGroup<Locale>(
                groupValue: current,
                onChanged: (Locale? value) async {
                  if (value != null) {
                    await localeProvider.setLocale(value);
                    if (ctx.mounted) Navigator.of(ctx).pop();
                  }
                },
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (final option in options)
                      RadioListTile<Locale>(
                        title: Text(option['label'] as String),
                        value: option['locale'] as Locale,
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_getStepTitle()),
        leading:
            _currentStep != SignupStep.emailVerificationRequest &&
                _currentStep != SignupStep.registrationComplete
            ? IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: _previousStep,
              )
            : null, // Show back button except on first/last step
        actions: [
          IconButton(
            icon: const Icon(Icons.language),
            tooltip: ManualLocalizations.getTranslation(context, 'language'),
            onPressed: _showLanguagePicker,
          ),
        ],
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            maxWidth: DevicePlatform.formMaxWidth,
          ),
          child: Padding(
            padding: const EdgeInsets.all(16.0),
            child: Stepper(
              // Using Stepper for visual steps might be better later
              type: StepperType.vertical, // Changed to vertical
              currentStep: _currentStep.index,
              onStepContinue: null, // We handle navigation manually
              onStepCancel: null,
              controlsBuilder: (context, details) =>
                  const SizedBox.shrink(), // Hide default controls
              steps: _buildSteps(),
            ),
          ),
        ),
      ),
    );
  }

  List<Step> _buildSteps() {
    final localizations = AppLocalizations.of(context);

    return [
      Step(
        title: Text(localizations?.emailHint ?? '이메일'),
        content: _buildEmailRequestStep(),
        isActive:
            _currentStep.index >= SignupStep.emailVerificationRequest.index,
        state: _currentStep.index > SignupStep.emailVerificationRequest.index
            ? StepState.complete
            : StepState.indexed,
      ),
      Step(
        title: Text(localizations?.verifyEmail ?? '이메일 확인'),
        content: _buildEmailCheckStep(),
        isActive: _currentStep.index >= SignupStep.emailVerificationCheck.index,
        state: _currentStep.index > SignupStep.emailVerificationCheck.index
            ? StepState.complete
            : StepState.indexed,
      ),
      Step(
        title: Text(localizations?.verifyPhone ?? '전화번호 인증'),
        content: _buildPhoneVerificationStep(),
        isActive: _currentStep.index >= SignupStep.phoneVerification.index,
        state: _currentStep.index > SignupStep.phoneVerification.index
            ? StepState.complete
            : StepState.indexed,
      ),
      Step(
        title: Text(localizations?.enterDetails ?? '회원 정보 입력'),
        content: _buildUserDetailsStep(),
        isActive: _currentStep.index >= SignupStep.userDetails.index,
        state: _currentStep.index > SignupStep.userDetails.index
            ? StepState.complete
            : StepState.indexed,
      ),
      Step(
        title: Text(localizations?.registrationComplete ?? '가입 완료'),
        content: _buildCompletionStep(),
        isActive: _currentStep.index >= SignupStep.registrationComplete.index,
        state: _currentStep.index >= SignupStep.registrationComplete.index
            ? StepState.complete
            : StepState.indexed,
      ),
    ];
  }

  String _getStepTitle() {
    final localizations = AppLocalizations.of(context)!;

    switch (_currentStep) {
      case SignupStep.emailVerificationRequest:
        return localizations.emailHint;
      case SignupStep.emailVerificationCheck:
        return localizations.verifyEmail;
      case SignupStep.phoneVerification:
        return localizations.verifyPhone;
      case SignupStep.userDetails:
        return localizations.enterDetails;
      case SignupStep.registrationComplete:
        return localizations.registrationComplete;
    }
  }

  // --- Individual Step Widgets ---

  Widget _buildEmailRequestStep() {
    final localizations = AppLocalizations.of(context);

    return Form(
      key: _emailFormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(localizations?.enterEmailPrompt ?? '인증 링크를 받을 이메일 주소를 입력해주세요.'),
          const SizedBox(height: 20),
          TextFormField(
            controller: _emailController,
            decoration: InputDecoration(
              labelText: localizations?.emailHint ?? '이메일',
            ),
            keyboardType: TextInputType.emailAddress,
            validator: (value) {
              if (value == null || value.isEmpty || !value.contains('@')) {
                return localizations?.validEmailRequired ?? '유효한 이메일을 입력해주세요';
              }
              return null;
            },
          ),
          const SizedBox(height: 20),
          if (_errorMessage.isNotEmpty) ...[
            Text(_errorMessage, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 10),
          ],
          _isLoading
              ? const CircularProgressIndicator()
              : ElevatedButton(
                  onPressed: () {
                    if (_emailFormKey.currentState!.validate()) {
                      _requestEmailVerification();
                    }
                  },
                  child: Text(
                    localizations?.sendVerificationEmail ?? '인증 이메일 보내기',
                  ),
                ),
        ],
      ),
    );
  }

  Widget _buildEmailCheckStep() {
    final localizations = AppLocalizations.of(context);

    return Column(
      crossAxisAlignment:
          CrossAxisAlignment.start, // Align children to the start
      children: <Widget>[
        Text(
          localizations?.emailVerificationSent(_emailController.text) ??
              '${_emailController.text}로 인증 링크가 전송되었습니다. 받은 편지함(및 스팸함)을 확인하고 링크를 클릭해주세요.',
        ),
        const SizedBox(height: 20),
        Text(localizations?.clickLinkThenButton ?? '링크를 클릭한 후 아래 버튼을 눌러주세요.'),
        const SizedBox(height: 20),
        if (_statusMessage.isNotEmpty) ...[
          Text(
            _statusMessage,
            style: TextStyle(color: Theme.of(context).colorScheme.primary),
          ),
          const SizedBox(height: 10),
        ],
        if (_errorMessage.isNotEmpty) ...[
          Text(_errorMessage, style: const TextStyle(color: Colors.red)),
          const SizedBox(height: 10),
        ],
        _isLoading
            ? const CircularProgressIndicator()
            : ElevatedButton(
                onPressed: _checkEmailVerification,
                child: Text(localizations?.emailVerified ?? '이메일 인증 완료'),
              ),
        TextButton(
          onPressed: _isLoading
              ? null
              : () => _requestEmailVerification(advanceStep: false),
          child: Text(localizations?.resendVerificationEmail ?? '인증 이메일 재발송'),
        ),
        TextButton(
          onPressed: _isLoading ? null : _useAnotherEmail,
          child: Text(FeatureLabels.text(context, 'emailChangeButton')),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.info_outline, size: 18),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  FeatureLabels.text(context, 'emailDeliveryDelayedHint'),
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPhoneVerificationStep() {
    final localizations = AppLocalizations.of(context)!;

    return Form(
      key: _phoneFormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(localizations.enterPhonePrompt),
          const SizedBox(height: 8),
          Text(
            'Phone verification is optional. You can skip this step.',
            style: TextStyle(
              fontSize: 12,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontStyle: FontStyle.italic,
            ),
          ),
          const SizedBox(height: 20),
          IntlPhoneField(
            controller: _phoneController,
            decoration: InputDecoration(
              labelText: localizations.phoneNumber,
              border: const OutlineInputBorder(borderSide: BorderSide()),
            ),
            initialCountryCode: _selectedPhoneCountryCode,
            onChanged: (phone) {
              _updatePhoneNumber(phone);
              debugPrint(
                'Full phone number updated for backend: $_fullPhoneNumber',
              );
              debugPrint(
                'Firebase phone number updated: $_firebasePhoneNumber',
              );
            },
            onCountryChanged: (country) {
              setState(() {
                _updatePhoneNumberForCountry(country);
              });
              debugPrint(
                'Country changed; full phone number: $_fullPhoneNumber',
              );
            },
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: ElevatedButton(
                  onPressed: !_isLoading
                      ? () {
                          _requestPhoneVerification();
                        }
                      : null,
                  child: Text(localizations.sendVerificationCode),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton(
                  onPressed: !_isLoading
                      ? () {
                          // Skip phone verification and go to next step
                          _fullPhoneNumber = null;
                          _firebasePhoneNumber = null;
                          _nextStep();
                        }
                      : null,
                  child: const Text('Skip'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          if (_errorMessage.isNotEmpty) ...[
            Text(_errorMessage, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 10),
          ],
          if (_firebaseVerificationId != null) ...[
            Text(localizations.enterCodeSentToPhone),
            const SizedBox(height: 10),
            TextFormField(
              controller: _smsCodeController,
              decoration: InputDecoration(
                labelText: localizations.verificationCode,
              ),
              keyboardType: TextInputType.number,
              validator: (value) {
                if (value == null || value.isEmpty || value.length != 6) {
                  return localizations.enter6DigitCode;
                }
                return null;
              },
            ),
            const SizedBox(height: 20),
            _isLoading
                ? const CircularProgressIndicator()
                : ElevatedButton(
                    onPressed: () {
                      if (_phoneFormKey.currentState!.validate()) {
                        _verifyPhoneNumber();
                      }
                    },
                    child: Text(localizations.verifyPhone),
                  ),
          ],
        ],
      ),
    );
  }

  Widget _buildUserDetailsStep() {
    final localizations = AppLocalizations.of(context)!;

    return Form(
      key: _detailsFormKey,
      child: SingleChildScrollView(
        // Use SingleChildScrollView for longer forms
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            Text(localizations.enterYourDetails),
            const SizedBox(height: 20),
            TextFormField(
              controller: _nameController,
              maxLength: 50,
              decoration: InputDecoration(
                labelText: localizations.nameOptional,
                counterText: '',
              ),
              // No validator needed for optional field
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _nicknameController,
              maxLength: 30,
              decoration: InputDecoration(
                labelText: localizations.nickname,
                counterText: '',
              ),
              validator: (value) {
                final trimmed = value?.trim() ?? '';
                if (trimmed.isEmpty) {
                  return localizations.nicknameRequired;
                }
                if (trimmed.length < 2 || trimmed.length > 30) {
                  return '2-30 characters required';
                }
                return null;
              },
            ),
            const SizedBox(height: 16),
            // User ID field with duplicate check button
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _userIdController,
                    focusNode: _userIdFocusNode,
                    decoration: InputDecoration(
                      labelText: 'User ID',
                      hintText: 'Enter a unique user ID',
                      helperText:
                          '3-30 characters, letters, numbers, and ._- only',
                      suffixIcon: _isUserIdAvailable == true
                          ? const Icon(Icons.check_circle, color: Colors.green)
                          : _isUserIdAvailable == false
                          ? const Icon(Icons.error, color: Colors.red)
                          : null,
                      errorText: _userIdError,
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Please enter a user ID';
                      }
                      if (_isUserIdAvailable != true) {
                        return 'Please check user ID availability';
                      }
                      return null;
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(top: 8.0),
                  child: ElevatedButton(
                    onPressed: _isCheckingUserId
                        ? null
                        : () {
                            final userId = _userIdController.text.trim();
                            if (userId.isNotEmpty) {
                              _checkUserIdAvailability(userId);
                            }
                          },
                    child: _isCheckingUserId
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Check'),
                  ),
                ),
              ],
            ),
            if (_isUserIdAvailable == true)
              Padding(
                padding: const EdgeInsets.only(top: 4.0, left: 12.0),
                child: Row(
                  children: [
                    Icon(
                      Icons.check_circle,
                      size: 16,
                      color: Colors.green[700],
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'This User ID is available!',
                      style: TextStyle(fontSize: 12, color: Colors.green[700]),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _invitedByController,
              maxLength: 32,
              decoration: InputDecoration(
                labelText: FeatureLabels.text(context, 'invitedByLabel'),
                helperText: FeatureLabels.text(context, 'invitedByHelper'),
                helperMaxLines: 2,
                counterText: '',
              ),
              validator: (value) {
                final cleaned =
                    value?.trim().replaceFirst(RegExp(r'^@+'), '') ?? '';
                if (cleaned.isEmpty) return null;
                if (!RegExp(r'^[A-Za-z0-9._-]{2,30}$').hasMatch(cleaned)) {
                  return '2-30 characters (letters, numbers, . _ -)';
                }
                return null;
              },
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _passwordController,
              decoration: InputDecoration(
                labelText: localizations.passwordHint,
              ),
              obscureText: true,
              onChanged: _validatePassword, // Call validation on change
              validator: (value) {
                if (value == null || value.isEmpty) {
                  return localizations.passwordRequired;
                }
                // Keep final validation strict, matching checklist if desired
                // Access the .value property for validation check
                if (!_isPasswordLengthValid.value ||
                    !_hasLowercase.value ||
                    !_hasNumber.value) {
                  return localizations.passwordRequirements;
                }
                // Original length check (can be removed if checklist covers it)
                // if (value.length < 8) {
                //   return 'Password must be at least 8 characters';
                // }
                return null; // All checks passed
              },
            ),
            // --- Password Checklist ---
            _buildPasswordChecklist(),
            // --- End Password Checklist ---
            const SizedBox(height: 16),
            TextFormField(
              controller: _confirmPasswordController,
              decoration: InputDecoration(
                labelText: localizations.confirmPasswordHint,
              ),
              obscureText: true,
              validator: (value) {
                if (value == null || value.isEmpty) {
                  return localizations.confirmPasswordRequired;
                }
                if (value != _passwordController.text) {
                  return localizations.passwordsDoNotMatch;
                }
                return null;
              },
            ),
            const SizedBox(height: 32),
            if (_errorMessage.isNotEmpty) ...[
              Text(_errorMessage, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 10),
            ],
            _isLoading
                ? const CircularProgressIndicator()
                : ElevatedButton(
                    onPressed: () {
                      if (_detailsFormKey.currentState!.validate()) {
                        _registerUser();
                      }
                    },
                    child: Text(localizations.register),
                  ),
          ],
        ),
      ),
    );
  }

  // --- Password Checklist Widgets ---
  // Updated to accept ValueNotifier and use ValueListenableBuilder
  Widget _buildChecklistItem(String text, ValueNotifier<bool> isValidNotifier) {
    return ValueListenableBuilder<bool>(
      valueListenable: isValidNotifier,
      builder: (context, isValid, child) {
        return Padding(
          padding: const EdgeInsets.symmetric(
            vertical: 2.0,
          ), // Add vertical spacing
          child: Row(
            children: [
              Icon(
                isValid ? Icons.check_circle : Icons.radio_button_unchecked,
                color: isValid
                    ? Colors.green
                    : Theme.of(context).colorScheme.onSurfaceVariant,
                size: 18, // Adjust size as needed
              ),
              const SizedBox(width: 8),
              Text(
                text,
                style: TextStyle(
                  fontSize: 13, // Slightly smaller font
                  color: isValid
                      ? Colors.green
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                  // Optional: Add strikethrough for invalid items if preferred
                  // decoration: isValid ? TextDecoration.none : TextDecoration.lineThrough,
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildPasswordChecklist() {
    final localizations = AppLocalizations.of(context)!;

    return Padding(
      padding: const EdgeInsets.only(top: 8.0, left: 4.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildChecklistItem(
            localizations.atLeast8Chars,
            _isPasswordLengthValid,
          ),
          _buildChecklistItem(
            localizations.containsLowercase,
            _hasLowercase,
          ),
          _buildChecklistItem(
            localizations.containsNumber,
            _hasNumber,
          ),
        ],
      ),
    );
  }
  // --- End Password Checklist Widgets ---

  Widget _buildCompletionStep() {
    final localizations = AppLocalizations.of(context);

    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: <Widget>[
          const Icon(Icons.check_circle_outline, size: 80, color: Colors.green),
          const SizedBox(height: 20),
          Text(
            localizations?.registrationSuccessful ?? '가입이 완료되었습니다!',
            style: const TextStyle(fontSize: 20),
          ),
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: () {
              // Navigate to LoginScreen using named route, passing the email
              Navigator.pushNamedAndRemoveUntil(
                context,
                '/login',
                (Route<dynamic> route) => false, // Remove all previous routes
                arguments: {'initialEmail': _emailController.text},
              );
            },
            child: Text(localizations?.goToLogin ?? '로그인하러 가기'),
          ),
        ],
      ),
    );
  }
}
