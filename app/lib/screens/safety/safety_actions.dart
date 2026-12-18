import 'dart:async';
import 'package:flutter/material.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/utils/safety_labels.dart';

Future<void> reportUser(
  BuildContext context,
  String target, {
  String? roomId,
  String? messageId,
}) async {
  String reason = 'spam', details = '';
  String? errorText;
  bool sending = false;
  final messenger = ScaffoldMessenger.maybeOf(context);
  await showDialog<void>(
    context: context,
    builder: (dialog) => StatefulBuilder(
      builder: (dialog, setState) => AlertDialog(
        title: Text(safetyLabel(context, 'report')),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: reason,
                decoration: InputDecoration(
                  labelText: safetyLabel(context, 'reason'),
                ),
                items:
                    [
                          'spam',
                          'harassment',
                          'sexual',
                          'fraud',
                          'violence',
                          'other',
                        ]
                        .map(
                          (r) => DropdownMenuItem(
                            value: r,
                            child: Text(safetyLabel(context, r)),
                          ),
                        )
                        .toList(),
                onChanged: sending ? null : (r) => reason = r!,
              ),
              TextField(
                maxLength: 1000,
                maxLines: 3,
                enabled: !sending,
                decoration: InputDecoration(
                  labelText: safetyLabel(context, 'details'),
                ),
                onChanged: (v) => details = v,
              ),
              if (errorText != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    errorText!,
                    style: TextStyle(
                      color: Theme.of(dialog).colorScheme.error,
                      fontSize: 12,
                    ),
                  ),
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: sending ? null : () => Navigator.pop(dialog),
            child: Text(safetyLabel(context, 'cancel')),
          ),
          FilledButton(
            onPressed: sending
                ? null
                : () async {
                    setState(() {
                      sending = true;
                      errorText = null;
                    });
                    try {
                      await AuthService().dio.post(
                        '/safety/reports',
                        data: {
                          'targetUserId': target,
                          'reason': reason,
                          'details': details,
                          if (roomId != null) 'roomId': roomId,
                          if (messageId != null) 'messageId': messageId,
                        },
                      );
                      if (dialog.mounted) Navigator.pop(dialog);
                      if (context.mounted) {
                        messenger?.showSnackBar(
                          SnackBar(content: Text(safetyLabel(context, 'sent'))),
                        );
                      }
                    } catch (_) {
                      if (dialog.mounted) {
                        setState(() {
                          sending = false;
                          errorText = safetyLabel(dialog, 'error');
                        });
                      }
                    }
                  },
            child: sending
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(safetyLabel(context, 'send')),
          ),
        ],
      ),
    ),
  );
}

Future<void> blockUser(BuildContext context, String target) async {
  final yes = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(safetyLabel(c, 'confirmBlock')),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(c, false),
          child: Text(safetyLabel(c, 'cancel')),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(c, true),
          child: Text(safetyLabel(c, 'block')),
        ),
      ],
    ),
  );
  if (yes != true) return;
  try {
    await AuthService().dio.post(
      '/safety/blocks/$target',
      data: {'blocked': true},
    );
    unawaited(AuthService().getFriends().then((_) {}, onError: (_) {}));
    if (context.mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(safetyLabel(context, 'blocked'))));
    }
  } catch (_) {
    if (context.mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(safetyLabel(context, 'error'))));
    }
  }
}

class BlockedUsersScreen extends StatefulWidget {
  const BlockedUsersScreen({super.key});
  @override
  State<BlockedUsersScreen> createState() => _BlockedUsersState();
}

class _BlockedUsersState extends State<BlockedUsersScreen> {
  late Future<List<dynamic>> items;
  String? pending;
  Future<List<dynamic>> load() async =>
      (await AuthService().dio.get('/safety/blocks')).data as List;
  @override
  void initState() {
    super.initState();
    items = load();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(safetyLabel(context, 'blocks'))),
    body: FutureBuilder<List<dynamic>>(
      future: items,
      builder: (c, s) {
        if (s.hasError) {
          return Center(
            child: TextButton(
              onPressed: () => setState(() => items = load()),
              child: Text(safetyLabel(c, 'error')),
            ),
          );
        }
        if (!s.hasData) return const Center(child: CircularProgressIndicator());
        if (s.data!.isEmpty) {
          return Center(child: Text(safetyLabel(c, 'empty')));
        }
        return ListView(
          children: s.data!
              .map(
                (u) => ListTile(
                  title: Text(u['nickname'] ?? ''),
                  trailing: TextButton(
                    onPressed: pending != null
                        ? null
                        : () async {
                            setState(() => pending = u['id']);
                            try {
                              await AuthService().dio.post(
                                '/safety/blocks/${u['id']}',
                                data: {'blocked': false},
                              );
                              unawaited(
                                AuthService().getFriends().then(
                                  (_) {},
                                  onError: (_) {},
                                ),
                              );
                              if (mounted) setState(() => items = load());
                            } catch (_) {
                              if (c.mounted) {
                                ScaffoldMessenger.of(c).showSnackBar(
                                  SnackBar(
                                    content: Text(safetyLabel(c, 'error')),
                                  ),
                                );
                              }
                            } finally {
                              if (mounted) setState(() => pending = null);
                            }
                          },
                    child: Text(safetyLabel(c, 'unblock')),
                  ),
                ),
              )
              .toList(),
        );
      },
    ),
  );
}
