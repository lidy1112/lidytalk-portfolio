import 'dart:async';
import 'dart:convert'; // Import for jsonEncode
import 'dart:io' show File; // Import File
import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart'; // Import Dio
import 'package:http_parser/http_parser.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/models/chatroom.dart'; // Import Chatroom model
import 'package:lidytalk/services/socket_service.dart'; // Import SocketService
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/providers/locale_provider.dart';
// Import Firebase Messaging

class AuthService {
  // Singleton pattern setup
  static final AuthService _instance = AuthService._internal();
  factory AuthService() {
    return _instance;
  }
  AuthService._internal() {
    // Determine the base URL dynamically
    _baseUrl = _determineBaseUrl();
    // Initialize Dio with the determined base URL
    _dio = Dio(
      BaseOptions(
        baseUrl: _baseUrl,
        connectTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 15),
        sendTimeout: const Duration(seconds: 15),
      ),
    );
    _setupInterceptors();
  }

  final HiveService _hiveService = HiveService();
  late Dio _dio; // Dio instance
  late String _baseUrl; // Make _baseUrl non-final and initialize in constructor

  // Set the base URL directly (Temporarily reverted)
  static String _determineBaseUrl() {
    // Always use the production URL
    return AppConfig.baseUrl;
  }

  // Coalesce concurrent token refresh calls cleanly so waiters never deadlock on failure.
  Future<String?>? _refreshFuture;
  @visibleForTesting
  Future<String?> Function()? refreshRunnerForTest;
  void Function(String reason)? onSessionRevoked;
  String? lastLoginError;
  int? lastAddFriendStatusCode;
  String? lastAddFriendErrorMessage;
  String? lastAuthErrorCode;
  int? lastAuthStatusCode;
  String? lastEmailBounceCode;

  bool _isSessionReplacedError(dynamic data) {
    return data is Map && data['message'] == 'SESSION_REPLACED';
  }

  void _notifySessionRevoked(String reason) {
    final handler = onSessionRevoked;
    if (handler != null) {
      handler(reason);
    }
  }

  String get baseUrl => _baseUrl;
  Dio get dio => _dio; // Add getter for Dio instance

  // --- Interceptor Setup ---
  void _setupInterceptors() {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          // 로그인 및 토큰 갱신 요청에는 토큰 추가하지 않음
          if (options.path == '/auth/login' || options.path == '/auth/social' ||
              options.path == '/auth/refresh') {
            debugPrint('인터셉터: ${options.path} 엔드포인트에 토큰 추가 무시');
            return handler.next(options);
          }

          if (options.extra['retriedAfterRefresh'] == true &&
              options.headers.containsKey('Authorization')) {
            return handler.next(options);
          }

          debugPrint('인터셉터: 요청 전처리 - ${options.path}');

          // Try to get token and add to headers
          _hiveService
              .getAccessToken()
              .then((token) {
                if (token != null) {
                  options.headers['Authorization'] = 'Bearer $token';
                  debugPrint('인터셉터: 요청에 인증 토큰 추가됨');
                } else {
                  debugPrint('인터셉터: 인증 토큰 없음');
                }
                return handler.next(options);
              })
              .catchError((error) {
                debugPrint('인터셉터: 토큰 가져오기 오류 - $error');
                return handler.next(options);
              });
        },
        onResponse: (response, handler) {
          debugPrint(
            '인터셉터: 응답 성공 - ${response.requestOptions.path} (${response.statusCode})',
          );
          return handler.next(response);
        },
        onError: (DioException e, handler) async {
          debugPrint(
            '인터셉터: 오류 발생 - ${e.requestOptions.path} (${e.response?.statusCode})',
          );

          // 로그인/자격증명 검증 요청에는 토큰 갱신 로직 적용하지 않음
          if (e.requestOptions.path == '/auth/login' ||
              e.requestOptions.path == '/auth/register' ||
              e.requestOptions.path == '/auth/social' ||
              e.requestOptions.path == '/auth/change-password' ||
              e.requestOptions.path == '/auth/social/link') {
            debugPrint('인터셉터: 인증/자격검증 요청 오류는 갱신 시도하지 않고 그대로 반환');
            return handler.next(e);
          }

          // If the error is 401 Unauthorized, try to refresh the token unless this device session was replaced
          if (e.response?.statusCode == 401) {
            if (_isSessionReplacedError(e.response?.data)) {
              debugPrint('인터셉터: SESSION_REPLACED 감지, 강제 로그아웃 호출');
              _notifySessionRevoked('SESSION_REPLACED');
              return handler.next(e);
            }
            if (!e.requestOptions.headers.containsKey('Authorization') ||
                e.requestOptions.extra['retriedAfterRefresh'] == true) {
              debugPrint('인터셉터: 인증 헤더 없음 또는 이미 재시도됨 (${e.requestOptions.path}), 갱신 생략');
              return handler.next(e);
            }
            debugPrint('인터셉터: 401 오류 발생, 토큰 갱신 시도');

            // Check if the request is already a refresh attempt to avoid loops
            if (e.requestOptions.path == '/auth/refresh') {
              debugPrint('인터셉터: 토큰 갱신 요청 자체가 실패했습니다. 인증 오류로 처리합니다.');
              return handler.next(e);
            }

            try {
              // Call public refreshToken method now
              final newAccessToken = await refreshToken();
              if (newAccessToken != null) {
                debugPrint('인터셉터: 토큰 갱신 성공. 원래 요청 재시도 중...');

                // Check if the original request included FormData
                // FormData cannot be cloned, so propagate the original 401 cleanly.
                if (e.requestOptions.data is FormData) {
                  debugPrint(
                    "인터셉터: 토큰 갱신은 성공했지만, 원래 요청에 FormData가 포함되어 있어 재시도할 수 없습니다.",
                  );
                  return handler.next(e);
                }

                // Retry once with the new token
                e.requestOptions.headers = {
                  ...e.requestOptions.headers,
                  'Authorization': 'Bearer $newAccessToken',
                };
                e.requestOptions.extra['retriedAfterRefresh'] = true;
                final response = await _dio.fetch(e.requestOptions);
                return handler.resolve(response);
              } else {
                debugPrint("인터셉터: 토큰 갱신 실패, 요청 재시도 불가");
                // Could not refresh the token, continue with the error
                return handler.next(e);
              }
            } catch (refreshError) {
              debugPrint("인터셉터: 토큰 갱신 중 예외 발생: $refreshError");
              return handler.next(e);
            }
          } else {
            // If error is not 401, just continue with the error
            return handler.next(e);
          }
        },
      ),
    );

    // 디버깅을 위한 로그 인터셉터 추가
    if (kDebugMode) {
      _dio.interceptors.add(
        LogInterceptor(
          request: true,
          requestHeader: false,
          requestBody: false,
          responseHeader: false,
          responseBody: false,
          error: true,
        ),
      );
    }
  }

  // --- Token Refresh Logic ---
  // Make method public; coalesces concurrent callers via _refreshFuture.
  Future<String?> refreshToken() {
    final inFlight = _refreshFuture;
    if (inFlight != null) {
      return inFlight;
    }

    final future = _performTokenRefresh();
    _refreshFuture = future;
    return future.whenComplete(() {
      if (identical(_refreshFuture, future)) {
        _refreshFuture = null;
      }
    });
  }

  Future<String?> _performTokenRefresh() async {
    final override = refreshRunnerForTest;
    if (override != null) {
      return override();
    }

    final refreshToken = await _hiveService.getRefreshToken();
    if (refreshToken == null) {
      debugPrint("No refresh token found for refresh attempt.");
      return null;
    }

    debugPrint("Attempting to refresh token...");
    try {
      // Use a separate Dio instance or direct http call for refresh to avoid interceptor loop
      final response = await Dio(BaseOptions(baseUrl: _baseUrl)).post(
        '/auth/refresh',
        data: {
          'refreshToken': refreshToken,
          'deviceType': DevicePlatform.currentDeviceType(),
        },
      );

      if (response.statusCode == 200 && response.data['accessToken'] != null) {
        final newAccessToken = response.data['accessToken'];
        final newRefreshToken =
            response.data['refreshToken'] ??
            refreshToken; // Use new refresh token if provided
        await _hiveService.saveTokens(newAccessToken, newRefreshToken);
        debugPrint("Token refreshed successfully.");
        // Notify SocketService about the new token
        SocketService().updateAuthToken(newAccessToken);
        return newAccessToken;
      } else {
        debugPrint(
          "Refresh token API call failed: ${response.statusCode} ${response.data}",
        );
        return null;
      }
    } on DioException catch (e) {
      debugPrint("DioException during token refresh API call: ${e.response?.statusCode}");
      if (e.response?.statusCode == 401 ||
          e.response?.statusCode == 403 ||
          _isSessionReplacedError(e.response?.data)) {
        _notifySessionRevoked('SESSION_REPLACED');
      }
      return null;
    } catch (e) {
      debugPrint("Exception during token refresh API call: $e");
      return null;
    }
  }

  String _extractEmailErrorCode(DioException e) {
    final status = e.response?.statusCode;
    final data = e.response?.data;
    if (data is Map && data['code'] != null) {
      return data['code'].toString();
    }
    if (status == 409) return 'ALREADY_REGISTERED';
    if (status == 429) return 'EMAIL_RATE_LIMITED';
    final msg = data is Map ? data['message']?.toString().toLowerCase() ?? '' : '';
    if (msg.contains('mailbox full') || msg.contains('quota')) {
      return 'MAILBOX_FULL';
    }
    if (msg.contains('recipient') || msg.contains('rejected')) {
      return 'INVALID_RECIPIENT';
    }
    return 'EMAIL_DELIVERY_FAILED';
  }

  // --- Password Reset ---
  Future<bool> requestPasswordReset(String email, {String? locale}) async {
    const url = '/auth/request-password-reset';
    lastAuthErrorCode = null;
    lastAuthStatusCode = null;
    final payload = <String, dynamic>{
      'email': email,
      if (locale != null && locale.isNotEmpty) 'locale': locale,
    };
    debugPrint("--- Request Password Reset ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode(payload)}");
    try {
      final response = await _dio.post(url, data: payload);
      // Assuming 200 or 204 indicates success (backend might vary)
      return response.statusCode == 200 || response.statusCode == 204;
    } on DioException catch (e) {
      lastAuthStatusCode = e.response?.statusCode;
      lastAuthErrorCode = _extractEmailErrorCode(e);
      debugPrint('Error requesting password reset: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return false;
    } catch (e) {
      lastAuthErrorCode = 'EMAIL_DELIVERY_FAILED';
      debugPrint('Unexpected error requesting password reset: $e');
      return false;
    }
  }

  /// Changes the signed-in user's password. Returns `null` on success, or an
  /// error code/message (`'WRONG_CURRENT_PASSWORD'`, `'SAME_PASSWORD'`, etc.)
  /// on failure.
  Future<String?> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final validToken = await getValidAccessToken();
    if (validToken == null) {
      return 'SESSION_EXPIRED';
    }
    try {
      await _dio.post(
        '/auth/change-password',
        data: {
          'currentPassword': currentPassword,
          'newPassword': newPassword,
        },
      );
      return null;
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      final data = e.response?.data;
      final msg = data is Map ? data['message']?.toString() ?? '' : '';
      if (msg.toLowerCase().contains('current password')) {
        return 'WRONG_CURRENT_PASSWORD';
      }
      if (status == 401) {
        return 'SESSION_EXPIRED';
      }
      if (msg.toLowerCase().contains('different from current')) {
        return 'SAME_PASSWORD';
      }
      return msg.isNotEmpty ? msg : 'Failed to change password.';
    } catch (e) {
      return e.toString();
    }
  }

  // --- Existing Methods Refactored for Dio ---

  Future<String?> getToken() async {
    return await getValidAccessToken();
  }

  Future<bool> requestEmailVerification(String email, {String? locale}) async {
    lastAuthErrorCode = null;
    lastAuthStatusCode = null;
    lastEmailBounceCode = null;
    try {
      final response = await _dio.post(
        '/auth/request-verification',
        data: {
          'email': email,
          if (locale != null && locale.isNotEmpty) 'locale': locale,
        },
      );

      debugPrint(
        'Email verification response: ${response.statusCode} ${response.data}',
      );

      return response.statusCode == 200 ||
          response.statusCode == 201 ||
          response.statusCode == 202 ||
          response.statusCode == 204;
    } on DioException catch (e) {
      lastAuthStatusCode = e.response?.statusCode;
      lastAuthErrorCode = _extractEmailErrorCode(e);
      debugPrint(
        'Error requesting email verification: ${e.response?.statusCode} ${e.response?.data}',
      );
      return false;
    } catch (e) {
      lastAuthErrorCode = 'EMAIL_DELIVERY_FAILED';
      debugPrint('Error requesting email verification: $e');
      return false;
    }
  }

  Future<bool> checkEmailVerificationStatus(String email) async {
    lastEmailBounceCode = null;
    try {
      final response = await _dio.get(
        '/auth/verification-status',
        queryParameters: {'email': email},
      );
      if (response.statusCode == 200 && response.data is Map) {
        final data = response.data as Map;
        if (data['bounced'] == true || data['bounceCode'] != null) {
          lastEmailBounceCode =
              data['bounceCode']?.toString() ?? 'MAILBOX_FULL';
        }
        return data['isVerified'] == true;
      }
      return false;
    } catch (e) {
      debugPrint('Error checking email verification status: $e');
      return false;
    }
  }

  // Check if userId is available
  Future<bool> checkUserIdAvailable(String userId) async {
    try {
      final response = await _dio.get(
        '/auth/check-userid',
        queryParameters: {'userId': userId},
      );
      if (response.statusCode == 200) {
        return response.data['available'] ?? false;
      }
      return false;
    } catch (e) {
      debugPrint('Error checking userId availability: $e');
      return false;
    }
  }

  Future<Map<String, dynamic>?> registerUser({
    required String email,
    required String password,
    required String nickname,
    required String userId,
    String? phone,
    String? name,
    String? invitedBy,
  }) async {
    final cleanInviter = invitedBy?.trim().replaceFirst(RegExp(r'^@+'), '');
    final body = {
      'email': email,
      'password': password,
      'nickname': nickname,
      'userId': userId,
      if (phone != null && phone.isNotEmpty) 'phone': phone,
      if (name != null && name.isNotEmpty) 'name': name,
      if (cleanInviter != null && cleanInviter.isNotEmpty)
        'invitedBy': cleanInviter,
    };
    final response = await _dio.post('/auth/register', data: body);
    if (response.statusCode == 200 || response.statusCode == 201) {
      return response.data;
    }
    return null;
  }

  Future<bool> login(String email, String password) async {
    lastLoginError = null;
    try {
      debugPrint('로그인 시도 중...');

      final response = await _dio.post(
        '/auth/login',
        data: {
          'email': email,
          'password': password,
          'deviceType': DevicePlatform.currentDeviceType(),
        },
      );

      debugPrint('로그인 응답 코드: ${response.statusCode}');

      if (response.statusCode == 200) {
        final data = response.data;
        if (data.containsKey('accessToken') &&
            data.containsKey('refreshToken')) {
          debugPrint('액세스 토큰 및 리프레시 토큰 확인됨, 토큰 저장 중...');

          await _hiveService.saveTokens(
            data['accessToken'], // First argument: Access Token
            data['refreshToken'], // Second argument: Refresh Token
          );

          debugPrint('토큰 저장 완료');

          return true;
        } else {
          debugPrint('토큰 데이터 누락됨: ${data.keys}');
        }
      } else {
        debugPrint('로그인 실패, 응답 코드: ${response.statusCode}');
        lastLoginError = 'Unexpected status (${response.statusCode})';
      }

      await _hiveService.deleteTokens();
      return false;
    } on DioException catch (e) {
      debugPrint('로그인 중 Dio 예외 발생: ${e.type}, ${e.message}');
      final status = e.response?.statusCode;
      if (status != null) {
        debugPrint('에러 응답 코드: $status, body: ${e.response?.data}');
        if (status != 401) {
          final data = e.response?.data;
          final rawMsg = data is Map ? data['message'] : data;
          final detail = rawMsg is List ? rawMsg.join(', ') : rawMsg?.toString();
          lastLoginError = detail != null && detail.isNotEmpty
              ? 'Login error ($status): $detail'
              : 'Login error ($status)';
        }
      } else {
        lastLoginError = 'Connection error (${e.type.name})';
      }
      await _hiveService.deleteTokens();
      return false;
    } catch (e) {
      debugPrint('로그인 중 예외 발생: $e');
      lastLoginError = 'Login error: $e';
      await _hiveService.deleteTokens();
      return false;
    }
  }

  Future<void> logout({bool notifyServer = true}) async {
    final token = await _hiveService.getAccessToken();
    if (notifyServer && token != null) {
      try {
        await _dio.post(
          '/auth/logout',
          data: {'deviceType': DevicePlatform.currentDeviceType()},
        );
        debugPrint('Successfully logged out from backend.');
      } catch (e) {
        debugPrint('Error calling backend logout API: ${e.toString()}');
      }
    }
    // Disconnect socket and clear all per-account local state cleanly.
    SocketService().disconnect();
    SocketService().disposeStreams();
    await _hiveService.deleteTokens();
    await _hiveService.deleteUserProfile();
    await _hiveService.clearUserSessionData();
    await SettingsService().clearHideNotificationPreview();
  }

  Future<bool> isLoggedIn() async {
    final token = await _hiveService.getAccessToken();
    return token != null;
  }

  Future<Map<String, dynamic>?> getUserProfile() async {
    // 이미 진행 중인 요청이 있으면 해당 Future 반환
    if (_profileSyncFuture != null) {
      debugPrint('[AuthService] 프로필 조회 요청이 이미 진행 중입니다. 기존 Future를 반환합니다.');
      return _profileSyncFuture!;
    }

    _profileSyncFuture = _getUserProfileInternal();
    try {
      return await _profileSyncFuture!;
    } finally {
      _profileSyncFuture = null;
    }
  }

  Future<Map<String, dynamic>?> _getUserProfileInternal() async {
    // No need to manually add token, interceptor handles it
    try {
      final response = await _dio.get('/users/me/profile');
      if (response.statusCode == 200) {
        return response.data;
      } else {
        debugPrint(
          'Failed to get user profile. Status: ${response.statusCode}, Body: ${response.data}',
        );
        return null;
      }
    } on DioException catch (error) {
      final data = error.response?.data;
      final missingUser =
          error.response?.statusCode == 404 &&
          data is Map &&
          data['message'] is String &&
          RegExp(r'^User with ID .+ not found\.$').hasMatch(data['message']);
      if (missingUser || error.response?.statusCode == 401) rethrow;
      debugPrint('Error getting user profile: $error');
      return null;
    } catch (error) {
      debugPrint('Error getting user profile: $error');
      return null;
    }
  }

  // 진행 중인 친구 동기화 Future 캐싱
  Future<List<Friend>>? _friendsSyncFuture;
  // 진행 중인 즐겨찾기 친구 동기화 Future 캐싱
  Future<List<Friend>>? _favoritesSyncFuture;
  // 진행 중인 프로필 조회 Future 캐싱
  Future<Map<String, dynamic>?>? _profileSyncFuture;
  // 진행 중인 FCM 토큰 업데이트 Future 캐싱
  Future<bool>? _fcmTokenSyncFuture;
  final StreamController<List<Friend>> _newlyRegisteredFriendsController =
      StreamController<List<Friend>>.broadcast();

  Stream<List<Friend>> get newlyRegisteredFriendsStream =>
      _newlyRegisteredFriendsController.stream;

  Future<void> saveFriendSnapshot(Friend friend) async {
    await _hiveService.saveFriends([friend]);
  }

  Future<List<Friend>> getFriends() async {
    // 이미 동기화가 진행 중이면 해당 Future 반환
    if (_friendsSyncFuture != null) {
      debugPrint('** AuthService: 친구 목록 동기화가 이미 진행 중입니다. 기존 Future를 반환합니다.');
      return _friendsSyncFuture!;
    }

    _friendsSyncFuture = _getFriendsInternal();
    try {
      return await _friendsSyncFuture!;
    } finally {
      _friendsSyncFuture = null;
    }
  }

  Future<List<Friend>> _getFriendsInternal() async {
    try {
      // A canonical snapshot also repairs old rows whose FK was cleared
      // without updating the friend timestamp when an account was withdrawn.
      final response = await _dio.get('/friends');
      if (response.statusCode == 200) {
        final previousFriends = await _hiveService.getFriends();
        final previousById = {for (final f in previousFriends) f.id: f};
        final data = response.data;
        final dynamic rows = data is Map ? data['updated'] : data;
        if (rows is! List) throw const FormatException('Invalid friends response');
        final deletedIds = data is Map && data['deletedIds'] is List
            ? Set<String>.from(data['deletedIds'] as List)
            : <String>{};
        final friends = rows
            .where((row) => row['deletedAt'] == null)
            .map((row) => Friend.fromJson(Map<String, dynamic>.from(row)))
            .where((friend) => !deletedIds.contains(friend.id))
            .toList();
        final newlyRegistered = friends.where((friend) {
          final linkedId = friend.linkedUserId;
          if (linkedId == null || linkedId.isEmpty) return false;
          final prev = previousById[friend.id];
          return prev != null &&
              (prev.linkedUserId == null || prev.linkedUserId!.isEmpty);
        }).toList();
        await _hiveService.replaceFriends(friends);
        if (newlyRegistered.isNotEmpty &&
            !_newlyRegisteredFriendsController.isClosed) {
          _newlyRegisteredFriendsController.add(newlyRegistered);
        }
        return await _hiveService.getFriends();
      }
    } catch (error) {
      debugPrint('Friend snapshot refresh failed: $error');
    }
    return await _hiveService.getFriends();
  }

  Future<({UserProfile? profile, String? error})> registerVerifiedPhone(
    String idToken,
  ) async {
    try {
      final response = await _dio.patch(
        '/users/me/phone',
        data: {'idToken': idToken},
      );
      if (response.statusCode == 200 && response.data is Map) {
        final profile = UserProfile.fromJson(
          Map<String, dynamic>.from(response.data as Map),
        );
        return (profile: profile, error: null);
      }
      return (profile: null, error: 'PHONE_REGISTRATION_FAILED');
    } on DioException catch (error) {
      final data = error.response?.data;
      final serverMsg = data is Map ? data['message']?.toString() : null;
      return (
        profile: null,
        error: serverMsg?.isNotEmpty == true
            ? serverMsg!
            : 'PHONE_REGISTRATION_FAILED',
      );
    } catch (_) {
      return (profile: null, error: 'PHONE_REGISTRATION_FAILED');
    }
  }

  Future<bool> updateNickname(String nickname) async {
    try {
      final response = await _dio.patch(
        '/users/me/nickname',
        data: {'nickname': nickname},
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('Error updating nickname (after potential retry): $e');
      return false;
    }
  }

  Future<bool> updateStatusMessage(String statusMessage) async {
    try {
      final response = await _dio.patch(
        '/users/me/status-message',
        data: {'statusMessage': statusMessage},
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('Error updating status message (after potential retry): $e');
      return false;
    }
  }

  // Set userId (only if currently empty)
  Future<UserProfile?> setUserId(String userId) async {
    const url = '/users/me/userid';
    debugPrint("--- Set userId Request ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode({'userId': userId})}");

    try {
      final response = await _dio.patch(url, data: {'userId': userId});

      debugPrint("--- Set userId Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      if (response.statusCode == 200 && response.data != null) {
        return UserProfile.fromJson(response.data);
      } else {
        debugPrint('Failed to set userId (Status: ${response.statusCode})');
        return null;
      }
    } on DioException catch (e) {
      debugPrint('Error setting userId: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      rethrow; // Re-throw to handle specific errors (409 Conflict, etc.)
    } catch (e) {
      debugPrint('Unexpected error setting userId: $e');
      return null;
    }
  }

  Future<UserProfile?> updateProfileImage(File imageFile) async {
    try {
      // Refresh an expired token before constructing single-use FormData.
      await getValidAccessToken();
      String fileName = imageFile.path.split('/').last;
      FormData formData = FormData.fromMap({
        "image": await MultipartFile.fromFile(
          imageFile.path,
          filename: fileName,
          contentType: MediaType("image", "jpeg"), // Adjust as needed
        ),
      });
      final response = await _dio.post(
        '/users/me/profile-image',
        data: formData,
      );
      if (response.statusCode == 200) {
        return UserProfile.fromJson(response.data);
      } else {
        debugPrint(
          'Failed to upload profile image. Status: ${response.statusCode}, Body: ${response.data}',
        );
        return null;
      }
    } catch (e) {
      debugPrint('Error uploading profile image (after potential retry): $e');
      return null;
    }
  }

  Future<bool> deleteFriend(String friendId) async {
    try {
      final response = await _dio.delete('/friends/$friendId');
      final ok = response.statusCode == 200 || response.statusCode == 204;
      if (ok) {
        await _hiveService.removeFriendById(friendId);
      }
      return ok;
    } catch (e) {
      debugPrint('Error deleting friend (after potential retry): $e');
      return false;
    }
  }

  Future<bool> blockFriend(String friendId, bool isBlocked) async {
    try {
      final response = await _dio.patch(
        '/friends/$friendId/block',
        data: {'isBlocked': isBlocked},
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('Error blocking friend (after potential retry): $e');
      return false;
    }
  }

  // Updated return type to Chatroom?
  Future<Chatroom?> createOrGetChatroom(
    List<String> participantUserIds,
    String? chatroomName, // Allow null for name
  ) async {
    if (participantUserIds.length != 2 ||
        participantUserIds[0] == participantUserIds[1]) {
      debugPrint(
        'Error creating chatroom: Exactly two distinct participant IDs are required.',
      );
      return null;
    }
    try {
      // Explicitly type the map as Map<String, dynamic>
      final Map<String, dynamic> requestData = {
        'participantUserIds': participantUserIds,
      };
      if (chatroomName != null) {
        requestData['name'] = chatroomName; // Only include name if not null
      }
      final response = await _dio.post('/chatrooms', data: requestData);
      if ((response.statusCode == 200 || response.statusCode == 201) &&
          response.data != null) {
        debugPrint('Chatroom created/retrieved successfully: ${response.data}');
        // Parse the response into a Chatroom object
        try {
          return Chatroom.fromJson(response.data);
        } catch (e) {
          debugPrint('Error parsing chatroom response: $e');
          return null; // Return null if parsing fails
        }
      } else {
        debugPrint(
          'Failed to create/get chatroom. Status: ${response.statusCode}, Body: ${response.data}',
        );
        return null;
      }
    } catch (e) {
      debugPrint('Error creating/getting chatroom (after potential retry): $e');
      return null;
    }
  }

  // --- Delete Account ---
  Future<bool> deleteAccount() async {
    // Interceptor handles adding the auth token
    try {
      final response = await _dio.delete('/users/me');
      // Assuming 200 or 204 indicates successful deletion
      return response.statusCode == 200 || response.statusCode == 204;
    } catch (e) {
      debugPrint('Error deleting account (after potential retry): $e');
      return false;
    }
  }

  // --- Search User by Phone ---
  Future<UserProfile?> searchUserByPhone(String phoneNumber) async {
    // Ensure phone number is formatted correctly if needed (e.g., remove hyphens)
    // The backend might handle various formats, or expect a specific one.
    // Assuming backend handles '+' and digits.
    final String formattedPhone = phoneNumber.replaceAll(
      RegExp(r'\D'),
      '',
    ); // Basic normalization
    final url = '/users/search/phone';
    debugPrint("--- Search User by Phone Request ---");
    debugPrint("URL: $url?phone=$formattedPhone");

    try {
      final response = await _dio.get(
        url,
        queryParameters: {
          'phone': formattedPhone,
        }, // Pass phone as query parameter
      );
      if (response.statusCode == 200 && response.data != null) {
        debugPrint("User found: ${response.data}");
        return UserProfile.fromJson(response.data);
      } else {
        // Handle cases where user is not found but API returns 200 with null/empty data
        debugPrint('User not found (Status: ${response.statusCode})');
        return null;
      }
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) {
        debugPrint('User not found (404)');
        return null; // Explicitly return null for 404
      }
      debugPrint('Error searching user by phone: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return null; // Return null on other errors as well
    } catch (e) {
      debugPrint('Unexpected error searching user by phone: $e');
      return null;
    }
  }

  // --- Search Users by userId ---
  Future<List<UserProfile>> searchUsersByUserId(
    String query, {
    int limit = 10,
  }) async {
    final url = '/friends/search-by-userid';
    debugPrint("--- Search Users by userId Request ---");
    debugPrint("URL: $url");
    debugPrint("Query: $query, Limit: $limit");

    try {
      final response = await _dio.get(
        url,
        queryParameters: {'query': query, 'limit': limit},
      );

      debugPrint("--- Search Users by userId Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      if (response.statusCode == 200 && response.data is List) {
        List<dynamic> jsonList = response.data;
        return jsonList.map((json) => UserProfile.fromJson(json)).toList();
      } else {
        debugPrint(
          'Failed to search users by userId (Status: ${response.statusCode})',
        );
        return [];
      }
    } on DioException catch (e) {
      debugPrint('Error searching users by userId: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return [];
    } catch (e) {
      debugPrint('Unexpected error searching users by userId: $e');
      return [];
    }
  }

  Future<int?> addContactFriends(List<Map<String, dynamic>> friends) async {
    try {
      final response = await _dio.post('/friends', data: {'friends': friends});
      if ((response.statusCode == 200 || response.statusCode == 201) &&
          response.data is List) {
        return (response.data as List).length;
      }
    } on DioException catch (error) {
      debugPrint('Could not import contact friends: ${error.type}');
    }
    return null;
  }

  // --- Add Friend by userId ---
  Future<Friend?> addFriendByUserId(String userId) async {
    const url = '/friends/add-by-userid';
    lastAddFriendStatusCode = null;
    lastAddFriendErrorMessage = null;
    debugPrint("--- Add Friend by userId Request ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode({'userId': userId})}");

    try {
      final response = await _dio.post(url, data: {'userId': userId});

      debugPrint("--- Add Friend by userId Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      if (response.statusCode == 200 && response.data != null) {
        return Friend.fromJson(response.data);
      } else {
        debugPrint(
          'Failed to add friend by userId (Status: ${response.statusCode})',
        );
        return null;
      }
    } on DioException catch (e) {
      lastAddFriendStatusCode = e.response?.statusCode;
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        lastAddFriendErrorMessage = data['message'].toString();
      }
      debugPrint('Error adding friend by userId: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return null;
    } catch (e) {
      debugPrint('Unexpected error adding friend by userId: $e');
      return null;
    }
  }

  // --- Add Friend by ID ---
  Future<Friend?> addFriendById(String friendUserId) async {
    const url = '/friends/add-by-id';
    lastAddFriendStatusCode = null;
    lastAddFriendErrorMessage = null;
    debugPrint("--- Add Friend by ID Request ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode({'friendUserId': friendUserId})}");

    try {
      final response = await _dio.post(
        url,
        data: {'friendUserId': friendUserId},
      );

      debugPrint("--- Add Friend by ID Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      // The idempotent endpoint returns 200; accept legacy 201 responses too.
      if ((response.statusCode == 200 || response.statusCode == 201) &&
          response.data != null) {
        return Friend.fromJson(response.data);
      } else {
        // Handle other potential success codes or specific error responses from backend
        debugPrint('Failed to add friend (Status: ${response.statusCode})');
        return null;
      }
    } on DioException catch (e) {
      lastAddFriendStatusCode = e.response?.statusCode;
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        lastAddFriendErrorMessage = data['message'].toString();
      }
      debugPrint('Error adding friend by ID: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
        // Optionally parse and return specific error message from backend
      }
      return null;
    } catch (e) {
      debugPrint('Unexpected error adding friend by ID: $e');
      return null;
    }
  }

  // --- Update FCM Token ---
  Future<bool> updateFcmToken(
    String? fcmToken, {
    String? voipToken,
    String? locale,
  }) async {
    // 이미 진행 중인 요청이 있으면 해당 Future 반환 (단, VoIP 토큰 단독 업데이트는 별도 전송 허용)
    if (_fcmTokenSyncFuture != null && voipToken == null) {
      debugPrint('[AuthService] FCM 토큰 업데이트 요청이 이미 진행 중입니다. 기존 Future를 반환합니다.');
      return _fcmTokenSyncFuture!;
    }

    final future = _updateFcmTokenInternal(
      fcmToken,
      voipToken: voipToken,
      locale: locale,
    );
    if (voipToken == null) {
      _fcmTokenSyncFuture = future;
    }
    try {
      return await future;
    } finally {
      if (identical(_fcmTokenSyncFuture, future)) {
        _fcmTokenSyncFuture = null;
      }
    }
  }

  Future<bool> _updateFcmTokenInternal(
    String? fcmToken, {
    String? voipToken,
    String? locale,
  }) async {
    try {
      final resolvedLocale = (locale != null && locale.trim().isNotEmpty)
          ? locale.trim()
          : await LocaleProvider.resolveSavedLocaleTag();
      final response = await _dio.patch(
        '/users/me/fcm-token',
        data: {
          if (fcmToken != null) 'fcmToken': fcmToken,
          'deviceType': DevicePlatform.currentDeviceType(),
          'platform': DevicePlatform.currentPlatformName(),
          if (voipToken != null && voipToken.trim().isNotEmpty)
            'voipToken': voipToken.trim(),
          if (resolvedLocale.isNotEmpty) 'locale': resolvedLocale,
        },
      );
      if (response.statusCode == 200) {
        debugPrint(
          "[AuthService] FCM token updated successfully on server.",
        ); // 로그 수정
        return true;
      } else {
        debugPrint(
          '[AuthService] Failed to update FCM token. Status: ${response.statusCode}, Body: ${response.data}', // 로그 수정
        );
        return false;
      }
    } catch (e) {
      debugPrint(
        '[AuthService] Error updating FCM token (after potential retry): $e',
      ); // 로그 수정
      // Log the specific error if available (e.g., DioException)
      if (e is DioException) {
        debugPrint(
          '[AuthService] DioException details: ${e.response?.data}',
        ); // 로그 추가
      }
      return false;
    }
  }

  /// Syncs the user's preferred UI/notification locale for the current device session.
  Future<bool> updateLocale(String locale) async {
    final trimmed = locale.trim();
    if (trimmed.isEmpty) return false;
    try {
      final response = await _dio.patch(
        '/users/me/locale',
        data: {
          'locale': trimmed,
          'deviceType': DevicePlatform.currentDeviceType(),
        },
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('[AuthService] Error updating preferred locale: $e');
      return false;
    }
  }

  // --- Get Favorite Friends ---
  Future<List<Friend>> getFavoriteFriends() async {
    // 이미 동기화가 진행 중이면 해당 Future 반환
    if (_favoritesSyncFuture != null) {
      debugPrint(
        '** AuthService: 즐겨찾기 친구 목록 동기화가 이미 진행 중입니다. 기존 Future를 반환합니다.',
      );
      return _favoritesSyncFuture!;
    }

    _favoritesSyncFuture = _getFavoriteFriendsInternal();
    try {
      return await _favoritesSyncFuture!;
    } finally {
      _favoritesSyncFuture = null;
    }
  }

  Future<List<Friend>> _getFavoriteFriendsInternal() async {
    const url = '/friends/favorites';
    debugPrint("--- Get Favorite Friends Request ---");
    debugPrint("URL: $url (GET)");
    try {
      final response = await _dio.get(url);
      debugPrint("--- Get Favorite Friends Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      // debugPrint("Response Body: ${response.data}"); // Can be verbose
      if (response.statusCode == 200 && response.data is List) {
        List<dynamic> jsonList = response.data;
        List<Friend> friends = jsonList
            .map((json) => Friend.fromJson(json))
            .toList();
        return friends;
      } else {
        debugPrint(
          'Failed to get favorite friends list. Status: ${response.statusCode}, Body: ${response.data}',
        );
        return [];
      }
    } on DioException catch (e) {
      debugPrint('Error getting favorite friends list: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return [];
    } catch (e) {
      debugPrint('Unexpected error getting favorite friends list: $e');
      return [];
    }
  }

  // --- Toggle Friend Favorite Status ---
  // Accepts the target favorite state
  Future<bool> toggleFavoriteFriend(String friendId, bool isFavorite) async {
    final url = '/friends/$friendId/favorite';
    final requestBody = {'isFavorite': isFavorite};
    debugPrint("--- Toggle Favorite Friend Request ---");
    debugPrint("URL: $url (PATCH)");
    debugPrint("Body: ${jsonEncode(requestBody)}"); // Log the request body
    try {
      // Send the target state in the request body
      final response = await _dio.patch(url, data: requestBody);
      debugPrint("--- Toggle Favorite Friend Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}"); // Log the response body
      // Assuming 200 OK indicates success
      return response.statusCode == 200;
    } on DioException catch (e) {
      debugPrint('Error toggling favorite status: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return false;
    } catch (e) {
      debugPrint('Unexpected error toggling favorite status: $e');
      return false;
    }
  }

  // AuthService 클래스에 추가할 메서드
  Future<String?> getValidAccessToken() async {
    // 기존 액세스 토큰 가져오기
    String? accessToken = await _hiveService.getAccessToken();

    // 토큰이 없으면 null 반환
    if (accessToken == null) {
      return null;
    }

    // 토큰 만료 여부 확인
    if (isTokenExpired(accessToken)) {
      return refreshToken();
    }

    // 토큰이 유효하면 그대로 반환
    return accessToken;
  }

  // JWT 토큰 만료 여부 확인 메서드
  bool isTokenExpired(String token) {
    try {
      // JWT 토큰 구조: header.payload.signature
      final parts = token.split('.');
      if (parts.length != 3) return true;

      // base64 디코딩 (패딩 조정)
      String payload = parts[1];
      while (payload.length % 4 != 0) {
        payload += '=';
      }

      final normalized = base64Url.normalize(payload);
      final decoded = utf8.decode(base64Url.decode(normalized));
      final payloadMap = json.decode(decoded);

      // exp 필드로 만료 시간 확인 (초 단위 timestamp)
      if (!payloadMap.containsKey('exp')) return true;

      final expiry = DateTime.fromMillisecondsSinceEpoch(
        (payloadMap['exp'] as int) * 1000,
      );

      // 만료 5분 전부터는 갱신 대상으로 간주
      return DateTime.now().isAfter(expiry.subtract(Duration(minutes: 5)));
    } catch (e) {
      debugPrint('Token parsing error: $e');
      return true; // Consider expired on parsing error
    }
  }
}
