import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/screens/chat/chat_screen.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/friend_availability_labels.dart';
import 'package:url_launcher/url_launcher.dart';

/// Strips formatting characters from a phone number while keeping digits and `+`.
String sanitizeSmsPhone(String phone) =>
    phone.trim().replaceAll(RegExp(r'[^\d+]'), '');

/// Builds an `sms:` URI pre-filled with the invite message and optional phone
/// number.
Uri buildSmsInviteUri(String shareText, {String? phoneNumber}) {
  final cleanPhone = sanitizeSmsPhone(phoneNumber ?? '');
  return Uri.parse('sms:$cleanPhone?body=${Uri.encodeComponent(shareText)}');
}

/// Test hook to intercept external invite launches without platform channels.
@visibleForTesting
Future<bool> Function(Uri uri)? inviteUrlLauncherOverride;

Future<bool> _launchInviteUri(Uri uri) async {
  final override = inviteUrlLauncherOverride;
  if (override != null) {
    return override(uri);
  }
  return launchUrl(uri, mode: LaunchMode.externalApplication);
}

/// Launches the native SMS composer with [shareText] and copies the message to
/// the clipboard as a fallback if SMS launching is unsupported.
Future<void> launchSmsInviteWithText(
  ScaffoldMessengerState messenger,
  String shareText, {
  required String copiedMessage,
  String? phoneNumber,
}) async {
  final uri = buildSmsInviteUri(shareText, phoneNumber: phoneNumber);
  var launched = false;
  try {
    launched = await _launchInviteUri(uri);
  } catch (_) {
    launched = false;
  }
  if (!launched) {
    await Clipboard.setData(ClipboardData(text: shareText));
    messenger.showSnackBar(SnackBar(content: Text(copiedMessage)));
  }
}

/// Builds the localized invite message containing the smart `/invite` URL and
/// optional `@userId` so newly invited friends can immediately connect.
String buildInviteShareText(
  BuildContext context, {
  String? userId,
}) {
  final lang = Localizations.localeOf(context).languageCode;
  final cleanId = (userId ?? '').trim().replaceFirst(RegExp(r'^@+'), '');
  final url = AppConfig.inviteUrl(userId: cleanId, lang: lang);
  if (cleanId.isNotEmpty) {
    return FeatureLabels.text(
      context,
      'inviteShareMessageWithId',
      args: {'userId': cleanId, 'url': url},
    );
  }
  return FeatureLabels.text(
    context,
    'inviteShareMessage',
    args: {'url': url},
  );
}

/// Opens [showInviteShareSheet] pre-targeted to an unregistered [Friend] entry.
Future<void> showInviteForFriend(
  BuildContext context, {
  required Friend friend,
  String? userId,
}) {
  final rawName = friend.nickname.isNotEmpty
      ? friend.nickname
      : (friend.name ?? '');
  final cleanName = rawName.trim().isEmpty ? null : rawName.trim();
  return showInviteShareSheet(
    context,
    userId: userId,
    recipientName: cleanName,
    recipientPhones: friend.phones,
    statusNote: FriendAvailabilityLabels.unavailable(context),
  );
}

/// Shows a zero-dependency share sheet for inviting friends via copy-paste, SMS,
/// or email.
Future<void> showInviteShareSheet(
  BuildContext context, {
  String? userId,
  String? recipientName,
  List<String> recipientPhones = const [],
  String? statusNote,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final lang = Localizations.localeOf(context).languageCode;
  final cleanId = (userId ?? '').trim().replaceFirst(RegExp(r'^@+'), '');
  final inviteUrl = AppConfig.inviteUrl(userId: cleanId, lang: lang);
  final shareText = buildInviteShareText(context, userId: cleanId);
  final copiedMessage = FeatureLabels.text(context, 'inviteLinkCopied');

  final seenPhones = <String>{};
  final uniquePhones = <String>[];
  for (final raw in recipientPhones) {
    final trimmed = raw.trim();
    final sanitized = sanitizeSmsPhone(trimmed);
    if (sanitized.isEmpty || !seenPhones.add(sanitized)) continue;
    uniquePhones.add(trimmed);
  }

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              FeatureLabels.text(sheetContext, 'inviteFriendsToLidyTalk'),
              style: Theme.of(sheetContext).textTheme.titleMedium,
            ),
            if (recipientName != null && recipientName.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                statusNote != null && statusNote.isNotEmpty
                    ? '$recipientName · $statusNote'
                    : recipientName,
                style: Theme.of(sheetContext).textTheme.bodySmall?.copyWith(
                      color: Theme.of(sheetContext).colorScheme.onSurfaceVariant,
                    ),
              ),
            ],
            const SizedBox(height: 6),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: Theme.of(sheetContext).colorScheme.primaryContainer,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.card_giftcard_outlined,
                    size: 18,
                    color: Theme.of(sheetContext).colorScheme.onPrimaryContainer,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      FeatureLabels.text(sheetContext, 'inviteRewardBanner'),
                      style: Theme.of(sheetContext).textTheme.bodySmall?.copyWith(
                        color: Theme.of(
                          sheetContext,
                        ).colorScheme.onPrimaryContainer,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            SelectableText(
              inviteUrl,
              style: Theme.of(sheetContext).textTheme.bodySmall?.copyWith(
                    color: Theme.of(sheetContext).colorScheme.primary,
                  ),
            ),
            const SizedBox(height: 12),
            if (uniquePhones.isEmpty)
              ListTile(
                leading: const Icon(Icons.sms_outlined),
                title: Text(FeatureLabels.text(sheetContext, 'inviteViaSms')),
                onTap: () async {
                  if (sheetContext.mounted) Navigator.of(sheetContext).pop();
                  await launchSmsInviteWithText(
                    messenger,
                    shareText,
                    copiedMessage: copiedMessage,
                  );
                },
              )
            else
              ...uniquePhones.map(
                (phone) => ListTile(
                  leading: const Icon(Icons.sms_outlined),
                  title: Text(FeatureLabels.text(sheetContext, 'inviteViaSms')),
                  subtitle: Text(phone),
                  onTap: () async {
                    if (sheetContext.mounted) Navigator.of(sheetContext).pop();
                    await launchSmsInviteWithText(
                      messenger,
                      shareText,
                      copiedMessage: copiedMessage,
                      phoneNumber: phone,
                    );
                  },
                ),
              ),
            ListTile(
              leading: const Icon(Icons.copy_all_outlined),
              title: Text(FeatureLabels.text(sheetContext, 'copyInviteLink')),
              onTap: () async {
                await Clipboard.setData(ClipboardData(text: shareText));
                if (!sheetContext.mounted) return;
                Navigator.of(sheetContext).pop();
                messenger.showSnackBar(
                  SnackBar(content: Text(copiedMessage)),
                );
              },
            ),
            ListTile(
              leading: const Icon(Icons.email_outlined),
              title: Text(FeatureLabels.text(sheetContext, 'inviteViaEmail')),
              onTap: () async {
                final uri = Uri.parse(
                  'mailto:?subject=${Uri.encodeComponent('LidyTalk')}&body=${Uri.encodeComponent(shareText)}',
                );
                if (sheetContext.mounted) Navigator.of(sheetContext).pop();
                var launched = false;
                try {
                  launched = await launchUrl(
                    uri,
                    mode: LaunchMode.externalApplication,
                  );
                } catch (_) {
                  launched = false;
                }
                if (!launched) {
                  await Clipboard.setData(ClipboardData(text: shareText));
                  messenger.showSnackBar(
                    SnackBar(content: Text(copiedMessage)),
                  );
                }
              },
            ),
          ],
        ),
      ),
    ),
  );
}

/// Opens the built-in LidyBot AI practice chatroom from empty states so new
/// users can immediately test real-time translation before adding friends.
Future<void> openPracticeBotFromEmptyState(
  BuildContext context, {
  void Function(Chatroom room)? onSelectChatroom,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final navigator = Navigator.of(context);
  final fallbackMessage = FeatureLabels.text(context, 'practiceBotUnavailable');
  try {
    final room = await ChatService().openPracticeBotRoom();
    if (!context.mounted) return;
    if (onSelectChatroom != null) {
      onSelectChatroom(room);
      return;
    }
    await navigator.push(
      MaterialPageRoute<void>(
        settings: RouteSettings(name: ChatScreen.routeName(room.id)),
        builder: (_) => ChatScreen(
          chatroomId: room.id,
          chatroomName: room.name ?? 'LidyBot AI Practice',
          participants: room.participants,
        ),
      ),
    );
  } catch (_) {
    if (!context.mounted) return;
    messenger.showSnackBar(SnackBar(content: Text(fallbackMessage)));
  }
}

/// Action buttons shared by empty friend and chat list states to connect or
/// invite friends immediately.
class InviteEmptyStateActions extends StatelessWidget {
  final VoidCallback onAddFriend;
  final VoidCallback? onTryPracticeBot;
  final String? userId;

  const InviteEmptyStateActions({
    super.key,
    required this.onAddFriend,
    this.onTryPracticeBot,
    this.userId,
  });

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 12,
      runSpacing: 8,
      alignment: WrapAlignment.center,
      children: [
        if (onTryPracticeBot != null)
          FilledButton.icon(
            onPressed: onTryPracticeBot,
            icon: const Icon(Icons.smart_toy_outlined),
            label: Text(FeatureLabels.text(context, 'tryAiPracticeChat')),
          ),
        FilledButton.tonalIcon(
          onPressed: onAddFriend,
          icon: const Icon(Icons.person_add_outlined),
          label: Text(FeatureLabels.text(context, 'addFriendAction')),
        ),
        OutlinedButton.icon(
          onPressed: () => showInviteShareSheet(context, userId: userId),
          icon: const Icon(Icons.share_outlined),
          label: Text(FeatureLabels.text(context, 'inviteFriendsToLidyTalk')),
        ),
      ],
    );
  }
}
