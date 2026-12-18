import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/media_formatters.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

class VideoViewerScreen extends StatefulWidget {
  const VideoViewerScreen({
    super.key,
    required this.videoUrl,
    required this.heroTag,
    required this.title,
    required this.onDownload,
  });

  final String videoUrl;
  final String heroTag;
  final String title;
  final VoidCallback onDownload;

  @override
  State<VideoViewerScreen> createState() => _VideoViewerScreenState();
}

class _VideoViewerScreenState extends State<VideoViewerScreen> {
  static const List<double> _speedSteps = [1.0, 1.25, 1.5, 2.0, 0.5];

  VideoPlayerController? _player;
  VideoPlayerController get _controller => _player!;
  late final Future<void> _initialization;
  bool _showControls = true;
  bool _isMuted = false;
  double _playbackSpeed = 1.0;
  double? _dragPositionMs;

  @override
  void initState() {
    super.initState();
    _initialization = _initialize();
  }

  Future<void> _initialize() async {
    if (DevicePlatform.isWindows) return;
    final headers = await ChatService().attachmentHeaders(widget.videoUrl);
    if (!mounted) return;
    _player = VideoPlayerController.networkUrl(
      Uri.parse(widget.videoUrl),
      httpHeaders: headers,
    );
    await _controller.initialize();
    if (mounted) await _controller.play();
  }

  @override
  void dispose() {
    _player?.dispose();
    super.dispose();
  }

  Future<void> _togglePlayPause(VideoPlayerValue value) async {
    if (value.isPlaying) {
      await _controller.pause();
      return;
    }
    if (value.isCompleted) {
      await _controller.seekTo(Duration.zero);
    }
    if (mounted) await _controller.play();
  }

  Future<void> _skipBy(VideoPlayerValue value, Duration delta) async {
    final target = value.position + delta;
    final clamped = target < Duration.zero
        ? Duration.zero
        : (value.duration > Duration.zero && target > value.duration
              ? value.duration
              : target);
    await _controller.seekTo(clamped);
  }

  Future<void> _toggleMute() async {
    final nextMuted = !_isMuted;
    await _controller.setVolume(nextMuted ? 0.0 : 1.0);
    if (mounted) setState(() => _isMuted = nextMuted);
  }

  Future<void> _cycleSpeed() async {
    final idx = _speedSteps.indexOf(_playbackSpeed);
    final next = _speedSteps[(idx + 1) % _speedSteps.length];
    await _controller.setPlaybackSpeed(next);
    if (mounted) setState(() => _playbackSpeed = next);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        title: Text(widget.title, maxLines: 1, overflow: TextOverflow.ellipsis),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.download_outlined),
            tooltip: 'Download video',
            onPressed: widget.onDownload,
          ),
        ],
      ),
      body: Hero(
        tag: widget.heroTag,
        child: Material(
          color: Colors.black,
          child: DevicePlatform.isWindows
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.movie_outlined, size: 64, color: Colors.white70),
                      const SizedBox(height: 16),
                      Text(
                        widget.title,
                        style: const TextStyle(color: Colors.white, fontSize: 16),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 20),
                      FilledButton.icon(
                        icon: const Icon(Icons.download_outlined),
                        label: const Text('Open / Download Video'),
                        onPressed: widget.onDownload,
                      ),
                    ],
                  ),
                )
              : FutureBuilder<void>(
            future: _initialization,
            builder: (context, snapshot) {
              if (snapshot.hasError) return _buildError();
              if (snapshot.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              return ValueListenableBuilder<VideoPlayerValue>(
                valueListenable: _controller,
                builder: (context, value, _) {
                  if (value.hasError) return _buildError();
                  final totalMs = value.duration.inMilliseconds.toDouble();
                  final currentMs = (_dragPositionMs ??
                          value.position.inMilliseconds.toDouble())
                      .clamp(0.0, totalMs > 0 ? totalMs : 1.0);
                  final displayPos = Duration(milliseconds: currentMs.round());

                  return GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => setState(() => _showControls = !_showControls),
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        Center(
                          child: AspectRatio(
                            aspectRatio: value.aspectRatio > 0
                                ? value.aspectRatio
                                : 16 / 9,
                            child: VideoPlayer(_controller),
                          ),
                        ),
                        if (_showControls || !value.isPlaying || value.isCompleted)
                          Material(
                            color: Colors.black45,
                            shape: const CircleBorder(),
                            child: IconButton(
                              iconSize: 48,
                              color: Colors.white,
                              tooltip: value.isPlaying
                                  ? 'Pause'
                                  : (value.isCompleted ? 'Replay' : 'Play'),
                              icon: Icon(
                                value.isPlaying
                                    ? Icons.pause
                                    : (value.isCompleted
                                          ? Icons.replay
                                          : Icons.play_arrow),
                              ),
                              onPressed: () => _togglePlayPause(value),
                            ),
                          ),
                        if (_showControls)
                          Positioned(
                            left: 0,
                            right: 0,
                            bottom: 0,
                            child: Container(
                              color: Colors.black.withAlpha(185),
                              child: SafeArea(
                                top: false,
                                minimum: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 8,
                                ),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Row(
                                      children: [
                                        Text(
                                          formatMediaDuration(displayPos),
                                          style: const TextStyle(
                                            color: Colors.white70,
                                            fontSize: 12,
                                          ),
                                        ),
                                        Expanded(
                                          child: SliderTheme(
                                            data: SliderTheme.of(context).copyWith(
                                              trackHeight: 3,
                                              thumbShape:
                                                  const RoundSliderThumbShape(
                                                enabledThumbRadius: 7,
                                              ),
                                              activeTrackColor: Colors.white,
                                              inactiveTrackColor: Colors.white24,
                                              thumbColor: Colors.white,
                                            ),
                                            child: Slider(
                                              min: 0,
                                              max: totalMs > 0 ? totalMs : 1.0,
                                              value: currentMs,
                                              onChanged: totalMs > 0
                                                  ? (v) => setState(
                                                      () => _dragPositionMs = v,
                                                    )
                                                  : null,
                                              onChangeEnd: totalMs > 0
                                                  ? (v) async {
                                                      setState(
                                                        () => _dragPositionMs = null,
                                                      );
                                                      await _controller.seekTo(
                                                        Duration(
                                                          milliseconds: v.round(),
                                                        ),
                                                      );
                                                    }
                                                  : null,
                                            ),
                                          ),
                                        ),
                                        Text(
                                          formatMediaDuration(value.duration),
                                          style: const TextStyle(
                                            color: Colors.white70,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ],
                                    ),
                                    Row(
                                      children: [
                                        IconButton(
                                          color: Colors.white,
                                          tooltip: '-10s',
                                          icon: const Icon(Icons.replay_10),
                                          onPressed: () => _skipBy(
                                            value,
                                            const Duration(seconds: -10),
                                          ),
                                        ),
                                        IconButton(
                                          color: Colors.white,
                                          tooltip: value.isPlaying
                                              ? 'Pause'
                                              : 'Play',
                                          icon: Icon(
                                            value.isPlaying
                                                ? Icons.pause
                                                : (value.isCompleted
                                                      ? Icons.replay
                                                      : Icons.play_arrow),
                                          ),
                                          onPressed: () =>
                                              _togglePlayPause(value),
                                        ),
                                        IconButton(
                                          color: Colors.white,
                                          tooltip: '+10s',
                                          icon: const Icon(Icons.forward_10),
                                          onPressed: () => _skipBy(
                                            value,
                                            const Duration(seconds: 10),
                                          ),
                                        ),
                                        const Spacer(),
                                        IconButton(
                                          color: Colors.white,
                                          tooltip: _isMuted ? 'Unmute' : 'Mute',
                                          icon: Icon(
                                            _isMuted
                                                ? Icons.volume_off
                                                : Icons.volume_up,
                                          ),
                                          onPressed: _toggleMute,
                                        ),
                                        TextButton(
                                          style: TextButton.styleFrom(
                                            foregroundColor: Colors.white,
                                          ),
                                          onPressed: _cycleSpeed,
                                          child: Text(
                                            formatPlaybackSpeed(_playbackSpeed),
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _buildError() => const Center(
    child: Icon(Icons.videocam_off_outlined, size: 48, color: Colors.white70),
  );
}
