import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';
import 'dart:async'; // ensure async is imported for StreamSubscription
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:livekit_client/livekit_client.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/main.dart' show isCallKitAllowedForCurrentRegion;
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/sound_effect_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/utils/system_message_labels.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:provider/provider.dart';

class VideoCallScreen extends StatefulWidget {
  final String roomName;
  final String participantIdentity;
  final String token;
  final String? targetUserId; // 상대방 ID (발신 시 취소 알림용)
  final String? callerName; // 상대방 이름 (화면에 표시용)
  final bool audioOnly;
  final bool isCaller;

  const VideoCallScreen({
    super.key,
    required this.roomName,
    required this.participantIdentity,
    required this.token,
    this.targetUserId,
    this.callerName,
    this.audioOnly = false,
    this.isCaller = true,
  });

  @override
  State<VideoCallScreen> createState() => _VideoCallScreenState();
}

class _VideoCallScreenState extends State<VideoCallScreen>
    with WidgetsBindingObserver {
  Room? _room;
  EventsListener<RoomEvent>? _listener;
  LocalVideoTrack? _localTrack;
  RemoteVideoTrack? _remoteTrack;
  StreamSubscription<RemoteMessage>? _fcmSubscription;
  StreamSubscription<Map<String, dynamic>>? _callSocketSubscription;
  Timer? _callTimer;
  Timer? _recordingRetryTimer;
  int _connectedSeconds = 0;
  int _recordedSeconds = 0;
  Timer? _recordingTimer;
  bool _hasConnectedWithPeer = false;
  bool _isRecording = false;
  bool _isRecordingStarting = false;
  bool _recordingRequestSent = false;
  bool _isFrontCamera = true;
  bool _isEndingBySignal = false;
  bool _callTranslationEnabled = false;
  bool _isTogglingTranslation = false;
  final List<({String id, String speakerId, String speakerName, String originalText, String translatedText, String sourceLang, String targetLang, int expiresAtMs})> _captions = [];
  Timer? _captionPruneTimer;
  BuildContext? _audioPickerContext;
  late bool _audioOnlyMode = widget.audioOnly;

  bool _isHumanParticipant(RemoteParticipant p) =>
      p.kind.name.toUpperCase() != 'EGRESS' &&
      p.kind.name.toUpperCase() != 'AGENT' &&
      !p.identity.startsWith('EG_') &&
      !p.identity.startsWith('TR_');

  Iterable<RemoteParticipant> get _humanRemoteParticipants =>
      (_room?.remoteParticipants.values ?? const []).where(_isHumanParticipant);

  void _onPeerConnected() {
    _hasConnectedWithPeer = true;
    SoundEffectService().stop();
    _callTimer ??= Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _connectedSeconds++);
    });
    _recordingRetryTimer?.cancel();
    _recordingRequestSent = false;
    unawaited(_ensureCallRecordingStarted());
  }

  Future<void> _ensureCallRecordingStarted({int attempt = 0}) async {
    if (!mounted || _isRecording || _recordingRequestSent) return;
    _recordingRequestSent = true;
    final res = await VideoCallService().startCallRecording(
      widget.roomName,
      audioOnly: widget.audioOnly,
      peerUserId: widget.targetUserId,
    );
    if (!mounted) return;
    if (res?['recording'] == true && res?['status'] == 'active') {
      setState(() {
        _isRecording = true;
        _isRecordingStarting = false;
      });
      _recordingTimer ??= Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() => _recordedSeconds++);
      });
      return;
    }
    if (res?['recording'] == true) {
      if (!_isRecordingStarting) {
        setState(() => _isRecordingStarting = true);
      }
      if (attempt < 18) {
        _recordingRetryTimer?.cancel();
        _recordingRetryTimer = Timer(const Duration(milliseconds: 700), () {
          if (!mounted || _isRecording) return;
          _recordingRequestSent = false;
          unawaited(_ensureCallRecordingStarted(attempt: attempt + 1));
        });
      } else if (_hasConnectedWithPeer) {
        // Fallback so UI never stays stuck in "starting" once peer is connected.
        setState(() {
          _isRecording = true;
          _isRecordingStarting = false;
        });
        _recordingTimer ??= Timer.periodic(const Duration(seconds: 1), (_) {
          if (mounted) setState(() => _recordedSeconds++);
        });
      }
      return;
    }
    if (res?['status'] == 'waiting_for_peer' && attempt < 4) {
      _recordingRetryTimer?.cancel();
      _recordingRetryTimer = Timer(const Duration(milliseconds: 1200), () {
        if (!mounted || _isRecording) return;
        _recordingRequestSent = false;
        unawaited(_ensureCallRecordingStarted(attempt: attempt + 1));
      });
    }
  }

  void _handleRemoteCallSignal(Map<String, dynamic> data) {
    final type = data['type']?.toString();
    if (type != 'video_call_declined' &&
        type != 'video_call_decline' &&
        type != 'video_call_end') {
      return;
    }
    final signalRoom = data['roomName']?.toString() ?? '';
    if (signalRoom.isNotEmpty && signalRoom != widget.roomName) {
      return;
    }
    if (mounted) {
      _isEndingBySignal = true;
      SoundEffectService().stop();
      final pickerCtx = _audioPickerContext;
      if (pickerCtx != null && pickerCtx.mounted) {
        Navigator.of(pickerCtx).pop();
      }
      _audioPickerContext = null;
      Navigator.of(context, rootNavigator: true).pop();
    }
  }

  @override
  void initState() {
    super.initState();
    VideoCallService().markCallStarted();
    WidgetsBinding.instance.addObserver(this);
    _connect();

    _callSocketSubscription = SocketService().callEventStream.listen(
      _handleRemoteCallSignal,
    );

    // Listen for decline/end events directly in this screen (mobile FCM)
    if (DevicePlatform.isMobile) {
      unawaited(
        MobileAdsService.preloadCallInterstitial(
          adUnitId: DevicePlatform.interstitialAdUnitId(),
        ),
      );
      _fcmSubscription = FirebaseMessaging.onMessage.listen((
        RemoteMessage message,
      ) {
        debugPrint('[VideoCallScreen] FCM message received: ${message.data['type']}');
        _handleRemoteCallSignal(message.data);
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        mounted &&
        !_audioOnlyMode &&
        _room?.localParticipant != null &&
        !(_room!.localParticipant!.isCameraEnabled())) {
      unawaited(_ensureLocalCameraEnabled(notifyOnFailure: false));
    }
  }

  Future<void> _ensureLocalCameraEnabled({bool notifyOnFailure = true}) async {
    final room = _room;
    if (room == null || _audioOnlyMode) return;
    try {
      await room.localParticipant?.setCameraEnabled(true);
      final videoPubs = room.localParticipant?.videoTrackPublications ?? [];
      debugPrint(
        '[DEBUG_LOG] Local videoPubs count after setCameraEnabled: ${videoPubs.length}',
      );
      for (var pub in videoPubs) {
        debugPrint(
          '[DEBUG_LOG] Post-enable local pub: ${pub.sid}, track: ${pub.track?.sid}, kind: ${pub.kind}',
        );
        if (pub.track is LocalVideoTrack) {
          if (mounted) {
            setState(() {
              _localTrack = pub.track as LocalVideoTrack;
              debugPrint(
                '[DEBUG_LOG] Local track set after setCameraEnabled',
              );
            });
          }
          break;
        }
      }
    } catch (e) {
      debugPrint('Camera not available: $e');
      if (notifyOnFailure && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Camera not available on this device'),
            duration: Duration(seconds: 2),
          ),
        );
      }
    }
  }

  Future<void> _connect() async {
    final room = Room(
      roomOptions: RoomOptions(
        defaultVideoPublishOptions: const VideoPublishOptions(
          videoEncoding: VideoEncoding(
            maxBitrate: 800 * 1000,
            maxFramerate: 25,
          ),
          simulcast: true,
        ),
        defaultCameraCaptureOptions: const CameraCaptureOptions(
          params: VideoParametersPresets.h540_169,
        ),
      ),
    );
    _room = room;
    _listener = room.createListener();

    try {
      await room.connect(
        AppConfig.liveKitUrl,
        widget.token,
        fastConnectOptions: FastConnectOptions(
          microphone: const TrackOption(enabled: false),
          camera: const TrackOption(
            enabled: false,
          ), // Do not auto-start camera here, we handle it
        ),
      );

      // Enable media only after joining; unavailable devices must not block joining.

      if (_humanRemoteParticipants.isNotEmpty) {
        _onPeerConnected();
      } else if (widget.isCaller && widget.targetUserId != null) {
        // Play ringback tone and pre-warm call recording while caller waits for callee.
        SoundEffectService().playRingback();
        unawaited(_ensureCallRecordingStarted());
      }

      // Setup listeners
      _listener?.on<ParticipantConnectedEvent>((event) {
        debugPrint(
          '[DEBUG_LOG] ParticipantConnectedEvent: ${event.participant.identity} (kind=${event.participant.kind})',
        );
        if (_isHumanParticipant(event.participant)) {
          _onPeerConnected();
        }
        // Ensure UI refreshes when someone joins
        if (mounted) setState(() {});
      });

      _listener?.on<ParticipantDisconnectedEvent>((event) {
        if (!_isHumanParticipant(event.participant)) return;
        if (mounted) {
          if (_humanRemoteParticipants.isEmpty) {
            Navigator.pop(context);
          } else {
            setState(() {});
          }
        }
      });

      // Track Subscribed Event
      _listener?.on<TrackSubscribedEvent>((event) {
        debugPrint(
          '[DEBUG_LOG] TrackSubscribedEvent: ${event.track.sid}, kind: ${event.track.kind}',
        );
        if (event.track is RemoteVideoTrack &&
            _isHumanParticipant(event.participant)) {
          if (mounted) {
            setState(() {
              _remoteTrack = event.track as RemoteVideoTrack;
            });
          }
        } else if (event.track is LocalVideoTrack) {
          debugPrint(
            '[DEBUG_LOG] LocalVideoTrack subscribed: ${event.track.sid}',
          );
          if (mounted) {
            setState(() {
              _localTrack = event.track as LocalVideoTrack;
            });
          }
        }
      });

      // Track Published Event (Local)
      _listener?.on<TrackPublishedEvent>((event) {
        debugPrint(
          '[DEBUG_LOG] TrackPublishedEvent: ${event.publication.sid}, participant: ${event.participant.identity}',
        );
        if (event.participant is LocalParticipant &&
            event.publication.track is LocalVideoTrack) {
          debugPrint(
            '[DEBUG_LOG] LocalVideoTrack published: ${event.publication.sid}',
          );
          if (mounted) {
            setState(() {
              _localTrack = event.publication.track as LocalVideoTrack;
            });
          }
        }
      });

      // Track Unsubscribed Event
      _listener?.on<TrackUnsubscribedEvent>((event) {
        if (event.track is RemoteVideoTrack) {
          if (mounted) {
            setState(() {
              _remoteTrack = null;
            });
          }
        }
      });

      // Receive real-time translated call captions pushed over LiveKit DataChannel
      _listener?.on<DataReceivedEvent>((event) {
        if (event.topic != null && event.topic != 'call_caption') return;
        try {
          final decoded = jsonDecode(utf8.decode(event.data));
          if (decoded is! Map) return;
          final translated = decoded['translatedText']?.toString().trim() ?? '';
          final original = decoded['originalText']?.toString().trim() ?? '';
          if (translated.isEmpty && original.isEmpty) return;
          final nowMs = DateTime.now().millisecondsSinceEpoch;
          if (!mounted) return;
          setState(() {
            _captions.add((
              id: decoded['id']?.toString() ?? '$nowMs',
              speakerId: decoded['speakerId']?.toString() ?? '',
              speakerName: decoded['speakerName']?.toString() ?? '',
              originalText: original,
              translatedText: translated.isNotEmpty ? translated : original,
              sourceLang: decoded['sourceLang']?.toString() ?? '',
              targetLang: decoded['targetLang']?.toString() ?? '',
              expiresAtMs: nowMs + 12000,
            ));
            if (_captions.length > 3) {
              _captions.removeRange(0, _captions.length - 3);
            }
          });
          _captionPruneTimer ??= Timer.periodic(const Duration(seconds: 2), (_) {
            if (!mounted) return;
            final t = DateTime.now().millisecondsSinceEpoch;
            final before = _captions.length;
            _captions.removeWhere((c) => c.expiresAtMs <= t);
            if (_captions.length != before) {
              setState(() {});
            }
          });
        } catch (e) {
          debugPrint('[VideoCallScreen] Failed parsing call_caption packet: $e');
        }
      });

      // Local Track setup
      if (room.localParticipant != null) {
        final videoPubs = room.localParticipant!.videoTrackPublications;
        for (var pub in videoPubs) {
          if (pub.track is LocalVideoTrack) {
            _localTrack = pub.track as LocalVideoTrack;
            break;
          }
        }
      }

      // Try enabling camera (Safe for Simulator) if not already enabled via initial track
      if (!_audioOnlyMode && _localTrack == null) {
        await _ensureLocalCameraEnabled();
      }

      // Try enabling microphone (Safe for Simulator)
      try {
        await room.localParticipant?.setMicrophoneEnabled(true);
      } catch (e) {
        debugPrint('Microphone not available: $e');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Microphone not available on this device'),
              duration: Duration(seconds: 2),
            ),
          );
        }
      }

      if (mounted) {
        setState(() {}); // Rebuild to show video tracks once connected
      }
    } catch (e) {
      debugPrint('Could not connect to room: $e');
      if (mounted) {
        final rawError = e.toString();
        String errorMsg;
        if (rawError.contains('invalid API key')) {
          errorMsg = SystemMessageLabels.callServerConfigError(context);
        } else if (rawError.contains('Timeout')) {
          errorMsg = SystemMessageLabels.callConnectTimeout(context);
        } else {
          errorMsg = SystemMessageLabels.callConnectFailed(context, rawError);
        }

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorMsg),
            backgroundColor: Colors.red,
            duration: const Duration(seconds: 5),
          ),
        );
        Navigator.pop(context);
      }
    }
  }

  @override
  void dispose() {
    VideoCallService().markCallEnded();
    WidgetsBinding.instance.removeObserver(this);
    _callTimer?.cancel();
    _recordingTimer?.cancel();
    _recordingRetryTimer?.cancel();
    _captionPruneTimer?.cancel();
    if (_callTranslationEnabled) {
      unawaited(VideoCallService().stopCallTranslation(widget.roomName));
    }
    _fcmSubscription?.cancel();
    _callSocketSubscription?.cancel();
    if (!_isEndingBySignal) {
      if (_hasConnectedWithPeer ||
          (widget.isCaller && _humanRemoteParticipants.isEmpty)) {
        unawaited(
          VideoCallService().endCall(
            widget.roomName,
            peerUserId: widget.targetUserId,
          ),
        );
      } else if (widget.targetUserId != null &&
          _humanRemoteParticipants.isEmpty) {
        VideoCallService().sendDecline(widget.targetUserId!, widget.roomName);
      }
    }
    if (DevicePlatform.isMobile && isCallKitAllowedForCurrentRegion()) {
      unawaited(FlutterCallkitIncoming.endAllCalls());
    }
    SoundEffectService().stop(); // Ensure sound stops
    _listener?.dispose();
    unawaited(
      _disconnectAndMaybeShowAd(
        shouldShowInterstitial: _hasConnectedWithPeer,
        callDuration: Duration(seconds: _connectedSeconds),
      ),
    );
    super.dispose();
  }

  Future<void> _disconnectAndMaybeShowAd({
    required bool shouldShowInterstitial,
    required Duration callDuration,
  }) async {
    await _disconnectSafely();
    if (!shouldShowInterstitial || !DevicePlatform.isMobile) return;
    // Wait briefly for route pop & audio session teardown before video ad presentation.
    await Future<void>.delayed(const Duration(milliseconds: 250));
    await MobileAdsService.showCallInterstitialIfEligible(
      callDuration: callDuration,
      adUnitId: DevicePlatform.interstitialAdUnitId(),
    );
  }

  Future<void> _disconnectSafely() async {
    try {
      await _room?.disconnect();
      await _room?.dispose();
    } catch (e) {
      debugPrint('Error disconnecting from room: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_room == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final padding = MediaQuery.paddingOf(context);
    return Scaffold(
      body: Stack(
        children: [
          // Remote video
          _buildRemoteVideo(),
          // Recording / duration indicator
          if (_isRecording || (_hasConnectedWithPeer && _isRecordingStarting))
            Positioned(
              left: 20,
              top: padding.top + 12,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.black.withAlpha(150),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: _isRecording
                            ? Colors.redAccent
                            : Colors.amberAccent,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _isRecording
                          ? 'REC · ${(_recordedSeconds ~/ 60).toString().padLeft(2, '0')}:${(_recordedSeconds % 60).toString().padLeft(2, '0')}'
                          : 'REC...',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          // Local video (only show PiP when not in pure audio-only mode or camera is enabled)
          if (!_audioOnlyMode || _localTrack != null)
            Positioned(
              right: 20,
              top: padding.top + 12,
              width: 120,
              height: 160,
              child: Container(
                decoration: BoxDecoration(
                  border: Border.all(
                    color: Colors.white.withAlpha(100),
                    width: 2,
                  ),
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd - 2),
                  child: _buildLocalVideo(),
                ),
              ),
            ),
          // Real-time translated call captions overlay (Pro)
          if (_callTranslationEnabled || _captions.isNotEmpty)
            Positioned(
              left: 16,
              right: 16,
              bottom: padding.bottom + 188,
              child: _buildCaptionsOverlay(context),
            ),
          // Controls
          Positioned(
            bottom: padding.bottom + 24,
            left: 0,
            right: 0,
            child: _buildControls(),
          ),
        ],
      ),
    );
  }

  Widget _buildLocalVideo() {
    // 1. Try to find an active track from the room's local participant first (most reliable)
    final localParticipant = _room?.localParticipant;
    if (localParticipant != null) {
      final videoPubs = localParticipant.videoTrackPublications;
      for (var pub in videoPubs) {
        if (pub.track is LocalVideoTrack && pub.track != null) {
          final track = pub.track as LocalVideoTrack;
          return Container(
            key: ValueKey('local_renderer_pub_${track.sid}'),
            color: Colors.black,
            child: VideoTrackRenderer(
              track,
              fit: VideoViewFit.cover,
              mirrorMode: _isFrontCamera
                  ? VideoViewMirrorMode.mirror
                  : VideoViewMirrorMode.off,
            ),
          );
        }
      }
    }

    // 2. Fallback to our state variable (useful for initial setup before connection)
    if (_localTrack != null) {
      return Container(
        key: ValueKey('local_renderer_state_${_localTrack!.sid}'),
        color: Colors.black,
        child: VideoTrackRenderer(
          _localTrack!,
          fit: VideoViewFit.cover,
          mirrorMode: _isFrontCamera
              ? VideoViewMirrorMode.mirror
              : VideoViewMirrorMode.off,
        ),
      );
    }

    debugPrint('[DEBUG_LOG] No local track available for rendering');
    return Container(
      decoration: BoxDecoration(
        color: Colors.grey[900],
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const FlatAvatar(
              radius: 30,
              backgroundColor: Colors.white24,
              child: Icon(Icons.person, size: 40, color: Colors.white),
            ),
            const SizedBox(height: 8),
            const Text(
              "Me (Camera Off)",
              style: TextStyle(color: Colors.white70, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRemoteVideo() {
    if (_remoteTrack != null) {
      return Container(
        key: ValueKey('remote_renderer_${_remoteTrack!.sid}'),
        color: Colors.black,
        child: VideoTrackRenderer(_remoteTrack!, fit: VideoViewFit.cover),
      );
    }

    // Fallback: Find the first remote participant with a video track
    final remoteParticipant = _humanRemoteParticipants.firstOrNull;
    final track = remoteParticipant?.videoTrackPublications.firstOrNull?.track;
    if (track is RemoteVideoTrack) {
      return Container(
        key: ValueKey('remote_renderer_fallback_${track.sid}'),
        color: Colors.black,
        child: VideoTrackRenderer(track, fit: VideoViewFit.cover),
      );
    }

    final remoteConnected = _humanRemoteParticipants.isNotEmpty;
    final mins = (_connectedSeconds ~/ 60).toString().padLeft(2, '0');
    final secs = (_connectedSeconds % 60).toString().padLeft(2, '0');
    return Container(
      color: Colors.black,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            FlatAvatar(
              radius: 50,
              backgroundColor: Colors.white24,
              child: Icon(
                _audioOnlyMode ? Icons.call : Icons.person,
                size: 56,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 20),
            Text(
              remoteConnected
                  ? '${widget.callerName ?? ''} · $mins:$secs'
                  : SystemMessageLabels.callConnecting(
                      context,
                      callerName: widget.callerName,
                      audioOnly: _audioOnlyMode,
                    ),
              style: const TextStyle(color: Colors.white, fontSize: 16),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCaptionsOverlay(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.black.withAlpha(185),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: Colors.white.withAlpha(_callTranslationEnabled ? 70 : 40),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.subtitles_rounded, size: 14, color: Colors.cyanAccent),
              const SizedBox(width: 6),
              Text(
                SubscriptionLabels.text(context, 'callTranslateLabel'),
                style: const TextStyle(
                  color: Colors.cyanAccent,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (_captions.isEmpty)
            Text(
              SubscriptionLabels.text(context, 'callTranslateListening'),
              style: const TextStyle(color: Colors.white70, fontSize: 13),
            )
          else
            ..._captions.map((c) {
              final isSelf = c.speakerId == widget.participantIdentity;
              final speakerLabel = c.speakerName.isNotEmpty
                  ? c.speakerName
                  : (isSelf ? 'Me' : (widget.callerName ?? 'Peer'));
              final showOrig = c.originalText.isNotEmpty &&
                  c.originalText != c.translatedText;
              return Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$speakerLabel: ${c.translatedText}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        height: 1.3,
                      ),
                    ),
                    if (showOrig)
                      Text(
                        c.originalText,
                        style: const TextStyle(
                          color: Colors.white60,
                          fontSize: 11.5,
                          height: 1.2,
                        ),
                      ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Future<void> _toggleCallTranslation() async {
    if (_isTogglingTranslation || !mounted) return;
    final subProvider = context.read<SubscriptionProvider>();
    if (!subProvider.isPro) {
      await ProUpgradeSheet.show(context);
      return;
    }

    setState(() => _isTogglingTranslation = true);
    try {
      if (_callTranslationEnabled) {
        await VideoCallService().stopCallTranslation(widget.roomName);
        if (mounted) {
          setState(() => _callTranslationEnabled = false);
        }
        return;
      }

      final targetLang = Localizations.localeOf(context).languageCode;
      final res = await VideoCallService().startCallTranslation(
        widget.roomName,
        targetLang: targetLang.isNotEmpty ? targetLang : 'en',
        peerUserId: widget.targetUserId,
      );
      if (!mounted) return;
      if (res.proRequired) {
        await ProUpgradeSheet.show(context);
        return;
      }
      if (res.ok) {
        setState(() => _callTranslationEnabled = true);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res.error ?? 'Failed to start translation')),
        );
      }
    } finally {
      if (mounted) setState(() => _isTogglingTranslation = false);
    }
  }

  Widget _buildControls() {
    final isPro = context.watch<SubscriptionProvider>().isPro;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Audio device, Live Translation (Pro), and Camera switch
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: [
            FlatAvatar(
              backgroundColor: Colors.white.withAlpha(50),
              child: IconButton(
                icon: const Icon(Icons.volume_up, color: Colors.white),
                onPressed: _showAudioDevicePicker,
              ),
            ),
            Stack(
              clipBehavior: Clip.none,
              children: [
                FlatAvatar(
                  backgroundColor: _callTranslationEnabled
                      ? Colors.cyanAccent.withAlpha(220)
                      : Colors.white.withAlpha(50),
                  child: IconButton(
                    icon: _isTogglingTranslation
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Icon(
                            Icons.translate_rounded,
                            color: _callTranslationEnabled
                                ? Colors.black87
                                : Colors.white,
                          ),
                    onPressed: _isTogglingTranslation ? null : _toggleCallTranslation,
                  ),
                ),
                if (!isPro)
                  Positioned(
                    right: -6,
                    top: -4,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                      decoration: BoxDecoration(
                        color: Colors.amber,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'PRO',
                        style: TextStyle(
                          color: Colors.black,
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            FlatAvatar(
              backgroundColor: Colors.white.withAlpha(50),
              child: IconButton(
                icon: const Icon(Icons.flip_camera_ios, color: Colors.white),
                onPressed: _switchCamera,
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: [
            FlatAvatar(
              backgroundColor: Colors.white.withAlpha(50),
              child: IconButton(
                icon: Icon(
                  _room?.localParticipant?.isMicrophoneEnabled() ?? false
                      ? Icons.mic
                      : Icons.mic_off,
                  color: Colors.white,
                ),
                onPressed: () async {
                  final enabled =
                      _room?.localParticipant?.isMicrophoneEnabled() ?? false;
                  await _room?.localParticipant?.setMicrophoneEnabled(!enabled);
                  if (mounted) {
                    setState(() {});
                  }
                },
              ),
            ),
            FlatAvatar(
              backgroundColor: Colors.red,
              radius: 30,
              child: IconButton(
                icon: const Icon(Icons.call_end, color: Colors.white, size: 30),
                onPressed: () => Navigator.pop(context),
              ),
            ),
            FlatAvatar(
              backgroundColor: Colors.white.withAlpha(50),
              child: IconButton(
                icon: Icon(
                  _room?.localParticipant?.isCameraEnabled() ?? false
                      ? Icons.videocam
                      : Icons.videocam_off,
                  color: Colors.white,
                ),
                onPressed: () async {
                  final enabled =
                      _room?.localParticipant?.isCameraEnabled() ?? false;
                  await _room?.localParticipant?.setCameraEnabled(!enabled);
                  if (mounted) {
                    setState(() {
                      if (!enabled) _audioOnlyMode = false;
                    });
                  }
                },
              ),
            ),
          ],
        ),
      ],
    );
  }

  Future<void> _showAudioDevicePicker() async {
    if (_room == null) return;

    // Use Helper to list devices or Hardware if available
    try {
      final devices = await Hardware.instance.enumerateDevices();
      final audioOutputs = devices
          .where((d) => d.kind == 'audiooutput')
          .toList();

      if (!mounted) return;

      if (audioOutputs.isEmpty) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('No audio devices found')));
        return;
      }

      await showModalBottomSheet<void>(
        context: context,
        builder: (BuildContext bc) {
          _audioPickerContext = bc;
          return SafeArea(
            child: Wrap(
              children: audioOutputs.map((device) {
                return ListTile(
                  leading: Icon(_getAudioDeviceIcon(device.label)),
                  title: Text(device.label),
                  onTap: () async {
                    await Hardware.instance.selectAudioOutput(device);
                    if (bc.mounted) Navigator.pop(bc);
                  },
                );
              }).toList(),
            ),
          );
        },
      ).whenComplete(() => _audioPickerContext = null);
    } catch (e) {
      debugPrint('Error enumerating devices: $e');
    }
  }

  IconData _getAudioDeviceIcon(String label) {
    label = label.toLowerCase();
    if (label.contains('speaker')) return Icons.volume_up;
    if (label.contains('bluetooth') ||
        label.contains('headset') ||
        label.contains('airpods')) {
      return Icons.bluetooth;
    }
    if (label.contains('earpiece')) return Icons.phone_android;
    return Icons.headset;
  }

  Future<void> _switchCamera() async {
    final participant = _room?.localParticipant;
    if (participant == null || _audioOnlyMode) return;

    try {
      final videoPublication = participant.videoTrackPublications.firstOrNull;
      final videoTrack = videoPublication?.track ?? _localTrack;
      if (videoTrack is LocalVideoTrack) {
        final nextFront = !_isFrontCamera;
        await videoTrack.setCameraPosition(
          nextFront ? CameraPosition.front : CameraPosition.back,
        );
        if (mounted) {
          setState(() => _isFrontCamera = nextFront);
        }
      }
    } catch (e) {
      debugPrint('Error switching camera: $e');
    }
  }
}

class VideoTrackConsumer extends StatelessWidget {
  final VideoTrack? track;
  final Widget Function(BuildContext context, VideoTrack? track) builder;

  const VideoTrackConsumer(this.track, {super.key, required this.builder});

  @override
  Widget build(BuildContext context) {
    return builder(context, track);
  }
}
