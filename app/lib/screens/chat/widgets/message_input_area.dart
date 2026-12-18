import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:emoji_picker_flutter/emoji_picker_flutter.dart';
import 'recording_waveform.dart';

class MessageInputArea extends StatefulWidget {
  final TextEditingController messageController;
  final FocusNode messageFocusNode;
  final bool isSending;
  final bool isUploading;
  final bool isRecording;
  final VoidCallback onSendMessage;
  final VoidCallback onPickFile;
  final VoidCallback onStartRecording;
  final VoidCallback onStopRecording;
  final VoidCallback? onCancelRecording;
  final VoidCallback? onFinishRecording;
  final VoidCallback? onPreviewRecording;
  final VoidCallback? onRecordAgain;
  final bool isPreviewingRecording;
  final String? draftTranscript;
  final bool transcribingDraft;
  final bool recordingSendFailed;
  final int recordingSeconds;
  final List<double> recordingLevels;
  final bool hasRecording;
  final bool isRecordingBusy;
  final String? speechLanguage;
  final ValueChanged<String>? onSpeechLanguageChanged;
  final int? autoSendSecondsRemaining;

  const MessageInputArea({
    super.key,
    required this.messageController,
    required this.messageFocusNode,
    required this.isSending,
    required this.isUploading,
    required this.isRecording,
    required this.onSendMessage,
    required this.onPickFile,
    required this.onStartRecording,
    required this.onStopRecording,
    this.onCancelRecording,
    this.onFinishRecording,
    this.onPreviewRecording,
    this.onRecordAgain,
    this.isPreviewingRecording = false,
    this.draftTranscript,
    this.transcribingDraft = false,
    this.recordingSendFailed = false,
    this.recordingSeconds = 0,
    this.recordingLevels = const [],
    this.hasRecording = false,
    this.isRecordingBusy = false,
    this.speechLanguage,
    this.onSpeechLanguageChanged,
    this.autoSendSecondsRemaining,
  });

  @override
  State<MessageInputArea> createState() => _MessageInputAreaState();
}

class _MessageInputAreaState extends State<MessageInputArea> {
  bool _showEmojiPicker = false;

  void _handleSendMessage() {
    if (widget.isSending || widget.messageController.text.trim().isEmpty) {
      return;
    }
    widget.onSendMessage();
    if (_showEmojiPicker) setState(() => _showEmojiPicker = false);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    if (widget.isRecording || widget.hasRecording) {
      final speechLanguage = widget.speechLanguage ?? '';
      final colorScheme = Theme.of(context).colorScheme;
      final remainingSeconds =
          (VoiceMessageLabels.recordingLimit.inSeconds - widget.recordingSeconds)
              .clamp(0, VoiceMessageLabels.recordingLimit.inSeconds);
      final canSendOrFinish =
          !widget.isRecordingBusy && widget.recordingSeconds >= 2;
      final autoSendRemaining =
          !widget.isRecording && !widget.recordingSendFailed
          ? widget.autoSendSecondsRemaining
          : null;
      return SafeArea(
        top: false,
        child: Container(
          decoration: BoxDecoration(
            color: colorScheme.surface,
            border: Border(
              top: BorderSide(color: colorScheme.outlineVariant),
            ),
          ),
          padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
          child: Container(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(
              color: colorScheme.surfaceContainerLow,
              borderRadius: BorderRadius.circular(AppTheme.radiusLg),
              border: Border.all(
                color: widget.isRecording
                    ? colorScheme.error.withValues(alpha: 0.28)
                    : colorScheme.outlineVariant,
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        color: widget.isRecording
                            ? colorScheme.errorContainer
                            : colorScheme.primaryContainer,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        widget.isRecording
                            ? Icons.mic_rounded
                            : Icons.graphic_eq_rounded,
                        size: 18,
                        color: widget.isRecording
                            ? colorScheme.error
                            : colorScheme.primary,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        widget.isRecording
                            ? '${VoiceMessageLabels.remaining(context)} ${VoiceMessageLabels.formatDuration(remainingSeconds)}'
                            : '${VoiceMessageLabels.formatDuration(widget.recordingSeconds)} / ${VoiceMessageLabels.formatDuration(VoiceMessageLabels.recordingLimit.inSeconds)}',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontFeatures: const [FontFeature.tabularFigures()],
                          color: widget.isRecording && widget.recordingSeconds >= 50
                              ? colorScheme.error
                              : colorScheme.onSurface,
                        ),
                      ),
                    ),
                    if (widget.hasRecording && widget.onPreviewRecording != null)
                      IconButton.filledTonal(
                        key: const ValueKey('voice-preview-button'),
                        tooltip: widget.isPreviewingRecording
                            ? ChatLabels.stopPreview(context)
                            : ChatLabels.preview(context),
                        onPressed: widget.isRecordingBusy
                            ? null
                            : widget.onPreviewRecording,
                        style: IconButton.styleFrom(
                          shape: const CircleBorder(),
                          visualDensity: VisualDensity.compact,
                        ),
                        icon: Icon(
                          widget.isPreviewingRecording
                              ? Icons.stop_rounded
                              : Icons.play_arrow_rounded,
                          size: 20,
                        ),
                      ),
                    if (widget.hasRecording && widget.onRecordAgain != null) ...[
                      const SizedBox(width: 6),
                      IconButton.filledTonal(
                        key: const ValueKey('voice-record-again-button'),
                        tooltip: ChatLabels.recordAgain(context),
                        onPressed: widget.isRecordingBusy
                            ? null
                            : widget.onRecordAgain,
                        style: IconButton.styleFrom(
                          shape: const CircleBorder(),
                          visualDensity: VisualDensity.compact,
                        ),
                        icon: const Icon(Icons.replay_rounded, size: 18),
                      ),
                    ],
                  ],
                ),
                if (widget.hasRecording && widget.transcribingDraft) ...[
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(999),
                    child: const LinearProgressIndicator(minHeight: 3),
                  ),
                ],
                if (widget.hasRecording &&
                    widget.draftTranscript?.isNotEmpty == true) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.withValues(
                        alpha: 0.55,
                      ),
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                    ),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 72),
                      child: SingleChildScrollView(
                        child: Text(
                          widget.draftTranscript!,
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                color: colorScheme.onSurface,
                              ),
                        ),
                      ),
                    ),
                  ),
                ],
                if (widget.isRecording)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: RecordingWaveform(levels: widget.recordingLevels),
                  ),
                if (widget.onSpeechLanguageChanged != null) ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    key: ValueKey(speechLanguage),
                    initialValue: speechLanguage,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: VoiceMessageLabels.recognitionLanguage(context),
                      filled: true,
                      fillColor: colorScheme.surface,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                        borderSide: BorderSide(color: colorScheme.outlineVariant),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                        borderSide: BorderSide(color: colorScheme.outlineVariant),
                      ),
                      isDense: true,
                    ),
                    items: [
                      DropdownMenuItem(
                        value: '',
                        child: Text(VoiceMessageLabels.autoDetect(context)),
                      ),
                      for (final option
                          in VoiceMessageLabels.speechLanguageOptions)
                        DropdownMenuItem(
                          value: option.key,
                          child: Text(option.value),
                        ),
                    ],
                    onChanged: widget.isRecordingBusy
                        ? null
                        : (value) {
                            if (value != null) {
                              widget.onSpeechLanguageChanged!(value);
                            }
                          },
                  ),
                ],
                const SizedBox(height: 12),
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    TextButton.icon(
                      onPressed: widget.isRecordingBusy
                          ? null
                          : widget.onCancelRecording,
                      style: TextButton.styleFrom(
                        foregroundColor: colorScheme.onSurfaceVariant,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 10,
                        ),
                        shape: const StadiumBorder(),
                      ),
                      icon: const Icon(Icons.close_rounded, size: 18),
                      label: Text(l10n?.cancel ?? 'Cancel'),
                    ),
                    FilledButton(
                      key: const ValueKey('voice-primary-action-button'),
                      onPressed: !canSendOrFinish
                          ? null
                          : widget.isRecording
                          ? widget.onFinishRecording
                          : widget.onStopRecording,
                      style: FilledButton.styleFrom(
                        backgroundColor: widget.recordingSendFailed
                            ? colorScheme.error
                            : colorScheme.primary,
                        foregroundColor: widget.recordingSendFailed
                            ? colorScheme.onError
                            : colorScheme.onPrimary,
                        disabledBackgroundColor:
                            colorScheme.surfaceContainerHighest,
                        disabledForegroundColor: colorScheme.onSurfaceVariant,
                        shape: const StadiumBorder(),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 11,
                        ),
                        minimumSize: const Size(0, 44),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (widget.isRecordingBusy)
                            const SizedBox.square(
                              dimension: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          else
                            Icon(
                              widget.isRecording
                                  ? Icons.check_circle_outline_rounded
                                  : widget.recordingSendFailed
                                  ? Icons.refresh_rounded
                                  : Icons.arrow_upward_rounded,
                              size: 18,
                            ),
                          const SizedBox(width: 8),
                          Flexible(
                            child: Text(
                              widget.isRecording
                                  ? ChatLabels.finishRecording(context)
                                  : widget.recordingSendFailed
                                  ? l10n?.retry ?? 'Retry'
                                  : l10n?.send ?? 'Send',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                          ),
                          if (autoSendRemaining != null) ...[
                            const SizedBox(width: 8),
                            Container(
                              key: const ValueKey('voice-auto-send-countdown'),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: colorScheme.onPrimary.withValues(
                                  alpha: 0.22,
                                ),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${autoSendRemaining}s',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
    }
    return SafeArea(
      top: false,
      child: Container(
        decoration: BoxDecoration(
          border: Border(
            top: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
              child: Row(
                children: [
                  IconButton(
                    tooltip: ChatLabels.attach(context),
                    onPressed: widget.isUploading
                        ? null
                        : () {
                            if (_showEmojiPicker) {
                              setState(() => _showEmojiPicker = false);
                            }
                            widget.onPickFile();
                          },
                    icon: widget.isUploading
                        ? const SizedBox.square(
                            dimension: 22,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.add_circle_outline),
                  ),
                  IconButton(
                    tooltip: ChatLabels.emoji(context),
                    onPressed: () {
                      if (_showEmojiPicker) {
                        setState(() => _showEmojiPicker = false);
                        widget.messageFocusNode.requestFocus();
                      } else {
                        widget.messageFocusNode.unfocus();
                        setState(() => _showEmojiPicker = true);
                      }
                    },
                    icon: Icon(
                      _showEmojiPicker
                          ? Icons.keyboard
                          : Icons.emoji_emotions_outlined,
                    ),
                  ),
                  Expanded(
                  child: Focus(
                    onKeyEvent: (node, event) {
                      if (!DevicePlatform.isDesktop) {
                        return KeyEventResult.ignored;
                      }
                      if (event is KeyDownEvent &&
                          (event.logicalKey == LogicalKeyboardKey.enter ||
                              event.logicalKey ==
                                  LogicalKeyboardKey.numpadEnter) &&
                          !HardwareKeyboard.instance.isShiftPressed &&
                          widget.messageController.value.composing.isCollapsed) {
                        _handleSendMessage();
                        return KeyEventResult.handled;
                      }
                      return KeyEventResult.ignored;
                    },
                    child: TextField(
                      controller: widget.messageController,
                      focusNode: widget.messageFocusNode,
                      keyboardType: DevicePlatform.isDesktop
                          ? TextInputType.multiline
                          : TextInputType.text,
                      minLines: 1,
                      maxLines: DevicePlatform.isDesktop ? 5 : 1,
                      decoration: InputDecoration(
                        hintText: ChatLabels.message(context),
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.all(
                            Radius.circular(AppTheme.radiusMd),
                          ),
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                      ),
                      textInputAction: TextInputAction.send,
                      onEditingComplete: widget.messageController.clearComposing,
                      onSubmitted: (_) => _handleSendMessage(),
                      onTap: () {
                        if (_showEmojiPicker) {
                          setState(() => _showEmojiPicker = false);
                        }
                      },
                    ),
                  ),
                ),
                ValueListenableBuilder<TextEditingValue>(
                  valueListenable: widget.messageController,
                  builder: (context, value, _) {
                    if (widget.isSending || value.text.trim().isNotEmpty) {
                      return TextFieldTapRegion(
                        child: IconButton(
                          tooltip: l10n?.send ?? 'Send Message',
                          onPressed: widget.isSending
                              ? null
                              : _handleSendMessage,
                          icon: widget.isSending
                              ? const SizedBox.square(
                                  dimension: 22,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                )
                              : const Icon(Icons.send),
                        ),
                      );
                    }
                    return IconButton(
                      tooltip: VoiceMessageLabels.record(context),
                      onPressed: widget.isUploading || widget.isRecordingBusy
                          ? null
                          : () {
                              widget.messageFocusNode.unfocus();
                              setState(() => _showEmojiPicker = false);
                              widget.onStartRecording();
                            },
                      icon: const Icon(Icons.mic),
                    );
                  },
                ),
              ],
            ),
          ),
          if (_showEmojiPicker)
            SizedBox(
              height: 250,
              child: EmojiPicker(
                onEmojiSelected: (category, emoji) {
                  // 선택한 이모티콘을 텍스트 필드에 추가
                  widget.messageController.text += emoji.emoji;

                  // 텍스트 필드의 커서 위치를 텍스트 끝으로 이동
                  widget
                      .messageController
                      .selection = TextSelection.fromPosition(
                    TextPosition(offset: widget.messageController.text.length),
                  );
                },
                config: Config(
                  bottomActionBarConfig: BottomActionBarConfig(enabled: false),
                ),
              ),
            ),
        ],
      ),
      ),
    );
  }
}
