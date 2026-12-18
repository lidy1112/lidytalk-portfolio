// lib/screens/notification/notification_screen.dart
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/providers/auth_provider.dart'; // AuthProvider 추가
import 'package:intl/intl.dart';
import 'package:lidytalk/screens/chat/chat_screen.dart'; // Import ChatScreen
import 'package:lidytalk/l10n/app_localizations.dart'; // Import for localization
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/system_message_labels.dart';

// Convert to StatefulWidget to fetch data in initState
class NotificationScreen extends StatefulWidget {
  const NotificationScreen({super.key});

  @override
  State<NotificationScreen> createState() => _NotificationScreenState();
}

class _NotificationScreenState extends State<NotificationScreen> {
  bool _hideNotificationPreview = false;

  @override
  void initState() {
    super.initState();
    // Fetch notifications when the screen initializes
    // Use addPostFrameCallback to ensure Provider is available
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      // Check if mounted before accessing provider
      if (mounted) {
        unawaited(
          SettingsService()
              .getHideNotificationPreview()
              .then((hidePreview) {
                if (mounted && hidePreview != _hideNotificationPreview) {
                  setState(() => _hideNotificationPreview = hidePreview);
                }
              })
              .catchError((_) {}),
        );
        // 사용자 정보 확인하고 필요하면 새로고침
        final authProvider = Provider.of<AuthProvider>(context, listen: false);
        if (authProvider.status == AuthStatus.authenticated) {
          debugPrint("알림 화면: 사용자 정보 새로고침 요청");
          authProvider.refreshUserProfile();
        }

        await _loadNotifications();
      }
    });
  }

  Future<void> _loadNotifications() async {
    final provider = Provider.of<NotificationProvider>(context, listen: false);
    await provider.fetchNotifications();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          AppLocalizations.of(context)?.notificationsTitle ?? 'Notifications',
        ),
        actions: [
          // Use Consumer to access provider state for enabling/disabling button
          Consumer<NotificationProvider>(
            builder: (context, provider, child) {
              final hasUnread = provider.notifications.any((n) => !n.isRead);
              return Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: const Icon(Icons.done_all),
                    tooltip: SystemMessageLabels.markAllReadLabel(context),
                    onPressed: !hasUnread || provider.isLoading
                        ? null
                        : () => provider.markAllAsRead(),
                  ),
                  IconButton(
                    icon: const Icon(Icons.delete_sweep),
                    tooltip:
                        AppLocalizations.of(context)?.clearAllNotifications ??
                        'Clear All Notifications',
                    onPressed:
                        provider.notifications.isEmpty || provider.isLoading
                        ? null
                        : () =>
                              _confirmClearAllNotifications(context, provider),
                  ),
                ],
              );
            },
          ),
        ],
      ),
      body: Consumer<NotificationProvider>(
        builder: (context, provider, child) {
          // Handle loading state (show overlay if needed, or just disable actions)
          if (provider.isLoading && provider.notifications.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }

          // Handle error state
          if (provider.errorMessage != null) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      '${AppLocalizations.of(context)?.error ?? 'Error'}: ${provider.errorMessage}',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: _loadNotifications,
                      child: Text(
                        AppLocalizations.of(context)?.retry ?? 'Retry',
                      ),
                    ),
                  ],
                ),
              ),
            );
          }

          // Handle empty state after loading/error checks
          final notifications = provider.notifications;
          if (notifications.isEmpty) {
            return Center(
              child: Text(
                AppLocalizations.of(context)?.noNotifications ??
                    'No notifications.',
              ),
            );
          }

          final seenMessages = <String>{};
          final uniqueNotifications = notifications.where((notification) {
            final messageId = notification.data?['messageId'];
            return messageId is! String ||
                messageId.isEmpty ||
                seenMessages.add(messageId);
          }).toList();

          // Display the list if data is available
          return ListView.builder(
            itemCount: uniqueNotifications.length,
            itemBuilder: (context, index) {
              final notification = uniqueNotifications[index];
              final maskPreview =
                  _hideNotificationPreview ||
                  notification.data?['previewHidden'] == 'true';
              final displayTitle = maskPreview ? 'LidyTalk' : notification.title;
              final displayBody = maskPreview
                  ? FeatureLabels.text(context, 'maskedNotificationBody')
                  : notification.body;
              return Card(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: ListTile(
                  title: Text(
                    displayTitle,
                    style: TextStyle(
                      fontWeight: notification.isRead
                          ? FontWeight.normal
                          : FontWeight.bold,
                    ),
                  ),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(displayBody),
                      const SizedBox(height: 4),
                      Text(
                        DateFormat(
                          'yyyy.MM.dd HH:mm',
                        ).format(notification.receivedTime.toLocal()),
                        style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                      ),
                    ],
                  ),
                  onTap: () {
                    final data = notification.data;
                    if (data != null && data['roomId'] is String &&
                        (data['roomId'] as String).isNotEmpty) {
                      ChatScreen.openFromNotification(context, data);
                    } else {
                      provider.markAsRead(notification.id);
                    }
                  },
                ),
              );
            },
          );
        },
      ),
    );
  }

  // --- Helper function for confirmation dialog ---
  Future<void> _confirmClearAllNotifications(
    BuildContext context,
    NotificationProvider provider,
  ) async {
    final bool? confirmed = await showDialog<bool>(
      context: context,
      builder: (BuildContext context) {
        final localizations = AppLocalizations.of(context);
        return AlertDialog(
          title: Text(
            localizations?.clearAllNotifications ?? 'Clear All Notifications',
          ),
          content: Text(
            localizations?.clearAllNotificationsConfirmation ??
                'Are you sure you want to delete all notifications? This action cannot be undone.',
          ),
          actions: <Widget>[
            TextButton(
              child: Text(localizations?.cancel ?? 'Cancel'),
              onPressed: () {
                Navigator.of(context).pop(false); // Return false
              },
            ),
            TextButton(
              child: Text(localizations?.delete ?? 'Delete'),
              onPressed: () {
                Navigator.of(context).pop(true); // Return true
              },
            ),
          ],
        );
      },
    );

    // If user confirmed and context is still mounted
    if (confirmed == true && mounted && context.mounted) {
      // Call the provider method and wait for result
      final success = await provider.clearNotifications();

      // Show feedback based on result (ensure context is still mounted)
      if (mounted && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              success
                  ? (AppLocalizations.of(context)?.allNotificationsDeleted ??
                      'All notifications have been deleted.')
                  : (AppLocalizations.of(context)?.errorDeletingNotifications(
                        provider.errorMessage ?? 'Unknown error',
                      ) ??
                      'Error deleting notifications: ${provider.errorMessage ?? 'Unknown error'}'),
            ),
            backgroundColor: success ? Colors.green : Colors.red,
          ),
        );
      }
    }
  }

  // --- End Helper function ---
}
