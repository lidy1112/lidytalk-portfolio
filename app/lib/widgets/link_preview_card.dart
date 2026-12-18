import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/theme/app_theme.dart';
import 'package:url_launcher/url_launcher.dart';

final RegExp _urlRegex = RegExp(
  r'https?://[^\s<>()]+',
  caseSensitive: false,
);

String? extractFirstUrl(String text) {
  final match = _urlRegex.firstMatch(text);
  if (match == null) return null;
  var url = match.group(0)!;
  while (url.endsWith('.') || url.endsWith(',') || url.endsWith(')') || url.endsWith('!')) {
    url = url.substring(0, url.length - 1);
  }
  return Uri.tryParse(url)?.hasAuthority == true ? url : null;
}

class LinkPreviewCard extends StatefulWidget {
  final String url;
  final bool isMe;

  const LinkPreviewCard({
    super.key,
    required this.url,
    required this.isMe,
  });

  @override
  State<LinkPreviewCard> createState() => _LinkPreviewCardState();
}

class _LinkPreviewCardState extends State<LinkPreviewCard> {
  late Future<LinkPreviewData?> _future;

  @override
  void initState() {
    super.initState();
    _future = ChatService().fetchLinkPreview(widget.url);
  }

  @override
  void didUpdateWidget(covariant LinkPreviewCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.url != widget.url) {
      _future = ChatService().fetchLinkPreview(widget.url);
    }
  }

  Future<void> _open() async {
    final uri = Uri.tryParse(widget.url);
    if (uri != null) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return FutureBuilder<LinkPreviewData?>(
      future: _future,
      builder: (context, snapshot) {
        final data = snapshot.data;
        if (data == null) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.only(top: 6),
          child: InkWell(
            borderRadius: BorderRadius.circular(AppTheme.radiusSm),
            onTap: _open,
            child: Container(
              constraints: const BoxConstraints(maxWidth: 260),
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                color: colors.surface.withAlpha(220),
                border: Border.all(color: colors.outlineVariant),
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (data.image != null && data.image!.isNotEmpty)
                    CachedNetworkImage(
                      imageUrl: data.image!,
                      height: 110,
                      width: double.infinity,
                      fit: BoxFit.cover,
                      errorWidget: (_, _, _) => const SizedBox.shrink(),
                    ),
                  Padding(
                    padding: const EdgeInsets.all(8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (data.siteName != null && data.siteName!.isNotEmpty)
                          Text(
                            data.siteName!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 10,
                              color: colors.primary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        if (data.title != null && data.title!.isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(
                            data.title!,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: colors.onSurface,
                            ),
                          ),
                        ],
                        if (data.description != null && data.description!.isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(
                            data.description!,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11,
                              color: colors.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
