import 'package:flutter/material.dart';
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';

class AppLockGate extends StatefulWidget {
  static bool suppressNextResumeLock = false;
  @visibleForTesting
  static DateTime Function() nowProvider = DateTime.now;

  final Widget child;
  final SettingsService? settingsService;

  const AppLockGate({
    super.key,
    required this.child,
    this.settingsService,
  });

  @override
  State<AppLockGate> createState() => _AppLockGateState();
}

class _AppLockGateState extends State<AppLockGate> with WidgetsBindingObserver {
  late final SettingsService _settings = widget.settingsService ?? SettingsService();
  bool _locked = false;
  bool _checkedInitial = false;
  DateTime? _pausedAt;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkInitialLock();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _checkInitialLock() async {
    final enabled = await _settings.hasAppLock();
    if (!mounted) return;
    setState(() {
      _locked = enabled;
      _checkedInitial = true;
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      _pausedAt = AppLockGate.nowProvider();
    } else if (state == AppLifecycleState.resumed) {
      final pausedAt = _pausedAt;
      _pausedAt = null;
      final suppress = AppLockGate.suppressNextResumeLock;
      AppLockGate.suppressNextResumeLock = false;
      if (suppress || VideoCallService().isInCall) {
        return;
      }
      if (pausedAt != null &&
          AppLockGate.nowProvider().difference(pausedAt) >
              const Duration(seconds: 3)) {
        _checkAndLock();
      }
    }
  }

  Future<void> _checkAndLock() async {
    if (VideoCallService().isInCall) return;
    if (await _settings.hasAppLock() && mounted) {
      setState(() => _locked = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_checkedInitial) {
      return Stack(
        children: [
          ExcludeSemantics(
            excluding: true,
            child: IgnorePointer(ignoring: true, child: widget.child),
          ),
          Positioned.fill(
            child: ColoredBox(color: Theme.of(context).scaffoldBackgroundColor),
          ),
        ],
      );
    }
    return Stack(
      children: [
        ExcludeSemantics(
          excluding: _locked,
          child: IgnorePointer(ignoring: _locked, child: widget.child),
        ),
        if (_locked)
          Positioned.fill(
            child: PopScope(
              canPop: false,
              child: FocusScope(
                autofocus: true,
                child: _PinLockOverlay(
                  settings: _settings,
                  onUnlocked: () => setState(() => _locked = false),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _PinLockOverlay extends StatefulWidget {
  final SettingsService settings;
  final VoidCallback onUnlocked;

  const _PinLockOverlay({
    required this.settings,
    required this.onUnlocked,
  });

  @override
  State<_PinLockOverlay> createState() => _PinLockOverlayState();
}

class _PinLockOverlayState extends State<_PinLockOverlay> {
  String _pin = '';
  bool _error = false;

  Future<void> _tapDigit(String digit) async {
    if (_pin.length >= 4) return;
    setState(() {
      _pin += digit;
      _error = false;
    });
    if (_pin.length == 4) {
      final ok = await widget.settings.verifyAppLockPin(_pin);
      if (!mounted) return;
      if (ok) {
        widget.onUnlocked();
      } else {
        setState(() {
          _pin = '';
          _error = true;
        });
      }
    }
  }

  void _backspace() {
    if (_pin.isEmpty) return;
    setState(() {
      _pin = _pin.substring(0, _pin.length - 1);
      _error = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: colors.surface,
      child: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.lock_outline, size: 48, color: colors.primary),
            const SizedBox(height: 16),
            Text(
              FeatureLabels.text(context, 'enterPinTitle'),
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(4, (i) {
                final filled = i < _pin.length;
                return Container(
                  margin: const EdgeInsets.symmetric(horizontal: 10),
                  width: 16,
                  height: 16,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: filled ? colors.primary : Colors.transparent,
                    border: Border.all(
                      color: _error ? colors.error : colors.primary,
                      width: 2,
                    ),
                  ),
                );
              }),
            ),
            if (_error) ...[
              const SizedBox(height: 12),
              Text(
                FeatureLabels.text(context, 'pinMismatch'),
                style: TextStyle(color: colors.error),
              ),
            ],
            const SizedBox(height: 32),
            for (final row in const [
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['', '0', '<'],
            ])
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (final key in row)
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        child: key.isEmpty
                            ? const SizedBox(width: 64, height: 64)
                            : SizedBox(
                                width: 64,
                                height: 64,
                                child: OutlinedButton(
                                  onPressed: key == '<'
                                      ? _backspace
                                      : () => _tapDigit(key),
                                  child: key == '<'
                                      ? const Icon(Icons.backspace_outlined)
                                      : Text(
                                          key,
                                          style: const TextStyle(fontSize: 22),
                                        ),
                                ),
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

Future<String?> showPinPromptDialog(
  BuildContext context, {
  required String title,
}) async {
  final controller = TextEditingController();
  String? error;
  try {
    return await showDialog<String>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(title),
          content: TextField(
            controller: controller,
            keyboardType: TextInputType.number,
            obscureText: true,
            maxLength: 4,
            autofocus: true,
            decoration: InputDecoration(
              hintText: '0000',
              errorText: error,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
            ),
            FilledButton(
              onPressed: () {
                final value = controller.text.trim();
                if (!RegExp(r'^\d{4}$').hasMatch(value)) {
                  setDialogState(() {
                    error = FeatureLabels.text(
                      context,
                      'pinFourDigitsRequired',
                    );
                  });
                  return;
                }
                Navigator.pop(dialogContext, value);
              },
              child: Text(MaterialLocalizations.of(context).okButtonLabel),
            ),
          ],
        ),
      ),
    );
  } finally {
    WidgetsBinding.instance.addPostFrameCallback((_) => controller.dispose());
  }
}
