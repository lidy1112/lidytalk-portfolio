import 'package:flutter/material.dart';
import 'package:lidytalk/theme/app_theme.dart';

/// Shared flat search field used across main list tabs.
class FlatSearchBar extends StatelessWidget {
  final TextEditingController controller;
  final String hintText;
  final ValueChanged<String>? onChanged;
  final VoidCallback? onCleared;
  final Widget? footer;

  const FlatSearchBar({
    super.key,
    required this.controller,
    required this.hintText,
    this.onChanged,
    this.onCleared,
    this.footer,
  });

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: Theme.of(context).scaffoldBackgroundColor,
        border: Border(bottom: BorderSide(color: colors.outlineVariant)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: controller,
            builder: (context, value, _) {
              return TextField(
                controller: controller,
                onChanged: onChanged,
                style: TextStyle(color: colors.onSurface),
                cursorColor: colors.primary,
                onTapOutside: (_) => FocusManager.instance.primaryFocus?.unfocus(),
                decoration: InputDecoration(
                  isDense: true,
                  hintText: hintText,
                  hintStyle: TextStyle(color: colors.onSurfaceVariant),
                  prefixIcon: Icon(Icons.search, size: 20, color: colors.onSurfaceVariant),
                  suffixIcon: value.text.isEmpty
                      ? null
                      : IconButton(
                          icon: Icon(Icons.close, size: 18, color: colors.onSurfaceVariant),
                          onPressed: () {
                            controller.clear();
                            onCleared?.call();
                            onChanged?.call('');
                          },
                        ),
                  filled: true,
                  fillColor: colors.surfaceContainerHighest,
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.all(
                      Radius.circular(AppTheme.radiusMd),
                    ),
                    borderSide: BorderSide.none,
                  ),
                  contentPadding: const EdgeInsets.symmetric(vertical: 10),
                ),
              );
            },
          ),
          if (footer != null) ...[
            const SizedBox(height: 8),
            footer!,
          ],
        ],
      ),
    );
  }
}
