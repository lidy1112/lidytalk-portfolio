import 'package:flutter/material.dart';
import 'package:lidytalk/theme/app_theme.dart';

/// Geometric LidyTalk speech-bubble mark matching the launcher icon.
class BrandMark extends StatelessWidget {
  final double size;

  const BrandMark({super.key, this.size = 64});

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: size,
      child: ClipRRect(
        borderRadius: BorderRadius.circular((size * 0.16).clamp(6.0, 14.0)),
        child: CustomPaint(painter: _BrandMarkPainter()),
      ),
    );
  }
}

class _BrandMarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final blue = Paint()..color = AppTheme.brandSeed;
    final white = Paint()..color = Colors.white;

    canvas.drawRect(Rect.fromLTWH(0, 0, w, h), blue);

    double s(double px) => px / 1024.0 * w;

    // White speech bubble with subtle rounded corners matching assets/icon/icon.png
    canvas.drawRRect(
      RRect.fromLTRBR(
        s(192),
        s(192),
        s(832),
        s(712),
        Radius.circular(s(64)),
      ),
      white,
    );
    final tail = Path()
      ..moveTo(s(336), s(708))
      ..lineTo(s(336), s(838))
      ..lineTo(s(484), s(708))
      ..close();
    canvas.drawPath(tail, white);

    // Optically centered 'L' cutout
    final sw = s(92);
    final barRadius = Radius.circular(s(16));
    canvas.drawRRect(
      RRect.fromLTRBR(s(366), s(286), s(366) + sw, s(618), barRadius),
      blue,
    );
    canvas.drawRRect(
      RRect.fromLTRBR(s(366), s(618) - sw, s(684), s(618), barRadius),
      blue,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
