import 'package:flutter/material.dart';

/// A rolling history of measured microphone levels; silence stays flat.
class RecordingWaveform extends StatelessWidget {
  final List<double> levels;
  const RecordingWaveform({super.key, required this.levels});

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 40,
    width: double.infinity,
    child: CustomPaint(
      painter: RecordingWaveformPainter(
        levels,
        Theme.of(context).colorScheme.primary,
      ),
    ),
  );
}

class RecordingWaveformPainter extends CustomPainter {
  final List<double> levels;
  final Color color;
  RecordingWaveformPainter(this.levels, this.color);

  @override
  void paint(Canvas canvas, Size size) {
    const count = 40;
    final paint = Paint()
      ..color = color
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 3;
    final visible = levels.length > count
        ? levels.sublist(levels.length - count)
        : levels;
    for (var i = 0; i < count; i++) {
      final index = i - (count - visible.length);
      final value = index < 0 ? 0.0 : visible[index];
      final level = value.isFinite ? value.clamp(0.0, 1.0) : 0.0;
      final height = 2 + level * (size.height - 2);
      final x = (i + 0.5) * size.width / count;
      canvas.drawLine(
        Offset(x, (size.height - height) / 2),
        Offset(x, (size.height + height) / 2),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant RecordingWaveformPainter oldDelegate) =>
      oldDelegate.levels != levels || oldDelegate.color != color;
}
