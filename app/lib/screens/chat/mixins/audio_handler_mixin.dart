import 'package:lidytalk/utils/voice_message_labels.dart';
// lib/screens/chat/mixins/audio_handler_mixin.dart
import 'dart:async';
import 'dart:io';
import 'package:dio/dio.dart'; // Import Dio for FormData
import 'package:audioplayers/audioplayers.dart' as ap;
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart' as ja;
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/auth_service.dart'; // For base URL
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/services/headphone_service.dart';
import 'package:lidytalk/services/settings_service.dart'; // For settings
import 'package:provider/provider.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

// Define the required state properties for the mixin
mixin AudioHandlerMixin<T extends StatefulWidget> on State<T> {
  // Dependencies (need to be available in the State using this mixin)
  ChatService get chatService; // Provide via getter in the State
  SettingsService get settingsService; // Provide via getter in the State
  AuthService get authService; // Provide via getter in the State
  String? get currentUserId; // Provide via getter in the State
  String get chatroomId; // Provide via getter in the State
  Function(VoidCallback) get updateState; // Provide setState via getter
  BuildContext get screenContext; // Provide context via getter
  bool get isComponentMounted; // Provide mounted via getter
  Future<void> onUploadedMessageSaved(ChatMessage message);

  // Audio Recording State
  late AudioRecorder audioRecorder;
  DateTime? recordingStartTime; // Nullable
  bool isRecording = false;
  String? recordingPath;
  Timer? recordingTimer;
  Timer? _autoSendTimer;
  int? autoSendSecondsRemaining;
  int recordingSeconds = 0;
  final List<double> recordingLevels = [];
  StreamSubscription<Amplitude>? _amplitudeSubscription;
  // Null or empty selects automatic speech language detection.
  String? speechLanguage;
  ChatMessage? replyTarget;
  void clearSentReply(ChatMessage? target) {
    if (mounted && target != null && identical(target, replyTarget)) {
      setState(() => replyTarget = null);
    }
  }

  String? draftTranscript;
  int _transcriptionRequest = 0;
  bool transcribingDraft = false;

  Future<void> refreshDraftTranscript() async {
    final request = ++_transcriptionRequest;
    final path = recordingPath;
    if (!hasRecording || path == null) return;
    final language = speechLanguage ?? '';
    updateState(() { draftTranscript = null; transcribingDraft = true; });
    String? text;
    try {
      text = await chatService.previewVoice(chatroomId, path, language);
    } catch (error) {
      debugPrint('Voice preview unavailable: ${error.runtimeType}');
    } finally {
      if (isComponentMounted && path == recordingPath && request == _transcriptionRequest) {
        updateState(() { draftTranscript = text; transcribingDraft = false; });
      }
    }
  }

  bool recordingSendFailed = false;
  bool isPreviewingRecording = false;
  ja.AudioPlayer? _previewPlayer;
  ap.AudioPlayer? _windowsPreviewPlayer;
  Completer<void>? _previewCancelCompleter;
  int _previewRequest = 0;
  bool isRecordingBusy = false;
  bool get hasRecording => !isRecording && recordingPath != null;

  // Audio Playback State (just_audio on Android/iOS/macOS, audioplayers on Windows)
  ja.AudioPlayer? _justAudioPlayer;
  ap.AudioPlayer? _windowsAudioPlayer;
  StreamSubscription<void>? _windowsCompleteSubscription;
  StreamSubscription<Duration>? _audioPositionSubscription;
  StreamSubscription<Duration?>? _audioDurationSubscription;
  final ValueNotifier<Duration> audioPositionNotifier = ValueNotifier(Duration.zero);
  final ValueNotifier<Duration> audioDurationNotifier = ValueNotifier(Duration.zero);
  final ValueNotifier<double> audioSpeedNotifier = ValueNotifier(1.0);
  static const List<double> _speedSteps = [1.0, 1.25, 1.5, 2.0, 0.5];
  ja.AudioPlayer get audioPlayer => _justAudioPlayer ??= ja.AudioPlayer();
  ja.PlayerState? playerState;
  String? playingMessageId;
  bool _loadingAudio = false;
  StreamSubscription? playerStateSubscription;
  StreamSubscription? _playbackEventSubscription;
  AutoPlayAudioOption autoPlayOption = AutoPlayAudioOption.always;

  // Uploading State (Managed here for audio sending)
  bool isUploadingAudio = false;

  // Initialization for Audio Handling
  void initAudioHandler() {
    audioRecorder = AudioRecorder();
    setupJustAudioListeners();
    loadAutoPlaySetting();
  }

  // Dispose method for Audio Handling
  void disposeAudioHandler() {
    recordingTimer?.cancel();
    _autoSendTimer?.cancel();
    _autoSendTimer = null;
    autoSendSecondsRemaining = null;
    _amplitudeSubscription?.cancel();
    if (recordingPath case final String path) {
      File(path).delete().then<void>((_) {}, onError: (Object _) {});
    }
    _previewRequest++;
    if (_previewCancelCompleter != null && !_previewCancelCompleter!.isCompleted) {
      _previewCancelCompleter!.complete();
    }
    _previewCancelCompleter = null;
    _previewPlayer?.dispose();
    _windowsPreviewPlayer?.dispose();
    _windowsCompleteSubscription?.cancel();
    _audioPositionSubscription?.cancel();
    _audioDurationSubscription?.cancel();
    _windowsAudioPlayer?.dispose();
    playerStateSubscription?.cancel();
    _playbackEventSubscription?.cancel();
    audioPositionNotifier.dispose();
    audioDurationNotifier.dispose();
    audioSpeedNotifier.dispose();
    audioRecorder.dispose();
    _justAudioPlayer?.dispose();
  }

  // --- Audio Playback Logic (Using just_audio, with audioplayers fallback on Windows) ---
  void setupJustAudioListeners() {
    if (DevicePlatform.isWindows) {
      _windowsAudioPlayer ??= ap.AudioPlayer();
      _audioPositionSubscription = _windowsAudioPlayer!.onPositionChanged.listen((pos) {
        audioPositionNotifier.value = pos;
      });
      _audioDurationSubscription = _windowsAudioPlayer!.onDurationChanged.listen((dur) {
        audioDurationNotifier.value = dur;
      });
      playerStateSubscription = _windowsAudioPlayer!.onPlayerStateChanged.listen((apState) {
        if (!isComponentMounted) return;
        final mapped = switch (apState) {
          ap.PlayerState.playing => ja.PlayerState(true, ja.ProcessingState.ready),
          ap.PlayerState.paused => ja.PlayerState(false, ja.ProcessingState.ready),
          ap.PlayerState.completed => ja.PlayerState(false, ja.ProcessingState.completed),
          _ => ja.PlayerState(false, ja.ProcessingState.idle),
        };
        updateState(() => playerState = mapped);
      });
      _windowsCompleteSubscription = _windowsAudioPlayer!.onPlayerComplete.listen((_) {
        audioPositionNotifier.value = Duration.zero;
        audioDurationNotifier.value = Duration.zero;
        if (isComponentMounted && playingMessageId != null) {
          updateState(() {
            playingMessageId = null;
            playerState = ja.PlayerState(false, ja.ProcessingState.completed);
          });
        }
      });
      return;
    }
    _audioPositionSubscription = audioPlayer.positionStream.listen((pos) {
      audioPositionNotifier.value = pos;
    });
    _audioDurationSubscription = audioPlayer.durationStream.listen((dur) {
      audioDurationNotifier.value = dur ?? Duration.zero;
    });
    playerStateSubscription = audioPlayer.playerStateStream.listen((state) {
      if (isComponentMounted) {
        bool shouldResetId =
            (playingMessageId != null) &&
            (state.processingState == ja.ProcessingState.completed ||
                state.processingState == ja.ProcessingState.idle);
        if (shouldResetId) {
          audioPositionNotifier.value = Duration.zero;
          audioDurationNotifier.value = Duration.zero;
        }
        updateState(() {
          playerState = state;
          if (shouldResetId) {
            playingMessageId = null;
          }
        });
      }
    });
    _playbackEventSubscription?.cancel();
    _playbackEventSubscription = audioPlayer.playbackEventStream.listen(
      (event) {},
      onError: (Object e, StackTrace stackTrace) {
        if (kDebugMode) {
          debugPrint('A stream error occurred: $e');
        }
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Audio playback error: ${e.toString()}')),
          );
          updateState(() {
            playingMessageId = null;
          });
        }
      },
    );
  }

  Future<void> playAudio(ChatMessage message) async {
    final remotePath = message.filePath;
    final fileName = message.fileName;
    if (_loadingAudio || remotePath == null || fileName == null) return;

    _loadingAudio = true;
    try {
      if (isPreviewingRecording) await stopRecordingPreview();
      if (!isComponentMounted) return;
      if (DevicePlatform.isWindows) {
        await _windowsAudioPlayer?.stop();
      } else {
        await audioPlayer.stop();
      }

      final directory = await getApplicationDocumentsDirectory();
      final localFile = File(
        p.join(
          directory.path,
          'voice-${Uri.encodeComponent(message.id)}${p.extension(fileName)}',
        ),
      );
      if (!await _isCompleteAudioFile(localFile, message.fileSize)) {
        final temporaryDirectory = await directory.createTemp(
          'voice-download-',
        );
        try {
          final download = File(p.join(temporaryDirectory.path, 'audio'));
          await chatService.downloadFile(
            AppConfig.resolveUrl(remotePath),
            download.path,
          );
          if (!await _isCompleteAudioFile(download, message.fileSize)) {
            throw const FormatException('Incomplete audio download');
          }
          await download.rename(localFile.path);
        } finally {
          await temporaryDirectory.delete(recursive: true);
        }
      }

      if (!isComponentMounted) return;
      audioPositionNotifier.value = Duration.zero;
      if (DevicePlatform.isWindows) {
        final player = _windowsAudioPlayer ??= ap.AudioPlayer();
        updateState(() => playingMessageId = message.id);
        await player.setPlaybackRate(audioSpeedNotifier.value);
        await player.play(ap.DeviceFileSource(localFile.path));
      } else {
        await audioPlayer.setFilePath(localFile.path);
        await audioPlayer.setSpeed(audioSpeedNotifier.value);
        if (!isComponentMounted) return;
        updateState(() => playingMessageId = message.id);
        unawaited(audioPlayer.play());
      }
    } catch (error) {
      debugPrint('Could not play audio: $error');
      if (mounted) {
        updateState(() => playingMessageId = null);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not play the audio message.')),
        );
      }
    } finally {
      _loadingAudio = false;
    }
  }

  Future<bool> _isCompleteAudioFile(File file, int? expectedSize) async {
    if (!await file.exists()) return false;
    final size = await file.length();
    return size > 0 &&
        (expectedSize == null || expectedSize <= 0 || size == expectedSize);
  }

  Future<void> pauseAudio() async {
    if (DevicePlatform.isWindows) {
      await _windowsAudioPlayer?.pause();
      return;
    }
    if (audioPlayer.playing) {
      await audioPlayer.pause();
    }
  }

  Future<void> resumeAudio() async {
    if (DevicePlatform.isWindows) {
      await _windowsAudioPlayer?.resume();
      return;
    }
    if (playerState?.playing == false &&
        playerState?.processingState != ja.ProcessingState.idle &&
        playerState?.processingState != ja.ProcessingState.completed) {
      audioPlayer.play();
    }
  }

  Future<void> stopAudio() async {
    if (DevicePlatform.isWindows) {
      await _windowsAudioPlayer?.stop();
    } else {
      await audioPlayer.stop();
    }
    audioPositionNotifier.value = Duration.zero;
    audioDurationNotifier.value = Duration.zero;
    if (isComponentMounted) {
      updateState(() {
        playingMessageId = null; // Ensure ID is cleared on stop
      });
    }
  }

  Future<void> seekAudio(Duration position) async {
    final total = audioDurationNotifier.value;
    final clamped = position < Duration.zero
        ? Duration.zero
        : (total > Duration.zero && position > total ? total : position);
    audioPositionNotifier.value = clamped;
    if (DevicePlatform.isWindows) {
      await _windowsAudioPlayer?.seek(clamped);
    } else {
      await audioPlayer.seek(clamped);
    }
  }

  Future<void> skipAudio(Duration delta) async {
    await seekAudio(audioPositionNotifier.value + delta);
  }

  Future<void> cycleAudioSpeed() async {
    final idx = _speedSteps.indexOf(audioSpeedNotifier.value);
    final next = _speedSteps[(idx + 1) % _speedSteps.length];
    audioSpeedNotifier.value = next;
    if (DevicePlatform.isWindows) {
      await _windowsAudioPlayer?.setPlaybackRate(next);
    } else {
      await audioPlayer.setSpeed(next);
    }
  }

  // --- Audio Recording Logic ---
  Future<void> startRecording() async {
    if (isRecording || hasRecording || isRecordingBusy || isUploadingAudio) {
      return;
    }
    updateState(() => isRecordingBusy = true);
    try {
      final hasPermission = await audioRecorder.hasPermission();
      if (!mounted) return;
      if (!hasPermission) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              VoiceMessageLabels.microphonePermission(context),
            ),
          ),
        );
        return;
      }
      final directory = await getTemporaryDirectory();
      if (!isComponentMounted) return;
      final path =
          '${directory.path}/recording_${DateTime.now().millisecondsSinceEpoch}.m4a';
      await audioRecorder.start(
        Platform.isAndroid
            ? const RecordConfig(
                encoder: AudioEncoder.aacLc,
                sampleRate: 48000,
                numChannels: 1,
                androidConfig: AndroidRecordConfig(
                  useLegacy: true,
                  audioSource: AndroidAudioSource.mic,
                ),
              )
            : const RecordConfig(encoder: AudioEncoder.aacLc),
        path: path,
      );
      if (!isComponentMounted) return;
      updateState(() {
        isRecording = true;
        recordingPath = path;
        recordingStartTime = DateTime.now();
        recordingSeconds = 0;
        recordingLevels.clear();
        recordingSendFailed = false;
      });
      await _amplitudeSubscription?.cancel();
      if (!isComponentMounted) return;
      _amplitudeSubscription = audioRecorder
          .onAmplitudeChanged(const Duration(milliseconds: 120))
          .listen(
            (amplitude) {
              if (!isComponentMounted || !isRecording || isRecordingBusy) {
                return;
              }
              final db = amplitude.current;
              final level = db.isFinite
                  ? ((db + 60) / 60).clamp(0.0, 1.0)
                  : 0.0;
              updateState(() {
                recordingLevels.add(level);
                if (recordingLevels.length > 40) recordingLevels.removeAt(0);
              });
            },
            onError: (Object error) {
              debugPrint('Recording level unavailable: $error');
            },
          );
      recordingTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
        if (!isComponentMounted) return;
        final elapsed = DateTime.now()
            .difference(recordingStartTime!)
            .inSeconds;
        updateState(
          () => recordingSeconds = elapsed.clamp(
            0,
            VoiceMessageLabels.recordingLimit.inSeconds,
          ),
        );
        if (elapsed >= VoiceMessageLabels.recordingLimit.inSeconds) {
          finishRecording();
        }
      });
    } catch (error) {
      _showRecordingError(error);
    } finally {
      if (isComponentMounted) updateState(() => isRecordingBusy = false);
    }
  }

  void cancelAutoSendTimer({bool notify = true}) {
    _autoSendTimer?.cancel();
    _autoSendTimer = null;
    if (autoSendSecondsRemaining != null) {
      if (notify && isComponentMounted) {
        updateState(() => autoSendSecondsRemaining = null);
      } else {
        autoSendSecondsRemaining = null;
      }
    }
  }

  void _startAutoSendCountdown() {
    _autoSendTimer?.cancel();
    _autoSendTimer = null;
    if (!hasRecording ||
        recordingSeconds < 2 ||
        isRecordingBusy ||
        isUploadingAudio ||
        !isComponentMounted) {
      autoSendSecondsRemaining = null;
      return;
    }
    updateState(() => autoSendSecondsRemaining = 3);
    _autoSendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!isComponentMounted ||
          !hasRecording ||
          isRecording ||
          isRecordingBusy ||
          isUploadingAudio) {
        timer.cancel();
        _autoSendTimer = null;
        if (isComponentMounted && autoSendSecondsRemaining != null) {
          updateState(() => autoSendSecondsRemaining = null);
        }
        return;
      }
      final current = autoSendSecondsRemaining ?? 0;
      if (current <= 1) {
        timer.cancel();
        _autoSendTimer = null;
        updateState(() => autoSendSecondsRemaining = null);
        unawaited(stopRecording());
        return;
      }
      updateState(() => autoSendSecondsRemaining = current - 1);
    });
  }

  Future<void> finishRecording({bool scheduleAutoSend = true}) async {
    if (!isRecording || isRecordingBusy) return;
    recordingTimer?.cancel();
    updateState(() => isRecordingBusy = true);
    final elapsed = DateTime.now().difference(recordingStartTime!).inSeconds;
    try {
      await _amplitudeSubscription?.cancel();
      _amplitudeSubscription = null;
      final path = await audioRecorder.stop();
      if (path == null || await File(path).length() == 0) {
        throw StateError('The recorder did not produce audio data');
      }
      if (!isComponentMounted) return;
      updateState(() {
        recordingPath = path;
        recordingSeconds = elapsed.clamp(
          0,
          VoiceMessageLabels.recordingLimit.inSeconds,
        );
      });
    } catch (error) {
      _showRecordingError(error);
      recordingPath = null;
    } finally {
      if (isComponentMounted) {
        updateState(() {
          isRecording = false;
          isRecordingBusy = false;
          recordingStartTime = null;
        });
        if (hasRecording && scheduleAutoSend) {
          unawaited(refreshDraftTranscript());
          if (recordingSeconds >= 2) {
            _startAutoSendCountdown();
          }
        }
      }
    }
  }

  Future<void> cancelRecording() async {
    cancelAutoSendTimer();
    if (isRecordingBusy || isUploadingAudio) return;
    if (isRecording) await finishRecording(scheduleAutoSend: false);
    final path = recordingPath;
    if (!isComponentMounted || path == null) return;
    updateState(() => isRecordingBusy = true);
    try {
      await stopRecordingPreview();
      await File(path).delete();
    } on FileSystemException catch (error) {
      debugPrint('Could not remove recording: $error');
    } finally {
      if (isComponentMounted) {
        updateState(() {
          recordingPath = null;
          isRecordingBusy = false;
        });
      }
    }
  }

  Future<void> recordAgain() async {
    cancelAutoSendTimer();
    if (!hasRecording || isRecordingBusy || isUploadingAudio) return;
    await cancelRecording();
    if (isComponentMounted) await startRecording();
  }

  Future<void> previewRecording() async {
    cancelAutoSendTimer();
    final path = recordingPath;
    if (!hasRecording || path == null || isRecordingBusy || isUploadingAudio) {
      return;
    }
    if (isPreviewingRecording) {
      await stopRecordingPreview();
      return;
    }

    final request = ++_previewRequest;
    if (_previewCancelCompleter != null && !_previewCancelCompleter!.isCompleted) {
      _previewCancelCompleter!.complete();
    }
    final cancelCompleter = _previewCancelCompleter = Completer<void>();
    updateState(() => isPreviewingRecording = true);
    try {
      await pauseAudio();
      if (!isComponentMounted || request != _previewRequest) return;
      if (DevicePlatform.isWindows) {
        final player = _windowsPreviewPlayer ??= ap.AudioPlayer();
        await player.play(ap.DeviceFileSource(path));
        await Future.any<void>([
          player.onPlayerComplete.first,
          cancelCompleter.future,
        ]);
      } else {
        final player = _previewPlayer ??= ja.AudioPlayer();
        await player.setFilePath(path);
        if (!isComponentMounted || request != _previewRequest) return;
        await player.play();
      }
    } catch (error) {
      if (request == _previewRequest) _showRecordingError(error);
    } finally {
      if (identical(_previewCancelCompleter, cancelCompleter)) {
        _previewCancelCompleter = null;
      }
      if (isComponentMounted && request == _previewRequest) {
        updateState(() => isPreviewingRecording = false);
      }
    }
  }

  Future<void> stopRecordingPreview() async {
    _previewRequest++;
    if (_previewCancelCompleter != null && !_previewCancelCompleter!.isCompleted) {
      _previewCancelCompleter!.complete();
    }
    _previewCancelCompleter = null;
    if (isPreviewingRecording && isComponentMounted) {
      updateState(() => isPreviewingRecording = false);
    }
    try {
      if (DevicePlatform.isWindows) {
        await _windowsPreviewPlayer?.stop();
      } else {
        await _previewPlayer?.stop();
      }
    } catch (error) {
      debugPrint('Could not stop recording preview: $error');
    }
  }

  Future<void> stopRecording() async {
    cancelAutoSendTimer();
    final path = recordingPath;
    if (!hasRecording ||
        path == null ||
        isRecordingBusy ||
        isUploadingAudio ||
        recordingSeconds < 2) {
      return;
    }
    updateState(() => isRecordingBusy = true);
    try {
      await stopRecordingPreview();
      if (!isComponentMounted) return;
      final sent = await sendAudioFile(path);
      if (!isComponentMounted) return;
      updateState(() {
        recordingSendFailed = !sent;
        if (sent) recordingPath = null;
      });
    } finally {
      if (isComponentMounted) updateState(() => isRecordingBusy = false);
    }
  }

  void _showRecordingError(Object error) {
    debugPrint('Recording error: $error');
    if (isComponentMounted) {
      ScaffoldMessenger.of(
        screenContext,
      ).showSnackBar(const SnackBar(content: Text('Recording failed.')));
    }
  }

  Future<bool> sendAudioFile(String filePath) async {
    if (!mounted || isUploadingAudio) return false;
    final blockedMessage = VoiceMessageLabels.blockedConversation(context);

    if (isComponentMounted) {
      updateState(() => isUploadingAudio = true);
    }

    File audioFile = File(filePath);
    if (!await audioFile.exists()) {
      if (kDebugMode) {
        debugPrint('Audio file does not exist at path: $filePath');
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not find recorded audio file.')),
        );
        updateState(() => isUploadingAudio = false);
      }
      return false;
    }

    final fileName = p
        .basename(filePath)
        .replaceFirst('.m4a', '_${recordingSeconds}s.m4a');
    var sent = false;
    if (kDebugMode) {
      debugPrint('Preparing to send audio file: $fileName');
    }

    try {
      final language = speechLanguage ?? '';
      final target = replyTarget;
      final formData = FormData.fromMap({
        if (target != null) 'replyToId': target.id,
        if (language.isNotEmpty) 'language': language,
        'file': await MultipartFile.fromFile(filePath, filename: fileName),
      });

      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Sending recording...')));
      }

      final upload = await chatService.sendFileDetailed(
        chatroomId,
        formData,
        receiveTimeout: const Duration(seconds: 75),
      );
      final result = upload.result;
      sent = result == FileSendResult.sent;
      if (sent) {
        clearSentReply(target);
        if (upload.message case final msg?) {
          await onUploadedMessageSaved(msg);
        }
      }

      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).removeCurrentSnackBar(); // Remove "Sending..."
        if (sent) {
          if (kDebugMode) {
            debugPrint('Audio file sent successfully: $fileName');
          }
          // Optionally show a success message, though the message appearing is confirmation
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                result == FileSendResult.blocked
                    ? blockedMessage
                    : 'Failed to send recording.',
              ),
            ),
          );
        }
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('Error sending audio file: $e');
      }
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).removeCurrentSnackBar(); // Remove "Sending..."
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error sending recording: ${e.toString()}')),
        );
      }
    } finally {
      if (isComponentMounted) {
        updateState(() => isUploadingAudio = false);
      }
      // Clean up the sent file
      try {
        if (sent && await audioFile.exists()) {
          await audioFile.delete();
          if (kDebugMode) {
            debugPrint('Deleted sent recording file: $filePath');
          }
        }
      } catch (e) {
        if (kDebugMode) {
          debugPrint('Error deleting sent recording file: $e');
        }
      }
    }
    return sent;
  }
  // --- End Audio Recording Logic ---

  // --- Settings Logic ---
  Future<void> loadAutoPlaySetting() async {
    final option = await settingsService.getAutoPlayAudioOption(); // Use getter
    if (isComponentMounted) {
      updateState(() {
        autoPlayOption = option;
      });
    }
  }
  // --- End Settings Logic ---

  // --- Auto Play Logic ---
  void handleAutoPlay(ChatMessage message) {
    if (isRecording ||
        isPreviewingRecording ||
        playingMessageId != null ||
        _loadingAudio) {
      return;
    }
    if (message.messageType == 'audio' &&
        message.senderId != currentUserId && // Use getter
        message.filePath != null) {
      // Check autoPlayOption setting
      bool shouldPlay = false;
      switch (autoPlayOption) {
        case AutoPlayAudioOption.always:
          shouldPlay = true;
          break;
        case AutoPlayAudioOption.headphonesOnly:
          shouldPlay =
              screenContext.read<HeadphoneService>().isHeadphonesConnected;
          break;
        case AutoPlayAudioOption.off:
          shouldPlay = false;
          break;
      }

      if (shouldPlay) {
        if (kDebugMode) {
          debugPrint(
            "** AudioHandlerMixin: Auto-playing audio message ID ${message.id}",
          );
        }
        playAudio(message);
      } else {
        if (kDebugMode) {
          debugPrint(
            "** AudioHandlerMixin: Auto-play disabled for message ID ${message.id}",
          );
        }
      }
    }
  }

  // --- End Auto Play Logic ---
}
