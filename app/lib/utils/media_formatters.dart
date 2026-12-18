/// Formats a non-negative duration as `mm:ss`.
String formatMediaDuration(Duration duration) {
  final totalSeconds = duration.inSeconds < 0 ? 0 : duration.inSeconds;
  final minutes = (totalSeconds ~/ 60).toString().padLeft(2, '0');
  final seconds = (totalSeconds % 60).toString().padLeft(2, '0');
  return '$minutes:$seconds';
}

/// Formats a playback multiplier such as `1.0x`, `1.25x`, or `1.5x`.
String formatPlaybackSpeed(double speed) {
  if (speed == speed.roundToDouble()) return '${speed.toStringAsFixed(1)}x';
  final trimmed = speed.toStringAsFixed(2).replaceFirst(RegExp(r'0+$'), '');
  return '${trimmed}x';
}
