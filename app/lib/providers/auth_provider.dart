import 'dart:async';
import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:lidytalk/services/auth_service.dart'; // Adjust import path if needed
import 'package:lidytalk/services/hive_service.dart'; // Import HiveService
import 'package:lidytalk/models/user_profile.dart'; // Import UserProfile model
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/settings_service.dart'; // Import SocketService
import 'package:lidytalk/config/app_navigation.dart';

enum AuthStatus { unknown, authenticated, unauthenticated, loading, error }

class AuthProvider with ChangeNotifier {
  final AuthService _authService = AuthService();
  final HiveService _hiveService = HiveService(); // Add HiveService instance
  BuildContext? _context;
  AuthStatus _status = AuthStatus.unknown;
  String _errorMessage = '';
  String? _errorCode;
  String? _sessionNoticeKey;
  bool _isForcingLogout = false;
  bool _disposed = false;
  StreamSubscription<String>? _sessionRevokedSubscription;
  UserProfile? _userProfile; // Add UserProfile field

  AuthStatus get status => _status;
  String get errorMessage => _errorMessage;
  String? get errorCode => _errorCode;
  String? get lastEmailBounceCode => _authService.lastEmailBounceCode;
  UserProfile? get userProfile => _userProfile; // Getter for profile
  AuthService get authService => _authService; // Getter for authService

  String? consumeSessionNotice() {
    final key = _sessionNoticeKey;
    _sessionNoticeKey = null;
    return key;
  }

  AuthProvider() {
    _authService.onSessionRevoked = (reason) {
      unawaited(forceLogout(reason));
    };
    _sessionRevokedSubscription = SocketService().sessionRevokedStream.listen((
      reason,
    ) {
      unawaited(forceLogout(reason));
    });
  }

  @override
  void notifyListeners() {
    if (!_disposed) {
      super.notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _authService.onSessionRevoked = null;
    _sessionRevokedSubscription?.cancel();
    super.dispose();
  }

  Future<void> initialize() async {
    if (_status != AuthStatus.unknown) return;
    await _checkLoginStatus();
  }

  // Check if userId is available
  Future<bool> checkUserIdAvailable(String userId) async {
    return await _authService.checkUserIdAvailable(userId);
  }

  // 컨텍스트 설정 메서드
  void setContext(BuildContext context) {
    _context = context;
    // 인증 실패 시 로그인 화면으로 이동하는 기능은 AuthProvider 내에서 직접 처리
    // AuthService 클래스에 setAuthenticationFailureHandler 메소드가 없으므로 제거
  }

  // 로그인 화면으로 이동
  void navigateToLogin() {
    _status = AuthStatus.unauthenticated;
    _userProfile = null;
    _errorMessage = '';
    notifyListeners();

    final navigator = (_context != null && _context!.mounted)
        ? Navigator.of(_context!, rootNavigator: true)
        : navigatorKey.currentState;
    navigator?.pushNamedAndRemoveUntil(
      '/login',
      (Route<dynamic> route) => false,
    );
  }

  // Method to clear error messages
  void clearError() {
    if (_errorMessage.isNotEmpty || _errorCode != null) {
      _errorMessage = '';
      _errorCode = null;
      notifyListeners(); // Notify listeners if the error message was cleared
    }
  }

  Future<void> _checkLoginStatus() async {
    _status = AuthStatus.loading;
    notifyListeners();
    // Check access token existence using Hive
    String? token = await _hiveService.getAccessToken(); // Use getAccessToken
    // If token exists, try to load profile from Hive
    _userProfile = await _hiveService.getUserProfile();
    // Consider fetching fresh profile data from API as well, or validating token
    if (_userProfile != null && token != null) {
      // Also check if token exists for consistency
      _status = AuthStatus.authenticated;
      // 사용자 정보 새로고침 시도 (알림에서 시작했을 때 중요)
      await refreshUserProfile();
      // --- Socket initialization moved to MainScreen/Login ---
      debugPrint(
        "[AuthProvider] User already authenticated on startup. Socket will be initialized by UI.",
      );
    } else {
      // Token exists but no profile? Or no token? Might indicate an issue.
      // Or fetch profile from API here. For now, treat as unauthenticated.
      debugPrint("Token found but no profile in Hive. Logging out.");
      await logout(); // Clear inconsistent state
      _status = AuthStatus.unauthenticated;
    }
    _errorMessage = '';
    notifyListeners();
  }

  // 사용자 프로필 정보를 서버에서 새로 가져오는 메소드 (public)
  Future<void> refreshUserProfile() async {
    try {
      final profileData = await _authService.getUserProfile();
      if (profileData != null) {
        final previous = _userProfile;
        final updated = UserProfile.fromJson(profileData);
        if (updated.googleLinked == null && previous?.googleLinked == true) {
          updated.googleLinked = true;
        }
        if (updated.appleLinked == null && previous?.appleLinked == true) {
          updated.appleLinked = true;
        }
        _userProfile = updated;
        await _hiveService.saveUserProfile(_userProfile!);
        await SettingsService().syncHidePreviewFromProfile(
          profileData['hideNotificationPreview'] as bool?,
        );
        notifyListeners();
        debugPrint("[AuthProvider] 사용자 프로필이 새로고침되었습니다.");
      }
    } catch (e) {
      debugPrint("[AuthProvider] 사용자 프로필 새로고침 실패: $e");

      if (e is DioException && e.response?.statusCode == 401) {
        await forceLogout();
        return;
      }
      if (e is DioException && e.response?.statusCode == 404) {
        await logout();
        navigateToLogin();
        return;
      }

      // 네트워크 연결 오류인 경우 사용자에게 알릴 수 있도록 상태 업데이트
      if (e.toString().contains('Failed host lookup') ||
          e.toString().contains('SocketException')) {
        _errorMessage =
            "Network connection error. Please check your internet settings.";
        // notifyListeners(); // 에러 메시지를 표시하고 싶다면 활성화
      }

      // 실패해도 앱 사용은 계속할 수 있도록 예외를 던지지 않음
    }
  }

  Future<void> markSocialLinked({required bool apple}) async {
    final current = _userProfile;
    if (current != null) {
      if (apple) {
        current.appleLinked = true;
      } else {
        current.googleLinked = true;
      }
      await _hiveService.saveUserProfile(current);
      notifyListeners();
    }
    await refreshUserProfile();
  }

  Future<bool> login(String email, String password) async {
    _status = AuthStatus.loading;
    _errorMessage = '';
    notifyListeners();
    try {
      bool loginSuccess = await _authService.login(email, password);
      if (!loginSuccess) {
        _status = AuthStatus.unauthenticated;
        _errorMessage =
            _authService.lastLoginError ?? 'Invalid email or password.';
        notifyListeners();
        return false;
      }

      await completeSession();
      return true;
    } catch (e) {
      _status = AuthStatus.error;
      _errorMessage = 'An error occurred during login: ${e.toString()}';
      notifyListeners();
      return false;
    }
  }

  Future<void> completeSession() async {
    final profile = await _authService.getUserProfile();
    if (profile == null) {
      await _authService.logout(notifyServer: false);
      _userProfile = null;
      _errorMessage = 'Failed to load profile.';
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      return;
    }
    _userProfile = UserProfile.fromJson(profile);
    await _hiveService.saveUserProfile(_userProfile!);
    await SettingsService().syncHidePreviewFromProfile(
      profile['hideNotificationPreview'] as bool?,
    );
    _status = AuthStatus.authenticated;
    _errorMessage = '';
    notifyListeners();
  }

  Future<void> logout({bool notifyServer = true}) async {
    _status = AuthStatus.loading;
    try {
      await _authService.logout(notifyServer: notifyServer);
      await SettingsService().clearAppLockPin();
      await SettingsService().clearHideNotificationPreview();

      SocketService().dispose();

      _userProfile = null;
      _errorMessage = '';
      _status = AuthStatus.unauthenticated;
      notifyListeners();
    } catch (e) {
      debugPrint('Error during AuthProvider logout process: ${e.toString()}');
      _status = AuthStatus.error;
      _errorMessage = 'Logout failed. Please try again.';
      notifyListeners();
    }
  }

  /// Logs out locally when another device of the same category signs in or
  /// replaces this session, then navigates back to the login screen with notice.
  Future<void> forceLogout([String reason = 'SESSION_REPLACED']) async {
    if (_disposed || _isForcingLogout || _status == AuthStatus.unauthenticated) {
      return;
    }
    _isForcingLogout = true;
    try {
      SocketService().dispose();
      await _hiveService.deleteTokens();
      await _hiveService.deleteUserProfile();
      await _hiveService.clearUserSessionData();
      unawaited(SettingsService().clearHideNotificationPreview());
      unawaited(SettingsService().clearAppLockPin());
      if (_disposed) return;
      _sessionNoticeKey =
          (reason == 'ACCOUNT_DELETED' || reason == 'PASSWORD_CHANGED')
          ? null
          : 'sessionReplacedNotice';
      _userProfile = null;
      _errorMessage = '';
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      navigateToLogin();
    } finally {
      _isForcingLogout = false;
    }
  }

  // --- Password Reset Method ---
  Future<bool> requestPasswordReset(String email, {String? locale}) async {
    _status = AuthStatus.loading; // Indicate loading
    _errorMessage = '';
    _errorCode = null;
    notifyListeners();
    try {
      bool success = await _authService.requestPasswordReset(
        email,
        locale: locale,
      );
      if (success) {
        _status = AuthStatus.unauthenticated; // Remain unauthenticated
        notifyListeners();
        return true;
      } else {
        _status = AuthStatus.error;
        _errorCode = _authService.lastAuthErrorCode ?? 'EMAIL_DELIVERY_FAILED';
        _errorMessage =
            'Failed to send password reset email. Please check the email address.';
        notifyListeners();
        return false;
      }
    } catch (e) {
      _status = AuthStatus.error;
      _errorCode = 'EMAIL_DELIVERY_FAILED';
      _errorMessage = 'An error occurred: ${e.toString()}';
      notifyListeners();
      return false;
    }
  }

  // --- Signup Related Methods ---

  Future<bool> requestEmailVerification(String email, {String? locale}) async {
    _status = AuthStatus.loading; // Or a specific signup loading state
    _errorMessage = '';
    _errorCode = null;
    notifyListeners();
    try {
      bool success = await _authService.requestEmailVerification(
        email,
        locale: locale,
      );
      if (success) {
        _status = AuthStatus.unauthenticated; // Still unauthenticated
        _errorMessage = '';
        _errorCode = null;
        notifyListeners();
        return true;
      } else {
        _status = AuthStatus.error; // Or unauthenticated with error
        _errorCode = _authService.lastAuthErrorCode ?? 'EMAIL_DELIVERY_FAILED';
        _errorMessage =
            'Failed to send verification email. Please check the email address and try again.';
        notifyListeners();
        return false;
      }
    } catch (e) {
      _status = AuthStatus.error;
      _errorCode = 'EMAIL_DELIVERY_FAILED';
      _errorMessage =
          'An error occurred while sending verification email: ${e.toString()}';
      notifyListeners();
      return false;
    }
  }

  Future<bool> checkEmailVerificationStatus(String email) async {
    _status = AuthStatus.loading;
    _errorMessage = '';
    _errorCode = null;
    notifyListeners();
    try {
      bool isVerified = await _authService.checkEmailVerificationStatus(email);
      _status = AuthStatus.unauthenticated; // Remain unauthenticated for now
      if (!isVerified) {
        _errorCode = _authService.lastEmailBounceCode;
        _errorMessage = _errorCode != null
            ? 'Email verification delivery bounced ($_errorCode).'
            : 'Email not verified yet. Please check your email and click the link.';
      }
      notifyListeners();
      return isVerified;
    } catch (e) {
      _status = AuthStatus.error;
      _errorMessage = 'An error occurred checking status: ${e.toString()}';
      notifyListeners();
      return false;
    }
  }

  int? registrationFailureStatus;

  Future<Map<String, dynamic>?> registerUser({
    required String email,
    required String password,
    required String nickname,
    required String userId,
    String? phone,
    String? name,
    String? invitedBy,
  }) async {
    registrationFailureStatus = null;
    _status = AuthStatus.loading;
    _errorMessage = '';
    notifyListeners();
    try {
      final userData = await _authService.registerUser(
        email: email,
        password: password,
        nickname: nickname,
        userId: userId,
        phone: phone,
        name: name,
        invitedBy: invitedBy,
      );
      if (userData != null) {
        // Registration successful, but DO NOT log in automatically.
        // User needs to login manually.
        _status = AuthStatus.unauthenticated;
        notifyListeners();
        // Return the user data (might contain user ID, etc.)
        return userData;
      }
    } on DioException catch (error) {
      registrationFailureStatus = error.response?.statusCode;
    } catch (_) {
      // The signup screen presents a localized fallback.
    }
    _status = AuthStatus.error;
    notifyListeners();
    return null;
  }

  // TODO: Add methods to wrap Firebase phone auth calls from AuthService if needed,
  // or handle them directly in the SignupScreen using AuthService.
  // Example:
  // Future<void> sendOtp(...) async { ... call _authService.sendOtpToPhone ... }
  // Future<bool> verifyOtp(...) async { ... call _authService.verifyOtp ... }

  Future<String?> registerVerifiedPhone(String idToken) async {
    final result = await _authService.registerVerifiedPhone(idToken);
    if (result.profile == null) {
      return result.error ?? 'PHONE_REGISTRATION_FAILED';
    }
    final previous = _userProfile;
    final updated = result.profile!;
    if (updated.googleLinked == null && previous?.googleLinked == true) {
      updated.googleLinked = true;
    }
    if (updated.appleLinked == null && previous?.appleLinked == true) {
      updated.appleLinked = true;
    }
    _userProfile = updated;
    await _hiveService.saveUserProfile(updated);
    notifyListeners();
    return null;
  }

  // --- Methods for local profile updates (Optimistic UI) ---

  void updateLocalNickname(String newNickname) {
    if (_userProfile != null) {
      _userProfile = _userProfile!.copyWith(nickname: newNickname);
      _hiveService.saveUserProfile(_userProfile!);
      notifyListeners();
    }
  }

  void updateLocalStatusMessage(String newStatusMessage) {
    if (_userProfile != null) {
      _userProfile = _userProfile!.copyWith(statusMessage: newStatusMessage);
      _hiveService.saveUserProfile(_userProfile!);
      notifyListeners();
    }
  }

  void updateLocalProfileImage(String newImageUrl) {
    if (_userProfile != null) {
      _userProfile = _userProfile!.copyWith(profileImageUrl: newImageUrl);
      _hiveService.saveUserProfile(_userProfile!);
      notifyListeners();
    }
  }

  // Update entire profile (useful when userId is set)
  void updateLocalProfile(UserProfile updatedProfile) {
    final previous = _userProfile;
    if (updatedProfile.googleLinked == null && previous?.googleLinked == true) {
      updatedProfile.googleLinked = true;
    }
    if (updatedProfile.appleLinked == null && previous?.appleLinked == true) {
      updatedProfile.appleLinked = true;
    }
    _userProfile = updatedProfile;
    _hiveService.saveUserProfile(updatedProfile);
    notifyListeners();
  }
}
