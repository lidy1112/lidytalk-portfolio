import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:livekit_client/livekit_client.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/utils/system_message_labels.dart';

class VideoCallService {
  static final VideoCallService _instance = VideoCallService._internal();
  factory VideoCallService() => _instance;
  VideoCallService._internal();

  int _activeCallCount = 0;

  bool get isInCall => _activeCallCount > 0;

  void markCallStarted() {
    _activeCallCount++;
  }

  void markCallEnded() {
    if (_activeCallCount > 0) {
      _activeCallCount--;
    }
  }

  Future<Room?> joinRoom(String roomName, String token) async {
    try {
      final room = Room();

      await room.connect(AppConfig.liveKitUrl, token);
      debugPrint('Connected to LiveKit room: $roomName');

      return room;
    } catch (e) {
      debugPrint('Error connecting to LiveKit: $e');
      return null;
    }
  }

  // LiveKit 접속 토큰 발급
  Future<String?> getLiveKitToken(
    String roomName,
    String participantName,
  ) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/token',
        data: {'roomName': roomName, 'participantName': participantName},
      );

      if (response.statusCode == 200 || response.statusCode == 201) {
        return response.data['token'] ?? response.data['accessToken'];
      }
      return null;
    } catch (e) {
      debugPrint('Error getting LiveKit token: $e');
      return null;
    }
  }

  // 영상/음성통화 초대 알림 발송
  Future<bool> sendInvite(
    String targetUserId,
    String roomName, {
    bool audioOnly = false,
  }) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/invite',
        data: {
          'targetUserId': targetUserId,
          'roomName': roomName,
          if (audioOnly) 'callType': 'audio',
        },
      );

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('Error sending video call invite: $e');
      return false;
    }
  }

  // 영상통화 거절/취소 알림 발송
  Future<bool> sendDecline(String targetUserId, String roomName) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/decline',
        data: {
          'callerId': targetUserId, // 서버 스펙: callerId (거절 대상 = 원 발신자)
          'roomName': roomName,
        },
      );

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('Error sending video call decline: $e');
      return false;
    }
  }

  // 영상/음성통화 수락 알림 발송
  Future<bool> sendAccept(
    String targetUserId,
    String roomName, {
    bool audioOnly = false,
  }) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/accept',
        data: {
          'targetUserId': targetUserId,
          'roomName': roomName,
          if (audioOnly) 'callType': 'audio',
        },
      );

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('Error sending video call accept: $e');
      return false;
    }
  }

  /// 통화 연결 후 서버 자동 녹음/녹화 시작 요청
  Future<Map<String, dynamic>?> startCallRecording(
    String roomName, {
    bool audioOnly = false,
    String? peerUserId,
  }) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/recording/start',
        data: {
          'roomName': roomName,
          'callType': audioOnly ? 'audio' : 'video',
          if (peerUserId != null) 'peerUserId': peerUserId,
        },
      );
      if (response.statusCode == 200 && response.data is Map) {
        return Map<String, dynamic>.from(response.data as Map);
      }
      return null;
    } catch (e) {
      debugPrint('Error starting call recording: $e');
      return null;
    }
  }

  Future<bool> ensureCallPermissions(
    BuildContext context, {
    required bool audioOnly,
  }) async {
    if (kIsWeb || !(Platform.isAndroid || Platform.isIOS)) {
      return true;
    }
    final permissions = <Permission>[
      Permission.microphone,
      if (!audioOnly) Permission.camera,
    ];
    final statuses = await permissions.request();
    final allGranted = statuses.values.every(
      (s) => s.isGranted || s.isLimited,
    );
    if (allGranted) return true;
    if (!context.mounted) return false;
    final permanentlyDenied = statuses.values.any((s) => s.isPermanentlyDenied);
    final message = SystemMessageLabels.permissionRequiredForCall(
      context,
      audioOnly: audioOnly,
    );
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        action: permanentlyDenied
            ? SnackBarAction(
                label: 'Settings',
                onPressed: openAppSettings,
              )
            : null,
      ),
    );
    return false;
  }

  /// 통화 종료 알림 및 녹음/녹화 마무리 요청
  Future<bool> endCall(String roomName, {String? peerUserId}) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/end',
        data: {
          'roomName': roomName,
          if (peerUserId != null) 'peerUserId': peerUserId,
        },
      );
      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('Error ending call: $e');
      return false;
    }
  }

  /// Pro 전용 실시간 통화 번역 시작 요청
  Future<({bool ok, bool proRequired, String? targetLang, String? error})>
      startCallTranslation(
    String roomName, {
    required String targetLang,
    String? sourceLang,
    String? peerUserId,
  }) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/call-translation/start',
        data: {
          'roomName': roomName,
          'targetLang': targetLang,
          if (sourceLang != null && sourceLang.isNotEmpty)
            'sourceLang': sourceLang,
          if (peerUserId != null && peerUserId.isNotEmpty)
            'peerUserId': peerUserId,
          'includeSelf': true,
        },
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = response.data;
        final resolvedLang =
            data is Map ? data['targetLang']?.toString() : targetLang;
        return (
          ok: true,
          proRequired: false,
          targetLang: resolvedLang,
          error: null,
        );
      }
      return (ok: false, proRequired: false, targetLang: null, error: 'failed');
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      final body = e.response?.data;
      final code = body is Map ? body['code']?.toString() : null;
      if (status == 403 && code == 'PRO_REQUIRED') {
        return (
          ok: false,
          proRequired: true,
          targetLang: null,
          error: 'PRO_REQUIRED',
        );
      }
      return (
        ok: false,
        proRequired: false,
        targetLang: null,
        error: e.message ?? 'Error',
      );
    } catch (e) {
      return (
        ok: false,
        proRequired: false,
        targetLang: null,
        error: e.toString(),
      );
    }
  }

  /// 실시간 통화 번역 중지 요청
  Future<bool> stopCallTranslation(String roomName) async {
    try {
      final response = await AuthService().dio.post(
        '/livekit/call-translation/stop',
        data: {'roomName': roomName},
      );
      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('Error stopping call translation: $e');
      return false;
    }
  }
}
