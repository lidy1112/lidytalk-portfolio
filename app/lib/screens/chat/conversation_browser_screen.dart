import 'widgets/attachment_access.dart';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'widgets/image_viewer_screen.dart';
import 'widgets/video_attachment_thumbnail.dart';
import 'widgets/video_viewer_screen.dart';

class ConversationBrowserScreen extends StatefulWidget {
  const ConversationBrowserScreen({
    super.key,
    required this.roomId,
    required this.attachments,
    required this.onDownload,
    this.cachedMessages = const [],
  });
  final String roomId;
  final bool attachments;
  final List<ChatMessage> cachedMessages;
  final void Function(String?, String?) onDownload;
  @override
  State<ConversationBrowserScreen> createState() => _BrowserState();
}

class _BrowserState extends State<ConversationBrowserScreen> {
  final search = TextEditingController();
  final List<ChatMessage> items = [];
  String kind = 'all', query = '';
  bool loading = false, more = false, error = false;
  int generation = 0, offset = 0;
  Map<String, String> translationHits = {};

  @override
  void initState() {
    super.initState();
    kind = widget.attachments ? 'image' : 'all';
    load(reset: true);
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> load({bool reset = false}) async {
    if (loading && !reset) return;
    final request = reset ? ++generation : generation;
    if (reset) {
      offset = 0;
      final needle = query.toLowerCase();
      translationHits = {
        if (!widget.attachments && needle.isNotEmpty)
          for (final m in widget.cachedMessages)
            if (m.chatroomId == widget.roomId && m.targetLanguage != null)
              if (m.translationFor(m.targetLanguage!) case final text?
                  when text.toLowerCase().contains(needle))
                m.id: text,
      };
    }
    setState(() {
      loading = true;
      error = false;
      if (reset) items.clear();
    });
    try {
      final path = '/safety/rooms/${widget.roomId}/browse';
      final scan = translationHits.length > 1000;
      final initialCount = items.length;
      do {
        final params = {'q': scan ? '' : query, 'kind': kind, 'offset': offset};
        final dio = AuthService().dio;
        final response = translationHits.isEmpty || scan
            ? await dio.get(path, queryParameters: params)
            : await dio.post(
                path,
                queryParameters: params,
                data: {'ids': translationHits.keys.toList()},
              );
        if (!mounted || request != generation) return;
        final fetched = (response.data['items'] as List)
            .map((e) => ChatMessage.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        final needle = query.toLowerCase();
        setState(() {
          offset += fetched.length;
          items.addAll(
            fetched.where(
              (m) =>
                  !scan ||
                  translationHits.containsKey(m.id) ||
                  m.content.toLowerCase().contains(needle) ||
                  (m.fileName ?? '').toLowerCase().contains(needle),
            ),
          );
          more = fetched.isNotEmpty && response.data['hasMore'] == true;
        });
      } while (scan && more && initialCount == items.length);
    } catch (_) {
      if (mounted && request == generation) setState(() => error = true);
    } finally {
      if (mounted && request == generation) setState(() => loading = false);
    }
  }

  String mediaType(ChatMessage m) {
    if (m.messageType == 'audio') return 'audio/unknown';
    if ((m.mimeType ?? '').isNotEmpty) return m.mimeType!;
    final path = (m.fileName ?? m.filePath ?? '')
        .toLowerCase()
        .split('?')
        .first;
    if (RegExp(r'\.(jpg|jpeg|png|gif|webp|heic)$').hasMatch(path)) {
      return 'image/unknown';
    }
    if (RegExp(r'\.(mp4|mov|m4v|webm|avi)$').hasMatch(path)) {
      return 'video/unknown';
    }
    if (RegExp(r'\.(mp3|m4a|wav|aac|ogg)$').hasMatch(path)) {
      return 'audio/unknown';
    }
    return '';
  }

  void open(ChatMessage m) {
    final url = m.filePath == null ? '' : AppConfig.resolveUrl(m.filePath!);
    final title = m.fileName ?? '';
    final mime = mediaType(m);
    if (widget.attachments && mime.startsWith('image/')) {
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ImageViewerScreen(
            imageUrl: url,
            heroTag: m.id,
            title: title,
            onDownload: () => widget.onDownload(m.filePath, m.fileName),
          ),
        ),
      );
    } else if (widget.attachments && mime.startsWith('video/')) {
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => VideoViewerScreen(
            videoUrl: url,
            heroTag: m.id,
            title: title,
            onDownload: () => widget.onDownload(m.filePath, m.fileName),
          ),
        ),
      );
    } else if (widget.attachments) {
      widget.onDownload(m.filePath, m.fileName);
    } else {
      Navigator.pop(context, m);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        safetyLabel(context, widget.attachments ? 'attachments' : 'search'),
      ),
    ),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(12),
          child: TextField(
            controller: search,
            maxLength: 100,
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              labelText: safetyLabel(context, 'search'),
              counterText: '',
              suffixIcon: IconButton(
                icon: const Icon(Icons.search),
                onPressed: () {
                  query = search.text.trim();
                  load(reset: true);
                },
              ),
            ),
            onSubmitted: (v) {
              query = v.trim();
              load(reset: true);
            },
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children:
                (widget.attachments
                        ? ['image', 'video', 'audio', 'file']
                        : ['all', 'audio', 'image', 'video', 'file'])
                    .map(
                      (k) => Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: ChoiceChip(
                          label: Text(safetyLabel(context, k)),
                          selected: kind == k,
                          onSelected: (_) {
                            kind = k;
                            load(reset: true);
                          },
                        ),
                      ),
                    )
                    .toList(),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => load(reset: true),
            child: ListView(
              children: [
                ...items.map(
                  (m) => ListTile(
                    leading:
                        mediaType(m).startsWith('image/') && m.filePath != null
                        ? SizedBox(
                            width: 56,
                            height: 56,
                            child: AttachmentAccess(
                              url: AppConfig.resolveUrl(m.filePath!),
                              builder: (headers) => CachedNetworkImage(
                                httpHeaders: headers,
                                imageUrl: AppConfig.resolveUrl(m.filePath!),
                                fit: BoxFit.cover,
                                errorWidget: (_, _, _) =>
                                    const Icon(Icons.broken_image_outlined),
                              ),
                            ),
                          )
                        : mediaType(m).startsWith('video/') &&
                              m.filePath != null
                        ? SizedBox(
                            width: 56,
                            height: 56,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                VideoAttachmentThumbnail(
                                  videoUrl: AppConfig.resolveUrl(m.filePath!),
                                ),
                                const Center(
                                  child: Icon(
                                    Icons.play_circle_outline,
                                    color: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                          )
                        : Icon(
                            mediaType(m).startsWith('video/')
                                ? Icons.play_circle_outline
                                : mediaType(m).startsWith('audio/')
                                ? Icons.mic_none
                                : m.filePath != null
                                ? Icons.insert_drive_file_outlined
                                : Icons.chat_bubble_outline,
                          ),
                    title: Text(
                      translationHits[m.id] ??
                          (m.content.isNotEmpty ? m.content : m.fileName ?? ''),
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '${m.senderName ?? ''} · ${m.timestamp.toLocal().toString().substring(0, 16)}',
                    ),
                    onTap: () => open(m),
                    trailing: widget.attachments
                        ? IconButton(
                            icon: const Icon(Icons.chat_bubble_outline),
                            onPressed: () => Navigator.pop(context, m),
                          )
                        : null,
                  ),
                ),
                if (loading)
                  const Padding(
                    padding: EdgeInsets.all(24),
                    child: Center(child: CircularProgressIndicator()),
                  ),
                if (error)
                  TextButton(
                    onPressed: () => load(),
                    child: Text(safetyLabel(context, 'error')),
                  ),
                if (!more && !loading && !error && items.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(safetyLabel(context, 'empty')),
                  ),
                if (more && !loading && !error)
                  TextButton(
                    onPressed: () => load(),
                    child: Text(safetyLabel(context, 'more')),
                  ),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}
