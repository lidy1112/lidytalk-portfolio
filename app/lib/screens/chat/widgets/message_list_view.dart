import 'attachment_access.dart';
import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/utils/media_formatters.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/widgets/link_preview_card.dart';
import 'package:flutter/foundation.dart' show ValueListenable;
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:intl/intl.dart'; // Import intl for date formatting
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart'; // Import UserProfile
import 'dart:math'; // For pow in _formatBytes
import 'package:just_audio/just_audio.dart' as ja; // Import just_audio
import 'package:cached_network_image/cached_network_image.dart'; // Import CachedNetworkImage
import 'image_viewer_screen.dart'; // Corrected import path
import 'video_viewer_screen.dart';
import 'video_attachment_thumbnail.dart';
import 'package:lidytalk/utils/manual_localizations.dart';
import 'package:lidytalk/utils/system_message_labels.dart';

// Helper function to format file size
String _formatBytes(int bytes, int decimals) {
  if (bytes <= 0) return "0 B";
  const suffixes = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  var i = (log(bytes) / log(1024)).floor();
  return '${(bytes / pow(1024, i)).toStringAsFixed(decimals)} ${suffixes[i]}';
}

class MessageListView extends StatelessWidget {
  final Map<String, Map<String, int>> reactionCounts;
  final ValueChanged<ChatMessage>? onMessageLongPress;
  final List<ChatMessage> messages;
  final ScrollController scrollController;
  final String? currentUserId;
  final bool isLoading;
  final Function(ChatMessage) onPlayAudio;
  final Function() onPauseAudio;
  final Function() onResumeAudio;
  final ValueListenable<Duration>? audioPositionListenable;
  final ValueListenable<Duration>? audioDurationListenable;
  final ValueListenable<double>? audioSpeedListenable;
  final ValueChanged<Duration>? onSeekAudio;
  final ValueChanged<Duration>? onSkipAudio;
  final VoidCallback? onStopAudio;
  final VoidCallback? onCycleAudioSpeed;
  final Function(String?, String?) onDownloadFile; // Callback for download
  final String? playingMessageId; // ID of the message currently playing/paused
  final ja.PlayerState? playerState; // just_audio PlayerState
  final Map<String, UserProfile> participantsMap;
  final Function(UserProfile)? onAvatarTap; // Callback for avatar tap
  final Map<String, String> translations; // messageId -> translated text
  final Set<String> translatingIds; // messageIds currently translating
  final Function(ChatMessage)
  onTranslatePressed; // Callback when translate button pressed

  final ValueChanged<String>? onReplyTap;
  final String? focusedMessageId;
  final String? unreadDividerMessageId;
  final String? latestAnchorId;
  final Set<String> pendingMessageIds;
  final Set<String> unreadMessageIds;
  final ValueChanged<String>? onMessageVisible;
  final Map<String, DateTime> participantReadStates;
  final ValueChanged<ChatMessage>? onSwipeReply;

  const MessageListView({
    super.key,
    this.reactionCounts = const {},
    this.onMessageLongPress,
    this.onSwipeReply,
    this.participantReadStates = const {},
    this.onReplyTap,
    this.focusedMessageId,
    this.unreadDividerMessageId,
    this.latestAnchorId,
    this.pendingMessageIds = const {},
    this.unreadMessageIds = const {},
    this.onMessageVisible,
    required this.messages,
    required this.participantsMap,
    required this.scrollController,
    required this.currentUserId,
    required this.isLoading,
    required this.onPlayAudio,
    required this.onPauseAudio,
    required this.onResumeAudio,
    this.audioPositionListenable,
    this.audioDurationListenable,
    this.audioSpeedListenable,
    this.onSeekAudio,
    this.onSkipAudio,
    this.onStopAudio,
    this.onCycleAudioSpeed,
    required this.onDownloadFile,
    required this.playingMessageId,
    required this.playerState,
    required this.translations,
    required this.translatingIds,
    required this.onTranslatePressed,
    this.onAvatarTap, // Add to constructor
  });

  bool _isCallRecording(ChatMessage message) => FeatureLabels.isCallRecording(
        messageType: message.messageType,
        content: message.content,
        fileName: message.fileName,
        filePath: message.filePath,
      );

  bool _supportsTranslation(ChatMessage message) {
    final type = (message.messageType ?? '').toLowerCase();
    return !['file', 'image', 'video'].contains(type) &&
        !_isCallRecording(message);
  }

  // Build widget for audio message bubble
  Widget _buildAudioMessageBubble(
    BuildContext context,
    ChatMessage message,
    bool isMe,
  ) {
    final colors = Theme.of(context).colorScheme;
    final foreground = isMe ? colors.onPrimaryContainer : colors.onSecondaryContainer;
    final bool isCurrentlyPlayingThis = playingMessageId == message.id;
    final bool isPlaying =
        isCurrentlyPlayingThis && playerState?.playing == true;
    final bool isPaused =
        isCurrentlyPlayingThis &&
        playerState?.playing == false &&
        playerState?.processingState != ja.ProcessingState.idle &&
        playerState?.processingState != ja.ProcessingState.completed;
    final bool isActive = isPlaying || isPaused;
    final title = _isCallRecording(message)
        ? FeatureLabels.formatCallRecordingTitle(
            context,
            messageType: message.messageType,
            content: message.content,
            fileName: message.fileName,
            filePath: message.filePath,
          )
        : (message.content.isNotEmpty ? message.content : 'Audio Message');

    final bubbleMax = min(
      292.0,
      MediaQuery.sizeOf(context).width * 0.72,
    ).clamp(200.0, 292.0);
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8.0, horizontal: 10.0),
      constraints: BoxConstraints(
        minWidth: isActive ? min(260.0, bubbleMax) : 0,
        maxWidth: bubbleMax,
      ),
      decoration: BoxDecoration(
        color: isMe ? colors.primaryContainer : colors.secondaryContainer,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.all(4),
                constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
                icon: Icon(
                  isActive
                      ? (isPlaying
                            ? Icons.pause_circle_filled
                            : Icons.play_circle_filled)
                      : Icons.play_circle_outline,
                  color: foreground,
                ),
                onPressed: () {
                  if (isActive) {
                    if (isPlaying) {
                      onPauseAudio();
                    } else {
                      onResumeAudio();
                    }
                  } else {
                    onPlayAudio(message);
                  }
                },
                tooltip: isPlaying ? 'Pause' : 'Play',
              ),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(color: foreground, fontWeight: FontWeight.w500),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (message.filePath != null && message.fileName != null) ...[
                const SizedBox(width: 4),
                IconButton(
                  icon: Icon(
                    Icons.download_outlined,
                    size: 20,
                    color: foreground,
                  ),
                  tooltip: 'Download audio',
                  constraints: const BoxConstraints(),
                  padding: const EdgeInsets.all(4),
                  onPressed: () =>
                      onDownloadFile(message.filePath, message.fileName),
                ),
              ],
            ],
          ),
          if (isActive &&
              audioPositionListenable != null &&
              audioDurationListenable != null)
            _AudioPlaybackControls(
              foreground: foreground,
              positionListenable: audioPositionListenable!,
              durationListenable: audioDurationListenable!,
              speedListenable: audioSpeedListenable,
              fallbackDuration: _parseDurationFromLabel(message.content),
              isPlaying: isPlaying,
              onTogglePlayPause: isPlaying ? onPauseAudio : onResumeAudio,
              onSeek: onSeekAudio,
              onSkip: onSkipAudio,
              onStop: onStopAudio,
              onCycleSpeed: onCycleAudioSpeed,
            ),
        ],
      ),
    );
  }

  static Duration _parseDurationFromLabel(String text) {
    final match = RegExp(r'\((\d{1,3}):(\d{2})\)').firstMatch(text);
    if (match == null) return Duration.zero;
    final mins = int.tryParse(match.group(1) ?? '') ?? 0;
    final secs = int.tryParse(match.group(2) ?? '') ?? 0;
    return Duration(minutes: mins, seconds: secs);
  }

  // Build optimized profile image widget
  Widget _buildProfileImage(BuildContext context, String? imageUrl) {
    final colors = Theme.of(context).colorScheme;
    final double radius = 18; // Match existing radius
    return FlatAvatar(
      radius: radius,
      backgroundColor: colors.surfaceContainerHighest,
      child: imageUrl == null || imageUrl.isEmpty
          ? Icon(
              Icons.person,
              size: radius * 1.2,
              color: colors.onSurfaceVariant,
            ) // Adjusted size slightly
          : ClipRect(
              child: CachedNetworkImage(
                imageUrl: imageUrl,
                width: radius * 2,
                height: radius * 2,
                fit: BoxFit.cover,
                fadeInDuration: Duration.zero,
                fadeOutDuration: Duration.zero,
                memCacheWidth:
                    (radius * 2 * MediaQuery.of(context).devicePixelRatio)
                        .round(),
                memCacheHeight:
                    (radius * 2 * MediaQuery.of(context).devicePixelRatio)
                        .round(),
                placeholder: (context, url) => Container(
                  color: colors.surfaceContainerHighest,
                  child: Icon(
                    Icons.person,
                    size: radius * 1.2,
                    color: colors.onSurfaceVariant,
                  ),
                ),
                errorWidget: (context, url, error) => Icon(
                  Icons.error,
                  size: radius * 1.2,
                  color: colors.error,
                ),
                cacheKey: imageUrl,
                useOldImageOnUrlChange: true,
                maxHeightDiskCache: (radius * 4).round(),
                maxWidthDiskCache: (radius * 4).round(),
              ),
            ),
    );
  }

  String? _attachmentMediaType(ChatMessage message) {
    if (message.filePath?.trim().isNotEmpty != true) return null;
    final type = message.messageType?.toLowerCase();
    if (type == 'image' || type == 'video') return type;
    final mime = message.mimeType?.toLowerCase() ?? '';
    if (mime.startsWith('image/')) return 'image';
    if (mime.startsWith('video/')) return 'video';

    for (final value in [message.fileName, message.filePath]) {
      if (value == null) continue;
      final path = (Uri.tryParse(value)?.path ?? value).toLowerCase();
      final fileName = path.split('/').last;
      final dot = fileName.lastIndexOf('.');
      if (dot < 0) continue;
      final extension = fileName.substring(dot + 1);
      if (const {
        'jpg',
        'jpeg',
        'png',
        'gif',
        'webp',
        'bmp',
        'heic',
        'heif',
      }.contains(extension)) {
        return 'image';
      }
      if (const {
        'mp4',
        'mov',
        'm4v',
        '3gp',
        'avi',
        'mkv',
        'webm',
        'flv',
        'wmv',
      }.contains(extension)) {
        return 'video';
      }
    }
    return null;
  }

  Widget _buildImageMessageBubble(
    BuildContext context,
    ChatMessage message,
    String imageUrl,
  ) {
    final name =
        message.fileName ??
        Uri.tryParse(imageUrl)?.pathSegments.lastOrNull ??
        'Image';
    final colors = Theme.of(context).colorScheme;
    return InkWell(
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ImageViewerScreen(
            imageUrl: imageUrl,
            heroTag: message.id,
            title: name,
            onDownload: () => onDownloadFile(message.filePath, name),
          ),
        ),
      ),
      child: Hero(
        tag: message.id,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          child: SizedBox(
            width: 220,
            child: AspectRatio(
              aspectRatio: 4 / 3,
              child: AttachmentAccess(
                url: imageUrl,
                builder: (headers) => CachedNetworkImage(
                  httpHeaders: headers,
                  imageUrl: imageUrl,
                  memCacheWidth: 660,
                  fit: BoxFit.cover,
                  placeholder: (context, _) =>
                      ColoredBox(color: colors.surfaceContainerHighest),
                  errorWidget: (context, _, error) => ColoredBox(
                    color: colors.surfaceContainerHighest,
                    child: Center(
                      child: Icon(
                        Icons.broken_image_outlined,
                        color: colors.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  // Helper method to get file icon based on extension
  IconData _getFileIcon(String fileName) {
    final String extension = fileName.toLowerCase().split('.').last;

    // Document types
    if (['pdf'].contains(extension)) {
      return Icons.picture_as_pdf;
    } else if (['doc', 'docx', 'odt', 'rtf'].contains(extension)) {
      return Icons.description;
    } else if (['xls', 'xlsx', 'csv'].contains(extension)) {
      return Icons.table_chart;
    } else if (['ppt', 'pptx'].contains(extension)) {
      return Icons.slideshow;
    } else if (['txt', 'md'].contains(extension)) {
      return Icons.article;
    }
    // Media types
    else if (['mp3', 'wav', 'ogg', 'aac', 'm4a'].contains(extension)) {
      return Icons.audio_file;
    } else if ([
      'mp4',
      'mov',
      'avi',
      'mkv',
      'webm',
      'flv',
    ].contains(extension)) {
      return Icons.video_file;
    } else if ([
      'jpg',
      'jpeg',
      'png',
      'gif',
      'bmp',
      'webp',
    ].contains(extension)) {
      return Icons.image;
    }
    // Archive types
    else if (['zip', 'rar', '7z', 'tar', 'gz'].contains(extension)) {
      return Icons.folder_zip;
    }
    // Code types
    else if ([
      'html',
      'css',
      'js',
      'json',
      'xml',
      'py',
      'java',
      'kt',
      'dart',
      'swift',
      'cpp',
      'c',
      'h',
    ].contains(extension)) {
      return Icons.code;
    }

    // Default
    return Icons.insert_drive_file;
  }

  // Build widget for video message bubble (with play overlay and download)
  Widget _buildVideoMessageBubble(
    BuildContext context,
    ChatMessage message,
    String videoUrl,
    bool isMe,
  ) {
    final colors = Theme.of(context).colorScheme;
    final foreground =
        isMe ? colors.onPrimaryContainer : colors.onSecondaryContainer;
    final name =
        message.fileName ??
        Uri.tryParse(videoUrl)?.pathSegments.lastOrNull ??
        'Video';
    final displayTitle = _isCallRecording(message)
        ? FeatureLabels.formatCallRecordingTitle(
            context,
            messageType: message.messageType,
            content: message.content,
            fileName: message.fileName,
            filePath: message.filePath,
          )
        : (message.content.isNotEmpty ? message.content : name);
    final heroTag = 'video_${message.id}';

    return Container(
      width: 240,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: isMe ? colors.primaryContainer : colors.secondaryContainer,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => VideoViewerScreen(
                  videoUrl: videoUrl,
                  heroTag: heroTag,
                  title: name,
                  onDownload: () => onDownloadFile(message.filePath, name),
                ),
              ),
            ),
            child: Hero(
              tag: heroTag,
              child: AspectRatio(
                aspectRatio: 16 / 9,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    VideoAttachmentThumbnail(videoUrl: videoUrl),
                    const Center(
                      child: FlatAvatar(
                        radius: 22,
                        backgroundColor: Colors.black54,
                        child: Icon(
                          Icons.play_arrow_rounded,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    displayTitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: foreground,
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                IconButton(
                  icon: Icon(
                    Icons.download_outlined,
                    size: 20,
                    color: foreground,
                  ),
                  tooltip: 'Download video',
                  visualDensity: VisualDensity.compact,
                  constraints: const BoxConstraints(
                    minWidth: 32,
                    minHeight: 32,
                  ),
                  padding: const EdgeInsets.all(4),
                  onPressed: () => onDownloadFile(message.filePath, name),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // Build widget for file message bubble
  Widget _buildFileMessageBubble(
    BuildContext context,
    ChatMessage message,
    bool isMe,
  ) {
    final colors = Theme.of(context).colorScheme;
    final foreground = isMe ? colors.onPrimaryContainer : colors.onSecondaryContainer;
    final String fileName = message.fileName ?? 'Unknown File';
    final String fileSize = message.fileSize != null
        ? _formatBytes(message.fileSize!, 1)
        : '';

    return GestureDetector(
      onTap: () => onDownloadFile(message.filePath, message.fileName),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8.0, horizontal: 12.0),
        decoration: BoxDecoration(
          color: isMe ? colors.primaryContainer : colors.secondaryContainer,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              _getFileIcon(fileName),
              color: foreground,
            ),
            const SizedBox(width: 8),
            Flexible(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    fileName,
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: foreground,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (fileSize.isNotEmpty)
                    Text(
                      fileSize,
                      style: TextStyle(
                        fontSize: 12,
                        color: foreground.withAlpha(190),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Icon(
              Icons.download_for_offline,
              size: 20,
              color: foreground,
            ),
          ],
        ),
      ),
    );
  }

  int _unreadByOthersCount(ChatMessage message) {
    if (participantReadStates.isEmpty || message.senderId == null) return 0;
    var count = 0;
    for (final entry in participantReadStates.entries) {
      if (entry.key == message.senderId) continue;
      if (entry.value.isBefore(message.timestamp)) {
        count++;
      }
    }
    return count;
  }

  bool _isAlbumMedia(ChatMessage m) {
    final kind = _attachmentMediaType(m);
    return (kind == 'image' || kind == 'video') &&
        m.albumId != null &&
        m.albumId!.isNotEmpty &&
        m.filePath != null;
  }

  List<ChatMessage> _albumGroupAt(int index) {
    final first = messages[index];
    if (!_isAlbumMedia(first)) return [first];
    if (index > 0) {
      final prev = messages[index - 1];
      if (_isAlbumMedia(prev) &&
          prev.albumId == first.albumId &&
          prev.senderId == first.senderId &&
          first.id != unreadDividerMessageId &&
          first.id != focusedMessageId) {
        return const [];
      }
    }
    final group = <ChatMessage>[first];
    for (var i = index + 1; i < messages.length; i++) {
      final next = messages[i];
      if (!_isAlbumMedia(next) ||
          next.albumId != first.albumId ||
          next.senderId != first.senderId ||
          next.id == unreadDividerMessageId ||
          next.id == focusedMessageId) {
        break;
      }
      group.add(next);
    }
    return group;
  }

  Widget _buildAlbumGrid(BuildContext context, List<ChatMessage> group) {
    final colors = Theme.of(context).colorScheme;
    const tileSize = 112.0;
    return SizedBox(
      width: tileSize * 2 + 4,
      child: Wrap(
        spacing: 4,
        runSpacing: 4,
        children: [
          for (final item in group)
            GestureDetector(
              onLongPress: () => onMessageLongPress?.call(item),
              child: InkWell(
                onTap: () {
                  final url = AppConfig.resolveUrl(item.filePath!);
                  final kind = _attachmentMediaType(item);
                  final name = item.fileName ?? 'Media';
                  if (kind == 'video') {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => VideoViewerScreen(
                          videoUrl: url,
                          heroTag: 'video_${item.id}',
                          title: name,
                          onDownload: () => onDownloadFile(item.filePath, name),
                        ),
                      ),
                    );
                  } else {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => ImageViewerScreen(
                          imageUrl: url,
                          heroTag: item.id,
                          title: name,
                          onDownload: () => onDownloadFile(item.filePath, name),
                        ),
                      ),
                    );
                  }
                },
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                  child: SizedBox(
                    width: tileSize,
                    height: tileSize,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        if (_attachmentMediaType(item) == 'video')
                          VideoAttachmentThumbnail(
                            videoUrl: AppConfig.resolveUrl(item.filePath!),
                          )
                        else
                          AttachmentAccess(
                            url: AppConfig.resolveUrl(item.filePath!),
                            builder: (headers) => CachedNetworkImage(
                              httpHeaders: headers,
                              imageUrl: AppConfig.resolveUrl(item.filePath!),
                              memCacheWidth: 360,
                              fit: BoxFit.cover,
                              placeholder: (_, _) =>
                                  ColoredBox(color: colors.surfaceContainerHighest),
                              errorWidget: (_, _, _) => ColoredBox(
                                color: colors.surfaceContainerHighest,
                                child: const Icon(Icons.broken_image_outlined),
                              ),
                            ),
                          ),
                        if (_attachmentMediaType(item) == 'video')
                          const Center(
                            child: FlatAvatar(
                              radius: 16,
                              backgroundColor: Colors.black54,
                              child: Icon(
                                Icons.play_arrow_rounded,
                                color: Colors.white,
                                size: 20,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildRichText(BuildContext context, String text, Color textColor) {
    return _RichMessageText(text: text, textColor: textColor);
  }

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (messages.isEmpty) {
      return const Center(child: Text('No messages yet.'));
    }

    final targetId = focusedMessageId;
    final anchorId = targetId ?? latestAnchorId;
    final anchorIndex = messages.indexWhere(
      (message) => message.id == anchorId,
    );
    final split = targetId == null ? anchorIndex + 1 : anchorIndex;
    Widget buildMessage(BuildContext context, int index) {
      final message = messages[index];
      final bool isMe =
          message.senderId != null && message.senderId == currentUserId;

      if (message.senderId == null || message.messageType == 'system') {
        final systemText = SystemMessageLabels.formatChatSystemMessage(
          context,
          message,
        );
        if (systemText.isEmpty) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 20),
          child: Center(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: Theme.of(context)
                    .colorScheme
                    .surfaceContainerHighest
                    .withAlpha(180),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                systemText,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        );
      }

      final albumGroup = _albumGroupAt(index);
      if (albumGroup.isEmpty) {
        return const SizedBox.shrink();
      }

      final mediaType = _attachmentMediaType(message);
      String? previewUrl;
      Widget messageBubble;
      if (albumGroup.length >= 2) {
        messageBubble = _buildAlbumGrid(context, albumGroup);
      } else if (message.messageType == 'audio') {
        messageBubble = _buildAudioMessageBubble(context, message, isMe);
      } else if (mediaType == 'image' && message.filePath != null) {
        messageBubble = _buildImageMessageBubble(
          context,
          message,
          AppConfig.resolveUrl(message.filePath!),
        );
      } else if (mediaType == 'video' && message.filePath != null) {
        messageBubble = _buildVideoMessageBubble(
          context,
          message,
          AppConfig.resolveUrl(message.filePath!),
          isMe,
        );
      } else if (message.messageType == 'file' || message.filePath != null) {
        messageBubble = _buildFileMessageBubble(context, message, isMe);
      } else {
        previewUrl = extractFirstUrl(message.content);
        final textColor = isMe
            ? Theme.of(context).colorScheme.onPrimaryContainer
            : Theme.of(context).colorScheme.onSecondaryContainer;
        messageBubble = Container(
          padding: const EdgeInsets.symmetric(vertical: 8.0, horizontal: 12.0),
          decoration: BoxDecoration(
            color: isMe
                ? Theme.of(context).colorScheme.primaryContainer
                : Theme.of(context).colorScheme.secondaryContainer,
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              _buildRichText(context, message.content, textColor),
              if (previewUrl != null)
                LinkPreviewCard(url: previewUrl, isMe: isMe),
            ],
          ),
        );
      }

      final unreadByOthers = _unreadByOthersCount(
        albumGroup.length >= 2 ? albumGroup.last : message,
      );
      final timestampText = Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (unreadByOthers > 0) ...[
            Text(
              '$unreadByOthers',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Theme.of(context).colorScheme.primary,
                fontWeight: FontWeight.bold,
                fontSize: 11,
              ),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            DateFormat('HH:mm').format(message.timestamp.toLocal()),
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontSize: 10,
            ),
          ),
        ],
      );

      // Try to get sender profile from participantsMap, or create a basic one if not found
      UserProfile? senderProfile = participantsMap[message.senderId];
      if (senderProfile == null) {
        debugPrint(
          "** MessageListView: Sender profile not found for ID: ${message.senderId}",
        );
        debugPrint(
          "** MessageListView: Available participant IDs: ${participantsMap.keys.toList()}",
        );

        // Create a basic UserProfile for the sender if not found in participantsMap
        // This allows the avatar tap to work for non-friends too
        senderProfile = UserProfile(
          id: message.senderId ?? '',
          email: '', // We don't have the email, but it's required
          nickname: message.senderName ?? 'Unknown',
        );
      }
      final String? avatarUrl = senderProfile.profileImageUrl;
      final String? fullAvatarUrl = avatarUrl != null && avatarUrl.isNotEmpty
          ? AppConfig.resolveUrl(avatarUrl)
          : null;

      final avatarWidget = InkWell(
        // Wrap avatar with InkWell for tap
        onTap: onAvatarTap != null
            ? () => senderProfile != null ? onAvatarTap!(senderProfile) : null
            : null,
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
        child: _buildProfileImage(context, fullAvatarUrl),
      );
      Widget row = Container(
        color: message.id == focusedMessageId
            ? Theme.of(context).colorScheme.primaryContainer
            : null,
        padding: const EdgeInsets.symmetric(vertical: 4.0, horizontal: 8.0),
        child: Row(
          mainAxisAlignment: isMe
              ? MainAxisAlignment.end
              : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (!isMe) ...[
              Column(
                children: [
                  avatarWidget,
                  const SizedBox(height: 2),
                  Text(
                    senderProfile.nickname.isNotEmpty
                        ? senderProfile.nickname
                        : (senderProfile.name ?? 'Unknown'),
                    style: TextStyle(
                      fontSize: 10,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 8),
            ],
            Flexible(
              child: Column(
                crossAxisAlignment: isMe
                    ? CrossAxisAlignment.end
                    : CrossAxisAlignment.start,
                children: [
                  if (message.isForwarded)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 2),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.forward,
                            size: 12,
                            color: Theme.of(context).colorScheme.onSurfaceVariant,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            FeatureLabels.text(context, 'forwardedLabel'),
                            style: TextStyle(
                              fontSize: 10,
                              color: Theme.of(context).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  if (message.reply case final quote? when quote['id'] != null)
                    TextButton.icon(
                      icon: const Icon(Icons.reply, size: 16),
                      onPressed: () => onReplyTap?.call(quote['id']!),
                      label: Text(
                        "${quote['senderName']}: ${quote['text']}",
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Flexible(
                        child: GestureDetector(
                          onLongPress: () => onMessageLongPress?.call(message),
                          child: messageBubble,
                        ),
                      ),
                      // Show translate button for other users' text & spoken voice messages
                      // Unify call recordings (audio/video) and media attachments without translate buttons
                      if (!isMe &&
                          _supportsTranslation(message) &&
                          message.content.trim().isNotEmpty) ...[
                        const SizedBox(width: 4),
                        translatingIds.contains(message.id)
                            ? SizedBox(
                                width: 20,
                                height: 20,
                                child: const CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : IconButton(
                                icon: const Icon(Icons.translate, size: 20),
                                tooltip: ManualLocalizations.getTranslation(
                                  context,
                                  'translate',
                                ),
                                onPressed: () => onTranslatePressed(message),
                              ),
                      ],
                    ],
                  ),
                  if (reactionCounts[message.id] case final counts? when counts.isNotEmpty)
                    Wrap(spacing: 8, children: [
                      for (final entry in counts.entries) Text('${entry.key} ${entry.value}'),
                    ]),
                  if (translations.containsKey(message.id) &&
                      _supportsTranslation(message)) ...[
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        vertical: 6,
                        horizontal: 10,
                      ),
                      decoration: BoxDecoration(
                        color: Theme.of(
                          context,
                        ).colorScheme.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      ),
                      child: SelectableText(
                        translations[message.id] ?? '',
                        style: Theme.of(context).textTheme.bodyMedium
                            ?.copyWith(
                              color: Theme.of(
                                context,
                              ).colorScheme.onSurfaceVariant,
                            ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 4),
                  timestampText,
                ],
              ),
            ),
            if (isMe) ...[
              const SizedBox(width: 8),
              Column(
                children: [
                  avatarWidget,
                  const SizedBox(height: 2),
                  Text(
                    senderProfile.nickname.isNotEmpty
                        ? senderProfile.nickname
                        : (senderProfile.name ?? 'Unknown'),
                    style: TextStyle(
                      fontSize: 10,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      );
      if (onSwipeReply != null) {
        row = _SwipeToReplyWrapper(
          onReply: () => onSwipeReply!(message),
          child: row,
        );
      }
      if (onMessageVisible != null &&
          (message.id == focusedMessageId ||
              unreadMessageIds.contains(message.id) ||
              pendingMessageIds.contains(message.id))) {
        row = _VisibleMessage(
          onVisible: () => onMessageVisible!(message.id),
          child: row,
        );
      }
      final localTimestamp = message.timestamp.toLocal();
      int prevVisibleIndex = index - 1;
      while (prevVisibleIndex >= 0 && messages[prevVisibleIndex].senderId == null) {
        prevVisibleIndex--;
      }
      final prevDate = prevVisibleIndex >= 0
          ? messages[prevVisibleIndex].timestamp.toLocal()
          : null;
      final showDateDivider = prevDate == null ||
          prevDate.year != localTimestamp.year ||
          prevDate.month != localTimestamp.month ||
          prevDate.day != localTimestamp.day;

      final List<Widget> columnChildren = [];
      if (showDateDivider) {
        columnChildren.add(
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 16),
            child: Row(
              children: [
                const Expanded(child: Divider()),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Text(
                    DateFormat('yyyy.MM.dd').format(localTimestamp),
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                      fontSize: 11,
                    ),
                  ),
                ),
                const Expanded(child: Divider()),
              ],
            ),
          ),
        );
      }
      if (message.id == unreadDividerMessageId) {
        columnChildren.add(
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Row(
              children: [
                const Expanded(child: Divider()),
                Flexible(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Text(
                      ChatLabels.unreadDivider(context),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                const Expanded(child: Divider()),
              ],
            ),
          ),
        );
      }
      if (columnChildren.isNotEmpty) {
        row = Column(
          mainAxisSize: MainAxisSize.min,
          children: [...columnChildren, row],
        );
      }
      return KeyedSubtree(key: ValueKey(message.id), child: row);
    }

    if (anchorIndex < 0) {
      return ListView.builder(
        controller: scrollController,
        reverse: true,
        itemCount: messages.length,
        itemBuilder: (context, index) =>
            buildMessage(context, messages.length - 1 - index),
      );
    }
    const center = ValueKey('focusedMessage');
    return CustomScrollView(
      controller: scrollController,
      center: center,
      anchor: targetId == null ? 1 : 0.25,
      slivers: [
        SliverList.builder(
          itemCount: split,
          itemBuilder: (context, index) =>
              buildMessage(context, split - 1 - index),
        ),
        SliverList.builder(
          key: center,
          itemCount: messages.length - split,
          itemBuilder: (context, index) => buildMessage(context, split + index),
        ),
      ],
    );
  }
}

class _VisibleMessage extends SingleChildRenderObjectWidget {
  const _VisibleMessage({
    required super.child,
    required this.onVisible,
  });

  final VoidCallback onVisible;

  @override
  RenderProxyBox createRenderObject(BuildContext context) =>
      _RenderVisibleMessage(onVisible);

  @override
  void updateRenderObject(
    BuildContext context,
    _RenderVisibleMessage renderObject,
  ) {
    renderObject.onVisible = onVisible;
  }
}

class _RenderVisibleMessage extends RenderProxyBox {
  _RenderVisibleMessage(this.onVisible);

  VoidCallback onVisible;

  @override
  void paint(PaintingContext context, Offset offset) {
    super.paint(context, offset);
    final viewport = RenderAbstractViewport.maybeOf(this);
    if (viewport == null ||
        !viewport.paintBounds.overlaps(
          MatrixUtils.transformRect(getTransformTo(viewport), paintBounds),
        )) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (attached) onVisible();
    });
  }
}

class _SwipeToReplyWrapper extends StatefulWidget {
  final Widget child;
  final VoidCallback onReply;

  const _SwipeToReplyWrapper({
    required this.child,
    required this.onReply,
  });

  @override
  State<_SwipeToReplyWrapper> createState() => _SwipeToReplyWrapperState();
}

class _SwipeToReplyWrapperState extends State<_SwipeToReplyWrapper> {
  double _dx = 0;
  bool _triggered = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.translucent,
      onHorizontalDragUpdate: (details) {
        final next = (_dx + details.delta.dx).clamp(0.0, 56.0);
        if (next >= 38.0 && !_triggered) {
          _triggered = true;
          HapticFeedback.lightImpact();
        }
        setState(() => _dx = next);
      },
      onHorizontalDragEnd: (_) {
        if (_triggered) widget.onReply();
        setState(() {
          _dx = 0;
          _triggered = false;
        });
      },
      onHorizontalDragCancel: () => setState(() {
        _dx = 0;
        _triggered = false;
      }),
      child: Stack(
        alignment: Alignment.centerLeft,
        children: [
          if (_dx > 6)
            Padding(
              padding: const EdgeInsets.only(left: 12),
              child: Icon(
                Icons.reply,
                size: 20,
                color: _triggered
                    ? Theme.of(context).colorScheme.primary
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          Transform.translate(
            offset: Offset(_dx, 0),
            child: widget.child,
          ),
        ],
      ),
    );
  }
}

class _AudioPlaybackControls extends StatefulWidget {
  const _AudioPlaybackControls({
    required this.foreground,
    required this.positionListenable,
    required this.durationListenable,
    this.speedListenable,
    this.fallbackDuration = Duration.zero,
    required this.isPlaying,
    required this.onTogglePlayPause,
    this.onSeek,
    this.onSkip,
    this.onStop,
    this.onCycleSpeed,
  });

  final Color foreground;
  final ValueListenable<Duration> positionListenable;
  final ValueListenable<Duration> durationListenable;
  final ValueListenable<double>? speedListenable;
  final Duration fallbackDuration;
  final bool isPlaying;
  final VoidCallback onTogglePlayPause;
  final ValueChanged<Duration>? onSeek;
  final ValueChanged<Duration>? onSkip;
  final VoidCallback? onStop;
  final VoidCallback? onCycleSpeed;

  @override
  State<_AudioPlaybackControls> createState() => _AudioPlaybackControlsState();
}

class _AudioPlaybackControlsState extends State<_AudioPlaybackControls> {
  double? _draggingMs;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Duration>(
      valueListenable: widget.durationListenable,
      builder: (context, streamDuration, _) {
        final effectiveTotal = streamDuration > Duration.zero
            ? streamDuration
            : widget.fallbackDuration;
        final totalMs = effectiveTotal.inMilliseconds.toDouble();

        return ValueListenableBuilder<Duration>(
          valueListenable: widget.positionListenable,
          builder: (context, position, _) {
            final currentMs = (_draggingMs ?? position.inMilliseconds.toDouble())
                .clamp(0.0, totalMs > 0 ? totalMs : 1.0);
            final displayPosition = Duration(milliseconds: currentMs.round());

            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SliderTheme(
                  data: SliderTheme.of(context).copyWith(
                    trackHeight: 3,
                    thumbShape: const RoundSliderThumbShape(
                      enabledThumbRadius: 6,
                    ),
                    overlayShape: const RoundSliderOverlayShape(
                      overlayRadius: 12,
                    ),
                    activeTrackColor: widget.foreground,
                    inactiveTrackColor: widget.foreground.withAlpha(70),
                    thumbColor: widget.foreground,
                  ),
                  child: Slider(
                    min: 0,
                    max: totalMs > 0 ? totalMs : 1.0,
                    value: currentMs,
                    onChanged: totalMs > 0 && widget.onSeek != null
                        ? (val) => setState(() => _draggingMs = val)
                        : null,
                    onChangeEnd: totalMs > 0 && widget.onSeek != null
                        ? (val) {
                            setState(() => _draggingMs = null);
                            widget.onSeek!(Duration(milliseconds: val.round()));
                          }
                        : null,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        formatMediaDuration(displayPosition),
                        style: TextStyle(
                          fontSize: 11,
                          color: widget.foreground.withAlpha(200),
                        ),
                      ),
                      Text(
                        formatMediaDuration(effectiveTotal),
                        style: TextStyle(
                          fontSize: 11,
                          color: widget.foreground.withAlpha(200),
                        ),
                      ),
                    ],
                  ),
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    IconButton(
                      icon: Icon(Icons.replay_5, size: 19, color: widget.foreground),
                      tooltip: '-5s',
                      visualDensity: VisualDensity.compact,
                      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                      padding: const EdgeInsets.all(4),
                      onPressed: widget.onSkip == null
                          ? null
                          : () => widget.onSkip!(const Duration(seconds: -5)),
                    ),
                    IconButton(
                      icon: Icon(
                        widget.isPlaying ? Icons.pause : Icons.play_arrow,
                        size: 21,
                        color: widget.foreground,
                      ),
                      tooltip: widget.isPlaying ? 'Pause' : 'Play',
                      visualDensity: VisualDensity.compact,
                      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                      padding: const EdgeInsets.all(4),
                      onPressed: widget.onTogglePlayPause,
                    ),
                    IconButton(
                      icon: Icon(Icons.forward_5, size: 19, color: widget.foreground),
                      tooltip: '+5s',
                      visualDensity: VisualDensity.compact,
                      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                      padding: const EdgeInsets.all(4),
                      onPressed: widget.onSkip == null
                          ? null
                          : () => widget.onSkip!(const Duration(seconds: 5)),
                    ),
                    if (widget.speedListenable != null && widget.onCycleSpeed != null)
                      ValueListenableBuilder<double>(
                        valueListenable: widget.speedListenable!,
                        builder: (context, speed, _) => TextButton(
                          style: TextButton.styleFrom(
                            foregroundColor: widget.foreground,
                            minimumSize: const Size(36, 28),
                            padding: const EdgeInsets.symmetric(horizontal: 6),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          onPressed: widget.onCycleSpeed,
                          child: Text(
                            formatPlaybackSpeed(speed),
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    if (widget.onStop != null)
                      IconButton(
                        icon: Icon(Icons.stop, size: 18, color: widget.foreground),
                        tooltip: 'Stop',
                        visualDensity: VisualDensity.compact,
                        constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                        padding: const EdgeInsets.all(4),
                        onPressed: widget.onStop,
                      ),
                  ],
                ),
              ],
            );
          },
        );
      },
    );
  }
}

class _RichMessageText extends StatefulWidget {
  final String text;
  final Color textColor;

  const _RichMessageText({required this.text, required this.textColor});

  @override
  State<_RichMessageText> createState() => _RichMessageTextState();
}

class _RichMessageTextState extends State<_RichMessageText> {
  static final RegExp _tokenRegex = RegExp(
    r'(https?://[^\s<>()]+|@[^\s@]+)',
    caseSensitive: false,
  );
  final List<TapGestureRecognizer> _recognizers = [];

  void _disposeRecognizers() {
    for (final r in _recognizers) {
      r.dispose();
    }
    _recognizers.clear();
  }

  @override
  void didUpdateWidget(covariant _RichMessageText oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.text != widget.text) {
      _disposeRecognizers();
    }
  }

  @override
  void dispose() {
    _disposeRecognizers();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final matches = _tokenRegex.allMatches(widget.text).toList();
    if (matches.isEmpty) {
      return Text(widget.text, style: TextStyle(color: widget.textColor));
    }
    _disposeRecognizers();
    final accent = Theme.of(context).colorScheme.primary;
    final spans = <InlineSpan>[];
    var cursor = 0;
    for (final m in matches) {
      if (m.start > cursor) {
        spans.add(TextSpan(text: widget.text.substring(cursor, m.start)));
      }
      final token = m.group(0)!;
      if (token.toLowerCase().startsWith('http')) {
        final recognizer = TapGestureRecognizer()
          ..onTap = () {
            final uri = Uri.tryParse(token);
            if (uri != null) {
              launchUrl(uri, mode: LaunchMode.externalApplication);
            }
          };
        _recognizers.add(recognizer);
        spans.add(
          TextSpan(
            text: token,
            style: TextStyle(
              color: accent,
              decoration: TextDecoration.underline,
            ),
            recognizer: recognizer,
          ),
        );
      } else {
        spans.add(
          TextSpan(
            text: token,
            style: TextStyle(color: accent, fontWeight: FontWeight.bold),
          ),
        );
      }
      cursor = m.end;
    }
    if (cursor < widget.text.length) {
      spans.add(TextSpan(text: widget.text.substring(cursor)));
    }
    return Text.rich(
      TextSpan(style: TextStyle(color: widget.textColor), children: spans),
    );
  }
}
