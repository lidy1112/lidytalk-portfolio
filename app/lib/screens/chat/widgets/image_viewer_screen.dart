import 'attachment_access.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:photo_view/photo_view.dart';

class ImageViewerScreen extends StatelessWidget {
  const ImageViewerScreen({
    super.key,
    required this.imageUrl,
    required this.heroTag,
    required this.title,
    required this.onDownload,
  });

  final String imageUrl;
  final String heroTag;
  final String title;
  final VoidCallback onDownload;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        actions: [
          IconButton(
            icon: const Icon(Icons.download_outlined),
            tooltip: 'Download image',
            onPressed: onDownload,
          ),
        ],
      ),
      body: AttachmentAccess(
        url: imageUrl,
        builder: (headers) => PhotoView(
          imageProvider: CachedNetworkImageProvider(imageUrl, headers: headers),
          heroAttributes: PhotoViewHeroAttributes(tag: heroTag),
          initialScale: PhotoViewComputedScale.contained,
          minScale: PhotoViewComputedScale.contained,
          maxScale: PhotoViewComputedScale.covered * 3,
          backgroundDecoration: const BoxDecoration(color: Colors.black),
          loadingBuilder: (_, _) =>
              const Center(child: CircularProgressIndicator()),
          errorBuilder: (_, _, _) => const Center(
            child: Icon(
              Icons.broken_image_outlined,
              color: Colors.white70,
              size: 48,
            ),
          ),
        ),
      ),
    );
  }
}
