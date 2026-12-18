import 'package:flutter/material.dart';

/// Softly rounded square avatar and control tile using existing dimensions.
class FlatAvatar extends StatelessWidget {
  final double radius;
  final Color? backgroundColor;
  final Color? foregroundColor;
  final ImageProvider? backgroundImage;
  final Widget? child;

  const FlatAvatar({
    super.key,
    this.radius = 20,
    this.backgroundColor,
    this.foregroundColor,
    this.backgroundImage,
    this.child,
  });

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final foreground = foregroundColor ?? colors.onPrimaryContainer;
    final cornerRadius = (radius * 0.4).clamp(6.0, 16.0);
    return Container(
      width: radius * 2,
      height: radius * 2,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(cornerRadius),
        color: backgroundColor ?? colors.primaryContainer,
        image: backgroundImage == null
            ? null
            : DecorationImage(image: backgroundImage!, fit: BoxFit.cover),
      ),
      child: IconTheme.merge(
        data: IconThemeData(color: foreground),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: foreground),
          child: Center(child: child),
        ),
      ),
    );
  }
}
