import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:video_thumbnail/video_thumbnail.dart';

class VideoAttachmentThumbnail extends StatefulWidget {
  const VideoAttachmentThumbnail({super.key, required this.videoUrl});

  final String videoUrl;

  @override
  State<VideoAttachmentThumbnail> createState() =>
      _VideoAttachmentThumbnailState();
}

class _VideoAttachmentThumbnailState extends State<VideoAttachmentThumbnail> {
  Future<Uint8List?>? _thumbnail;

  @override
  void initState() {
    super.initState();
    _loadThumbnail();
  }

  @override
  void didUpdateWidget(VideoAttachmentThumbnail oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.videoUrl != widget.videoUrl) _loadThumbnail();
  }

  void _loadThumbnail() {
    if (!DevicePlatform.isMobile) {
      _thumbnail = Future.value(null);
      return;
    }
    final url = widget.videoUrl;
    final isRemote =
        url.startsWith('http://') || url.startsWith('https://');
    _thumbnail = (isRemote
            ? ChatService().attachmentHeaders(url)
            : Future.value(const <String, String>{}))
        .then(
          (headers) => VideoThumbnail.thumbnailData(
            video: url,
            headers: headers.isEmpty ? null : headers,
            imageFormat: ImageFormat.JPEG,
            maxWidth: 480,
            quality: 75,
          ),
        );
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Uint8List?>(
      future: _thumbnail,
      builder: (context, snapshot) {
        final bytes = snapshot.data;
        if (bytes != null && bytes.isNotEmpty) {
          return Image.memory(bytes, fit: BoxFit.cover, gaplessPlayback: true);
        }
        return ColoredBox(
          color: Theme.of(context).colorScheme.surfaceContainerHighest,
        );
      },
    );
  }
}
