import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

class ChatSwipeAction {
  const ChatSwipeAction({
    required this.label,
    required this.icon,
    required this.onPressed,
    this.destructive = false,
  });
  final String label;
  final IconData icon;
  final VoidCallback onPressed;
  final bool destructive;
}

/// Reveals an explicit action; swiping alone never leaves the conversation.
class SwipeToLeaveChat extends StatefulWidget {
  const SwipeToLeaveChat({
    super.key,
    required this.child,
    required this.label,
    required this.onLeave,
    this.busy = false,
    this.actions,
  });
  final List<ChatSwipeAction>? actions;
  final Widget child;
  final String label;
  final VoidCallback onLeave;
  final bool busy;

  @override
  State<SwipeToLeaveChat> createState() => _SwipeToLeaveChatState();
}

class _SwipeToLeaveChatState extends State<SwipeToLeaveChat>
    with SingleTickerProviderStateMixin {
  static const actionWidth = 92.0;
  late final AnimationController _slide = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 180),
  );

  void _close() => _slide.reverse();

  @override
  void didUpdateWidget(SwipeToLeaveChat oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.busy) _close();
  }

  @override
  void dispose() {
    _slide.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final openingSign = Directionality.of(context) == TextDirection.rtl
        ? 1.0
        : -1.0;
    final actions =
        widget.actions ??
        [
          ChatSwipeAction(
            label: widget.label,
            icon: Icons.logout,
            onPressed: widget.onLeave,
            destructive: true,
          ),
        ];
    final extent = actionWidth * actions.length;
    return TapRegion(
      onTapOutside: (_) => _close(),
      child: Semantics(
        customSemanticsActions: widget.busy
            ? null
            : {
                for (final action in actions)
                  CustomSemanticsAction(label: action.label): action.onPressed,
              },
        child: GestureDetector(
          onHorizontalDragStart: widget.busy ? null : (_) => _slide.stop(),
          onHorizontalDragUpdate: widget.busy
              ? null
              : (details) {
                  _slide.value =
                      (_slide.value +
                              details.delta.dx *
                                  openingSign /
                                  (actionWidth * (widget.actions?.length ?? 1)))
                          .clamp(0.0, 1.0);
                },
          onHorizontalDragEnd: widget.busy
              ? null
              : (details) {
                  final velocity = (details.primaryVelocity ?? 0) * openingSign;
                  if (velocity > 300 ||
                      (velocity >= -300 && _slide.value >= 0.4)) {
                    _slide.forward();
                  } else {
                    _close();
                  }
                },
          onHorizontalDragCancel: _close,
          onLongPress: widget.busy
              ? null
              : () => _slide.value == 0 ? _slide.forward() : _close(),
          child: ClipRect(
            child: AnimatedBuilder(
              animation: _slide,
              builder: (context, _) => Stack(
                children: [
                  if (_slide.value > 0)
                    Positioned.fill(
                      child: Align(
                        alignment: AlignmentDirectional.centerEnd,
                        child: SizedBox(
                          width: extent,
                          height: double.infinity,
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              for (final action in actions)
                                Expanded(
                                  child: FilledButton(
                                    style: FilledButton.styleFrom(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 4,
                                      ),
                                      backgroundColor: action.destructive
                                          ? colors.error
                                          : colors.secondaryContainer,
                                      foregroundColor: action.destructive
                                          ? colors.onError
                                          : colors.onSecondaryContainer,
                                      shape: const RoundedRectangleBorder(),
                                    ),
                                    onPressed: widget.busy
                                        ? null
                                        : action.onPressed,
                                    child: Column(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        Icon(action.icon, size: 22),
                                        Flexible(
                                          child: Text(
                                            action.label,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            textAlign: TextAlign.center,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  Transform.translate(
                    offset: Offset(openingSign * extent * _slide.value, 0),
                    child: GestureDetector(
                      onTap: _slide.value > 0 ? _close : null,
                      child: AbsorbPointer(
                        absorbing: widget.busy || _slide.value > 0,
                        child: ColoredBox(
                          color: colors.surface,
                          child: widget.child,
                        ),
                      ),
                    ),
                  ),
                  if (widget.busy)
                    const Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      child: LinearProgressIndicator(minHeight: 2),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
