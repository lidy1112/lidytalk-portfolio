import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// A service for playing sound effects in the app
class SoundEffectService extends ChangeNotifier {
  AudioPlayer? _audioPlayer;
  AudioPlayer get _player => _audioPlayer ??= AudioPlayer();
  bool _soundEnabled = true;
  final Set<String> _playedMessageIds = {};
  final Map<String, bool> _assetAvailability = {};

  // Singleton pattern
  static final SoundEffectService _instance = SoundEffectService._internal();
  factory SoundEffectService() => _instance;
  SoundEffectService._internal();

  /// Whether sound effects are enabled
  bool get soundEnabled => _soundEnabled;

  /// Set whether sound effects are enabled
  set soundEnabled(bool value) {
    _soundEnabled = value;
    notifyListeners();
  }

  /// Checks once per asset whether it is bundled under `assets/` so missing
  /// optional notification files do not throw repeated runtime exceptions.
  Future<bool> _hasBundledAsset(String relativeAssetPath) async {
    final cached = _assetAvailability[relativeAssetPath];
    if (cached != null) return cached;
    try {
      await rootBundle.load('assets/$relativeAssetPath');
      _assetAvailability[relativeAssetPath] = true;
      return true;
    } catch (_) {
      _assetAvailability[relativeAssetPath] = false;
      return false;
    }
  }

  /// Clears cached asset availability results (for tests).
  @visibleForTesting
  void resetAssetCacheForTest() {
    _assetAvailability.clear();
    _playedMessageIds.clear();
  }

  /// Initialize the service
  Future<void> init() async {
    try {
      // Set global volume to 0.5 (50%)
      await _player.setVolume(0.5);
    } catch (e) {
      debugPrint('Error initializing sound effect volume: $e');
    }
  }

  /// Play a notification sound for new messages
  Future<void> playMessageNotification({String? messageId}) async {
    if (!_soundEnabled) return;
    if (messageId != null && messageId.isNotEmpty) {
      if (!_playedMessageIds.add(messageId)) return;
      if (_playedMessageIds.length > 100) {
        _playedMessageIds.remove(_playedMessageIds.first);
      }
    }

    const assetPath = 'sounds/message_notification.mp3';
    if (!await _hasBundledAsset(assetPath)) return;

    try {
      await _player.setReleaseMode(ReleaseMode.release);
      await _player.play(AssetSource(assetPath));
    } catch (e) {
      debugPrint('Error playing message notification sound: $e');
    }
  }

  /// Play a ringback tone (looping)
  Future<void> playRingback() async {
    if (!_soundEnabled) return;
    const assetPath = 'sounds/ringback.wav';
    if (!await _hasBundledAsset(assetPath)) return;

    try {
      await _player.setReleaseMode(ReleaseMode.loop);
      await _player.play(AssetSource(assetPath));
    } catch (e) {
      debugPrint('Error playing ringback sound: $e');
    }
  }

  /// Play an incoming call ringtone (looping at full ringtone volume)
  Future<void> playIncomingCallRingtone() async {
    if (!_soundEnabled) return;
    const assetPath = 'sounds/ringback.wav';
    if (!await _hasBundledAsset(assetPath)) return;

    try {
      try {
        await _player.setAudioContext(
          AudioContext(
            android: const AudioContextAndroid(
              isSpeakerphoneOn: true,
              usageType: AndroidUsageType.notificationRingtone,
              contentType: AndroidContentType.sonification,
              audioFocus: AndroidAudioFocus.gainTransient,
            ),
            iOS: AudioContextIOS(
              category: AVAudioSessionCategory.playback,
              options: {AVAudioSessionOptions.mixWithOthers},
            ),
          ),
        );
      } catch (_) {}
      await _player.setVolume(1.0);
      await _player.setReleaseMode(ReleaseMode.loop);
      await _player.play(AssetSource(assetPath));
    } catch (e) {
      debugPrint('Error playing incoming call ringtone: $e');
    }
  }

  /// Stop playing any sound
  Future<void> stop() async {
    final player = _audioPlayer;
    if (player == null) return;
    try {
      await player.stop();
      await player.setVolume(0.5);
      await player.setReleaseMode(
        ReleaseMode.release,
      ); // Reset to default
    } catch (e) {
      debugPrint('Error stopping sound: $e');
    }
  }

  /// Play a notification sound for snackbar notifications
  Future<void> playSnackbarNotification() async {
    if (!_soundEnabled) return;
    const assetPath = 'sounds/snackbar_notification.mp3';
    if (!await _hasBundledAsset(assetPath)) return;

    try {
      await _player.play(AssetSource(assetPath));
    } catch (e) {
      debugPrint('Error playing snackbar notification sound: $e');
    }
  }

  /// Dispose of resources
  @override
  void dispose() {
    _audioPlayer?.dispose();
    super.dispose();
  }
}
