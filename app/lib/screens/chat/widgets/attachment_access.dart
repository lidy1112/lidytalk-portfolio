import 'package:flutter/material.dart';
import 'package:lidytalk/services/chat_service.dart';

class AttachmentAccess extends StatefulWidget {
  const AttachmentAccess({super.key, required this.url, required this.builder});

  final String url;
  final Widget Function(Map<String, String>) builder;

  @override
  State<AttachmentAccess> createState() => _AttachmentAccessState();
}

class _AttachmentAccessState extends State<AttachmentAccess> {
  late Future<Map<String, String>> headers = ChatService().attachmentHeaders(
    widget.url,
  );

  @override
  void didUpdateWidget(AttachmentAccess oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.url != widget.url) {
      headers = ChatService().attachmentHeaders(widget.url);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, String>>(
    future: headers,
    builder: (_, state) {
      if (state.hasError) return const Icon(Icons.broken_image_outlined);
      if (!state.hasData) return const SizedBox.shrink();
      return widget.builder(state.requireData);
    },
  );
}
