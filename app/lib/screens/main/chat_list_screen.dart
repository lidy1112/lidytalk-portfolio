import 'dart:async';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/utils/chat_action_labels.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/widgets/chatroom_avatar.dart';
import 'package:lidytalk/widgets/flat_search_bar.dart';
import 'package:lidytalk/widgets/native_feed_ad.dart';
import 'package:lidytalk/widgets/swipe_to_leave_chat.dart';
import 'package:lidytalk/utils/chat_room_title.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'package:lidytalk/utils/system_message_labels.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart'; // Import Provider
import 'package:lidytalk/providers/auth_provider.dart'; // Import AuthProvider
import 'package:lidytalk/models/chatroom.dart';
// Import UserProfile
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/screens/chat/chat_screen.dart'; // Import ChatScreen for navigation
import 'package:lidytalk/screens/contacts/add_friend_screen.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
import 'package:intl/intl.dart'; // For date formatting
import 'package:lidytalk/l10n/app_localizations.dart'; // Import AppLocalizations

class ChatListScreen extends StatefulWidget {
  const ChatListScreen({
    super.key,
    this.selectedRoomId,
    this.onSelectChatroom,
  });

  final String? selectedRoomId;
  final void Function(Chatroom room, {String? tappedMessageId})?
  onSelectChatroom;

  @override
  // Make state class public
  ChatListScreenState createState() => ChatListScreenState();
}

enum _ChatListFilter { all, unread, pinned }

// Make state class public
class ChatListScreenState extends State<ChatListScreen> {
  late Future<List<Chatroom>> _chatroomsFuture;
  final Set<String> _leavingRoomIds = {};
  final ChatService _chatService = ChatService(); // Instantiate ChatService
  final TextEditingController _searchController = TextEditingController();
  Timer? _searchDebounce;
  String _searchQuery = '';
  _ChatListFilter _filter = _ChatListFilter.all;
  bool _searchingServer = false;
  Set<String> _serverRoomMatches = {};
  List<ChatMessage> _serverMessageHits = [];
  StreamSubscription<RoomRenamedEvent>? _roomRenamedSub;

  @override
  void initState() {
    super.initState();
    loadChatrooms();
    _chatService.chatroomMembershipRevision.addListener(loadChatrooms);
    _roomRenamedSub = SocketService().roomRenamedStream.listen((_) {
      if (mounted) loadChatrooms();
    });
  }

  @override
  void dispose() {
    _roomRenamedSub?.cancel();
    _searchDebounce?.cancel();
    _searchController.dispose();
    _chatService.chatroomMembershipRevision.removeListener(loadChatrooms);
    super.dispose();
  }

  void _onSearchChanged(String raw) {
    final q = raw.trim();
    setState(() {
      _searchQuery = q;
      if (q.length < 2) {
        _serverRoomMatches = {};
        _serverMessageHits = [];
        _searchingServer = false;
      }
    });
    _searchDebounce?.cancel();
    if (q.length < 2) return;
    _searchDebounce = Timer(const Duration(milliseconds: 350), () async {
      if (!mounted) return;
      setState(() => _searchingServer = true);
      try {
        final result = await _chatService.searchAll(q);
        if (!mounted || _searchQuery != q) return;
        setState(() {
          _serverRoomMatches = result.roomIds;
          _serverMessageHits = result.messages;
          _searchingServer = false;
        });
      } catch (_) {
        if (mounted) setState(() => _searchingServer = false);
      }
    });
  }

  void loadChatrooms() {
    setState(() {
      _chatroomsFuture = _chatService.getChatrooms();
    });
  }

  Future<void> _updateSettings(Chatroom room, Map<String, bool> change) async {
    if (_leavingRoomIds.contains(room.id)) return;
    setState(() => _leavingRoomIds.add(room.id));
    try {
      await _chatService.updateRoomSettings(room.id, change);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'error'))),
        );
      }
    } finally {
      if (mounted) setState(() => _leavingRoomIds.remove(room.id));
    }
  }

  Future<void> _confirmLeave(Chatroom room, String displayName) async {
    if (_leavingRoomIds.contains(room.id)) return;
    final l10n = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.leaveChatroom),
        content: Text(
          '$displayName\n\n${l10n.leaveChatConfirmation}\n${l10n.leaveChatWarning}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(l10n.cancel),
          ),
          TextButton(
            style: TextButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.error,
            ),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(l10n.leaveButton),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted || _leavingRoomIds.contains(room.id)) {
      return;
    }
    final notifications = context.read<NotificationProvider>();
    setState(() => _leavingRoomIds.add(room.id));
    bool success = false;
    try {
      success = await _chatService.leaveChatroom(room.id);
    } catch (error) {
      debugPrint('Could not leave conversation from list: $error');
    }
    if (!mounted) return;
    setState(() => _leavingRoomIds.remove(room.id));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          success ? l10n.leftChatroomSuccess : l10n.failedToLeaveChatroom,
        ),
      ),
    );
    if (success) await notifications.fetchNotifications();
  }

  // Helper to format timestamp
  String _formatTimestamp(DateTime? timestamp) {
    if (timestamp == null) return '';
    final local = timestamp.toLocal();
    final localeTag = Localizations.localeOf(context).toLanguageTag();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final messageDate = DateTime(local.year, local.month, local.day);

    if (messageDate == today) {
      return DateFormat.jm(localeTag).format(local);
    } else if (today.difference(messageDate).inDays == 1) {
      return AppLocalizations.of(context)!.yesterday;
    } else {
      return DateFormat.yMd(localeTag).format(local);
    }
  }

  @override
  Widget build(BuildContext context) {
    // Get current user ID from provider
    final currentUserId = Provider.of<AuthProvider>(
      context,
      listen: false,
    ).userProfile?.id;

    return Scaffold(
      body: Column(
        children: [
          FlatSearchBar(
            controller: _searchController,
            hintText: FeatureLabels.text(context, 'searchChatsHint'),
            onChanged: _onSearchChanged,
            footer: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final entry in const [
                    (_ChatListFilter.all, 'filterAll'),
                    (_ChatListFilter.unread, 'filterUnread'),
                    (_ChatListFilter.pinned, 'filterPinned'),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(FeatureLabels.text(context, entry.$2)),
                        selected: _filter == entry.$1,
                        onSelected: (_) => setState(() => _filter = entry.$1),
                      ),
                    ),
                ],
              ),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                final provider = context.read<NotificationProvider>();
                loadChatrooms();
                await Future.wait([_chatroomsFuture, provider.fetchNotifications()]);
              },
              child: FutureBuilder<List<Chatroom>>(
          future: _chatroomsFuture,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting &&
                !snapshot.hasData) {
              return const Center(child: CircularProgressIndicator());
            } else if (snapshot.hasError) {
              debugPrint(
                'ChatListScreen Error: ${snapshot.error}',
              ); // Log error
              return Center(
                child: Text(
                  AppLocalizations.of(
                    context,
                  )!.errorLoadingChats(snapshot.error.toString()),
                ),
              );
            } else if (!snapshot.hasData || snapshot.data!.isEmpty) {
              debugPrint(
                'ChatListScreen: No chat data received.',
              ); // Log empty data case
              final currentHandle = context.read<AuthProvider>().userProfile?.userId;
              // Wrap the empty state message in a scrollable ListView
              return ListView(
                physics:
                    const AlwaysScrollableScrollPhysics(), // Make it always scrollable
                padding: const EdgeInsets.symmetric(horizontal: 24),
                children: [
                  const SizedBox(height: 80),
                  const Icon(
                    Icons.chat_bubble_outline,
                    size: 48,
                    color: Colors.grey,
                  ),
                  const SizedBox(height: 12),
                  Center(
                    child: Text(
                      AppLocalizations.of(context)!.noChatsYet,
                      textAlign: TextAlign.center,
                    ),
                  ),
                  const SizedBox(height: 16),
                  InviteEmptyStateActions(
                    userId: currentHandle,
                    onTryPracticeBot: () => openPracticeBotFromEmptyState(
                      context,
                      onSelectChatroom: widget.onSelectChatroom != null
                          ? (room) => widget.onSelectChatroom!(room)
                          : null,
                    ),
                    onAddFriend: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => const AddFriendScreen(),
                        ),
                      );
                    },
                  ),
                ],
              );
            } else {
              final allChatrooms = snapshot.data!;
              final notifications = context.watch<NotificationProvider>();
              final qLower = _searchQuery.toLowerCase();
              final chatrooms = allChatrooms.where((room) {
                final unreadCount = notifications.unreadMessagesInRoom(room.id).length;
                if (_filter == _ChatListFilter.unread && unreadCount == 0) return false;
                if (_filter == _ChatListFilter.pinned && !room.isPinned) return false;
                if (qLower.isEmpty) return true;
                final title = chatRoomTitle(
                  participants: room.participants,
                  currentUserId: currentUserId,
                  name: room.name,
                  languageCode: Localizations.localeOf(context).languageCode,
                ).toLowerCase();
                final lastMsg = (room.lastMessage?.content ?? '').toLowerCase();
                final participantMatch = room.participants.any((p) =>
                    p.user.nickname.toLowerCase().contains(qLower) ||
                    (p.user.name ?? '').toLowerCase().contains(qLower));
                return title.contains(qLower) ||
                    lastMsg.contains(qLower) ||
                    participantMatch ||
                    _serverRoomMatches.contains(room.id);
              }).toList();
              final roomById = {for (final r in allChatrooms) r.id: r};
              final showHits = _searchQuery.length >= 2 &&
                  (_searchingServer || _serverMessageHits.isNotEmpty);
              if (chatrooms.isEmpty && !showHits) {
                return ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    SizedBox(
                      height: 240,
                      child: Center(
                        child: Text(safetyLabel(context, 'empty')),
                      ),
                    ),
                  ],
                );
              }
              final showNativeAd = !showHits && chatrooms.length >= 3;
              const nativeAdIndex = 3;
              // Log the received chatroom data
              debugPrint(
                'ChatListScreen: Received chatrooms data: ${allChatrooms.map((c) => c.toJson()).toList()}',
              );
              return ListView.builder(
                physics: const AlwaysScrollableScrollPhysics(),
                itemCount: chatrooms.length +
                    (showNativeAd ? 1 : 0) +
                    (showHits ? _serverMessageHits.length + 1 : 0),
                itemBuilder: (context, index) => Builder(
                  builder: (context) {
                    if (showNativeAd && index == nativeAdIndex) {
                      return const NativeFeedAd();
                    }
                    if (!showNativeAd && index >= chatrooms.length) {
                      final hitIdx = index - chatrooms.length;
                      if (hitIdx == 0) {
                        return Padding(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                          child: Row(
                            children: [
                              Text(
                                FeatureLabels.text(context, 'messageResults'),
                                style: Theme.of(context).textTheme.titleSmall,
                              ),
                              if (_searchingServer) ...[
                                const SizedBox(width: 8),
                                const SizedBox(
                                  width: 14,
                                  height: 14,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                ),
                              ],
                            ],
                          ),
                        );
                      }
                      final hit = _serverMessageHits[hitIdx - 1];
                      final room = roomById[hit.chatroomId];
                      final roomTitle = room == null
                          ? ''
                          : chatRoomTitle(
                              participants: room.participants,
                              currentUserId: currentUserId,
                              name: room.name,
                              languageCode: Localizations.localeOf(context).languageCode,
                            );
                      return ListTile(
                        leading: room != null
                            ? ChatroomAvatar(
                                participants: room.participants,
                                currentUserId: currentUserId,
                              )
                            : const Icon(Icons.message_outlined),
                        title: Text(
                          roomTitle.isNotEmpty ? roomTitle : (hit.senderName ?? ''),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                          hit.content.isNotEmpty ? hit.content : (hit.fileName ?? ''),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        trailing: Text(_formatTimestamp(hit.timestamp)),
                        onTap: () {
                          if (room == null) return;
                          if (widget.onSelectChatroom != null) {
                            widget.onSelectChatroom!(room, tappedMessageId: hit.id);
                            return;
                          }
                          Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              settings: RouteSettings(name: ChatScreen.routeName(room.id)),
                              builder: (_) => ChatScreen(
                                chatroomId: room.id,
                                chatroomName: room.name ?? '',
                                participants: room.participants,
                                tappedMessageId: hit.id,
                              ),
                            ),
                          );
                        },
                      );
                    }
                    final roomIndex =
                        (showNativeAd && index > nativeAdIndex) ? index - 1 : index;
                    final chatroom = chatrooms[roomIndex];
                    // Determine display name using the helper function
                    final displayName = chatRoomTitle(
                      participants: chatroom.participants,
                      currentUserId: currentUserId,
                      name: chatroom.name,
                      languageCode: Localizations.localeOf(
                        context,
                      ).languageCode,
                    );
                    // Log individual chatroom and calculated display name
                    debugPrint(
                      'ChatListScreen: Processing chatroom ${chatroom.id}, Name: ${chatroom.name}, Calculated DisplayName: $displayName',
                    );
                    final preview = chatroom.lastMessage;
                    final l10n = AppLocalizations.of(context)!;
                    final unread = context.select<NotificationProvider, int>(
                      (provider) =>
                          provider.unreadMessagesInRoom(chatroom.id).length,
                    );
                    final weight = unread > 0
                        ? FontWeight.bold
                        : FontWeight.normal;
                    final isCallRecording = preview != null &&
                        FeatureLabels.isCallRecording(
                          messageType: preview.messageType,
                          content: preview.content,
                          fileName: preview.fileName,
                          filePath: preview.filePath,
                        );
                    final isVoice =
                        preview?.messageType == 'audio' && !isCallRecording;
                    final durationSuffix = isVoice
                        ? RegExp(
                            r'^recording_\d+_(\d{1,2})s\.m4a$',
                          ).firstMatch(preview?.fileName ?? '')?.group(1)
                        : null;
                    final seconds = int.tryParse(durationSuffix ?? '');
                    final voiceLabel = VoiceMessageLabels.preview(context);
                    final lastMessage = isCallRecording
                        ? FeatureLabels.formatCallRecordingTitle(
                            context,
                            messageType: preview.messageType,
                            content: preview.content,
                            fileName: preview.fileName,
                            filePath: preview.filePath,
                          )
                        : isVoice
                        ? (seconds == null ||
                                  seconds >
                                      VoiceMessageLabels
                                          .recordingLimit
                                          .inSeconds
                              ? voiceLabel
                              : '$voiceLabel · ${VoiceMessageLabels.formatDuration(seconds)}')
                        : preview != null &&
                              SystemMessageLabels.isSystemMessage(preview)
                        ? SystemMessageLabels.formatChatSystemMessage(
                            context,
                            preview,
                          )
                        : preview != null && preview.content.trim().isEmpty
                        ? SystemMessageLabels.attachmentPreview(
                            context,
                            preview,
                          )
                        : preview?.content ?? l10n.noMessagesYet;
                    final lastMessageTime = _formatTimestamp(
                      chatroom.lastMessageTimestamp,
                    );

                    return SwipeToLeaveChat(
                      key: ValueKey(chatroom.id),
                      label: l10n.leaveButton,
                      busy: _leavingRoomIds.contains(chatroom.id),
                      onLeave: () => _confirmLeave(chatroom, displayName),
                      actions: [
                        ChatSwipeAction(
                          label: chatActionLabel(
                            context,
                            chatroom.isPinned ? 'unpin' : 'pin',
                          ),
                          icon: chatroom.isPinned
                              ? Icons.push_pin
                              : Icons.push_pin_outlined,
                          onPressed: () => _updateSettings(chatroom, {
                            'isPinned': !chatroom.isPinned,
                          }),
                        ),
                        ChatSwipeAction(
                          label: chatActionLabel(
                            context,
                            chatroom.isMuted ? 'unmute' : 'mute',
                          ),
                          icon: chatroom.isMuted
                              ? Icons.notifications_active_outlined
                              : Icons.notifications_off_outlined,
                          onPressed: () => _updateSettings(chatroom, {
                            'isMuted': !chatroom.isMuted,
                          }),
                        ),
                        ChatSwipeAction(
                          label: l10n.leaveButton,
                          icon: Icons.logout,
                          destructive: true,
                          onPressed: () => _confirmLeave(chatroom, displayName),
                        ),
                      ],
                      child: ListTile(
                        selected: widget.selectedRoomId == chatroom.id,
                        selectedTileColor: Theme.of(
                          context,
                        ).colorScheme.primaryContainer.withAlpha(72),
                        leading: ChatroomAvatar(
                          participants: chatroom.participants,
                          currentUserId: currentUserId,
                        ),
                        title: Text(
                          displayName,
                          style: TextStyle(fontWeight: weight),
                        ),
                        subtitle: currentUserId == null ? Text(lastMessage) : ListenableBuilder(
                          listenable: HiveService().watchDraft(currentUserId, chatroom.id),
                          builder: (context, child) {
                            final draft = HiveService().draft(currentUserId, chatroom.id);
                            if (draft == null) return child!;
                            final preview = draft.text.trim().isEmpty ? l10n.replyAction : draft.text;
                            return Text('${ChatLabels.draft(context)}: $preview',
                                style: TextStyle(color: Theme.of(context).colorScheme.primary),
                                maxLines: 1, overflow: TextOverflow.ellipsis);
                          },
                          child: Row(
                          children: [
                            if (isVoice)
                              const Padding(
                                padding: EdgeInsetsDirectional.only(end: 4),
                                child: Icon(Icons.mic, size: 16),
                              ),
                            Flexible(
                              child: Text(
                                lastMessage,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontWeight: weight),
                              ),
                            ),
                          ],
                        ),
                        ),
                        trailing: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (chatroom.isPinned)
                                  const Padding(
                                    padding: EdgeInsets.only(right: 4),
                                    child: Icon(Icons.push_pin, size: 14),
                                  ),
                                if (chatroom.isMuted)
                                  const Padding(
                                    padding: EdgeInsets.only(right: 4),
                                    child: Icon(
                                      Icons.notifications_off_outlined,
                                      size: 14,
                                    ),
                                  ),
                                Text(lastMessageTime),
                              ],
                            ),
                            if (unread > 0)
                              Badge(
                                label: Text(unread > 99 ? '99+' : '$unread'),
                              ),
                          ],
                        ),
                        onTap: () async {
                          if (widget.onSelectChatroom != null) {
                            widget.onSelectChatroom!(chatroom);
                            return;
                          }
                          await Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              settings: RouteSettings(
                                name: ChatScreen.routeName(chatroom.id),
                              ),
                              builder: (context) => ChatScreen(
                                chatroomId: chatroom.id,
                                chatroomName: chatroom.name ?? '',
                                participants: chatroom.participants,
                              ),
                            ),
                          );
                          if (context.mounted) loadChatrooms();
                        },
                      ),
                    );
                  },
                ),
              );
            }
          },
        ),
            ),
          ),
        ],
      ),
    );
  }
}
