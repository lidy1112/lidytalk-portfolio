import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/utils/manual_localizations.dart';

import 'video_attachment_thumbnail.dart';

class MediaAttachmentPickerScreen extends StatefulWidget {
  const MediaAttachmentPickerScreen({
    super.key,
    required this.files,
    required this.onSend,
  });

  final List<PlatformFile> files;
  final Future<bool> Function(PlatformFile file) onSend;

  @override
  State<MediaAttachmentPickerScreen> createState() =>
      _MediaAttachmentPickerScreenState();
}

class _MediaAttachmentPickerScreenState
    extends State<MediaAttachmentPickerScreen> {
  late final List<PlatformFile> _files = [...widget.files];
  late final Set<String> _selected = {for (final file in _files) file.path!};
  bool _sending = false;
  String? _currentName;
  String? _errorMessage;
  int _completed = 0;
  int _total = 0;

  bool _isVideo(PlatformFile file) => const {
    'mp4',
    'mov',
    'm4v',
    '3gp',
    'avi',
    'mkv',
    'webm',
    'flv',
    'wmv',
  }.contains(file.extension?.toLowerCase());

  void _toggle(PlatformFile file) {
    if (_sending) return;
    setState(() {
      if (!_selected.remove(file.path)) _selected.add(file.path!);
    });
  }

  Future<void> _addMedia() async {
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.media,
        allowMultiple: true,
      );
      if (!mounted || result == null) return;
      setState(() {
        final paths = _files.map((file) => file.path).toSet();
        for (final file in result.files) {
          if (file.path == null) continue;
          if (paths.add(file.path)) _files.add(file);
          _selected.add(file.path!);
        }
      });
    } catch (error) {
      if (mounted) _showError(error.toString());
    }
  }

  void _showError(String message) {
    setState(() => _errorMessage = message);
  }

  Future<void> _send() async {
    if (_sending || _selected.isEmpty) return;
    final queue = _files
        .where((file) => _selected.contains(file.path))
        .toList();
    setState(() {
      _sending = true;
      _errorMessage = null;
      _completed = 0;
      _total = queue.length;
    });
    final sent = <String>{};
    final failed = <PlatformFile>[];
    for (final file in queue) {
      if (!mounted) return;
      setState(() => _currentName = file.name);
      try {
        if (await widget.onSend(file)) {
          sent.add(file.path!);
        } else {
          failed.add(file);
        }
      } catch (error) {
        debugPrint('Could not send media attachment: $error');
        failed.add(file);
      }
      if (!mounted) return;
      setState(() => _completed++);
    }
    if (!mounted) return;
    setState(() {
      _sending = false;
      _currentName = null;
      _files.removeWhere((file) => sent.contains(file.path));
      _selected
        ..clear()
        ..addAll(failed.map((file) => file.path!));
    });
    if (failed.isEmpty) {
      Navigator.of(context).pop();
    } else {
      _showError(
        ManualLocalizations.getTranslation(
          context,
          'failedToUploadFile',
          args: {'fileName': failed.map((file) => file.name).join(', ')},
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final labels = AppLocalizations.of(context)!;
    final colors = Theme.of(context).colorScheme;
    return PopScope(
      canPop: !_sending,
      child: Scaffold(
        appBar: AppBar(
          title: Text(
            ManualLocalizations.getTranslation(context, 'pickPhotoOrVideo'),
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.add_photo_alternate_outlined),
              tooltip: ChatLabels.attach(context),
              onPressed: _sending ? null : _addMedia,
            ),
          ],
        ),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                children: [
                  Checkbox(
                    tristate: true,
                    value: _selected.isEmpty
                        ? false
                        : _selected.length == _files.length
                        ? true
                        : null,
                    onChanged: _sending
                        ? null
                        : (_) {
                            setState(() {
                              if (_selected.length == _files.length) {
                                _selected.clear();
                              } else {
                                _selected.addAll(
                                  _files.map((file) => file.path!),
                                );
                              }
                            });
                          },
                  ),
                  Text(labels.selectAll),
                  const Spacer(),
                  Text('${_selected.length} / ${_files.length}'),
                ],
              ),
            ),
            Expanded(
              child: GridView.builder(
                padding: const EdgeInsets.all(12),
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 180,
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 8,
                ),
                itemCount: _files.length,
                itemBuilder: (context, index) {
                  final file = _files[index];
                  final selected = _selected.contains(file.path);
                  final video = _isVideo(file);
                  return Tooltip(
                    message: file.name,
                    child: Semantics(
                      label: file.name,
                      selected: selected,
                      child: InkWell(
                        onTap: _sending ? null : () => _toggle(file),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              if (video)
                                VideoAttachmentThumbnail(videoUrl: file.path!)
                              else
                                Image.file(
                                  File(file.path!),
                                  fit: BoxFit.cover,
                                  cacheWidth: 480,
                                  errorBuilder: (_, _, _) => ColoredBox(
                                    color: colors.surfaceContainerHighest,
                                    child: const Icon(
                                      Icons.broken_image_outlined,
                                    ),
                                  ),
                                ),
                              if (video)
                                const Center(
                                  child: FlatAvatar(
                                    backgroundColor: Colors.black54,
                                    child: Icon(
                                      Icons.play_arrow,
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                              if (!selected)
                                const ColoredBox(color: Colors.black38),
                              Positioned(
                                top: 4,
                                right: 4,
                                child: Material(
                                  color: colors.surface,
                                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                  child: Checkbox(
                                    value: selected,
                                    onChanged: _sending
                                        ? null
                                        : (_) => _toggle(file),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
            SafeArea(
              top: false,
              minimum: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_errorMessage != null) ...[
                    Text(
                      _errorMessage!,
                      style: TextStyle(color: colors.error),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 8),
                  ],
                  if (_sending) ...[
                    LinearProgressIndicator(value: _completed / _total),
                    const SizedBox(height: 8),
                    Text(
                      ManualLocalizations.getTranslation(
                        context,
                        'uploadingFile',
                        args: {'fileName': _currentName ?? ''},
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 8),
                  ],
                  FilledButton.icon(
                    onPressed: _sending || _selected.isEmpty ? null : _send,
                    icon: const Icon(Icons.send),
                    label: Text(
                      _sending
                          ? '$_completed / $_total'
                          : '${labels.send} (${_selected.length})',
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
