import 'dart:async';
import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/utils/friend_availability_labels.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:lidytalk/widgets/flat_search_bar.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/friend.dart';
// Import Chatroom model
// Import CachedNetworkImage
import '../contacts/add_friend_screen.dart';
import '../profile/profile_screen.dart';
import '../chat/chat_screen.dart'; // Import ChatScreen
import '../call/video_call_screen.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
// Import SocketService
import 'package:lidytalk/l10n/app_localizations.dart';

bool _friendIsRegistered(Friend friend) =>
    friend.linkedUserId?.isNotEmpty == true;

String _friendDisplayName(Friend friend, {String fallbackName = 'Unknown'}) {
  if (friend.linkedUserNickname?.isNotEmpty == true) {
    return friend.linkedUserNickname!;
  }
  return friend.nickname.isNotEmpty ? friend.nickname : fallbackName;
}

/// Sorts friends with favorites first, registered users above unregistered
/// contacts, and alphabetical display name ordering within each group.
void sortFriendsForDisplay(
  List<Friend> friends, {
  String fallbackName = 'Unknown',
}) {
  friends.sort((a, b) {
    if (a.isFavorite != b.isFavorite) {
      return a.isFavorite ? -1 : 1;
    }
    final aRegistered = _friendIsRegistered(a);
    final bRegistered = _friendIsRegistered(b);
    if (aRegistered != bRegistered) {
      return aRegistered ? -1 : 1;
    }
    return _friendDisplayName(a, fallbackName: fallbackName)
        .toLowerCase()
        .compareTo(
          _friendDisplayName(b, fallbackName: fallbackName).toLowerCase(),
        );
  });
}

class FriendsListScreen extends StatefulWidget {
  const FriendsListScreen({super.key, this.onSelectChatroom});

  final void Function(Chatroom room)? onSelectChatroom;

  @override
  State<FriendsListScreen> createState() => FriendsListScreenState();
}

class FriendsListScreenState extends State<FriendsListScreen> {
  final AuthService _authService = AuthService();
  List<Friend> _friends = []; // Original list of all friends
  List<Friend> _filteredFriends = []; // List for filtered friends
  bool _isLoading = true;
  final Set<String> _pendingFavoriteIds = {};
  final TextEditingController _searchController =
      TextEditingController(); // Controller for search field

  @override
  void initState() {
    super.initState();
    debugPrint("FriendsListScreen: initState calling _loadFriends"); // Add log
    _loadFriends(triggeredBy: "initState"); // Pass trigger info
    _searchController.addListener(_filterFriends); // Add listener for search
  }

  @override
  void dispose() {
    _searchController.removeListener(_filterFriends); // Remove listener
    _searchController.dispose(); // Dispose controller
    super.dispose();
  }

  Future<void> refreshFriends() => _loadFriends(triggeredBy: "friendsTab");

  /// Updates an existing unregistered contact row to registered immediately
  /// when the backend notifies us over WebSocket, then re-sorts and caches it.
  Future<void> applyFriendJoinedPayload(Map<String, dynamic> payload) async {
    final friendId = payload['friendId']?.toString();
    final linkedUserId = payload['linkedUserId']?.toString();
    if (friendId == null ||
        friendId.isEmpty ||
        linkedUserId == null ||
        linkedUserId.isEmpty) {
      return;
    }

    final index = _friends.indexWhere((f) => f.id == friendId);
    if (index == -1) {
      await _loadFriends(triggeredBy: 'friendJoined');
      return;
    }

    final rawLinkedUser = payload['linkedUser'];
    final linkedUser = rawLinkedUser is Map
        ? Map<String, dynamic>.from(rawLinkedUser)
        : const <String, dynamic>{};
    final existing = _friends[index];
    final updated = existing.copyWith(
      linkedUserId: linkedUserId,
      linkedUserIdValue:
          linkedUser['userId']?.toString() ?? existing.linkedUserIdValue,
      linkedUserNickname:
          linkedUser['nickname']?.toString() ?? existing.linkedUserNickname,
      linkedUserProfileImageUrl:
          linkedUser['profileImageUrl']?.toString() ??
          existing.linkedUserProfileImageUrl,
      linkedUserStatusMessage:
          linkedUser['statusMessage']?.toString() ??
          existing.linkedUserStatusMessage,
      updatedAt: DateTime.now().toUtc(),
    );

    if (mounted) {
      setState(() {
        _friends[index] = updated;
        _sortFriendsList(_friends);
      });
      _filterFriends();
    }
    await _authService.saveFriendSnapshot(updated);
  }

  // Filter friends based on search query
  void _filterFriends() {
    final query = _searchController.text.toLowerCase();
    if (query.isEmpty) {
      setState(() {
        _filteredFriends = _friends;
      });
    } else {
      setState(() {
        _filteredFriends = _friends.where((friend) {
          final displayName =
              (friend.linkedUserNickname?.isNotEmpty == true
                      ? friend.linkedUserNickname!
                      : (friend.nickname.isNotEmpty ? friend.nickname : ''))
                  .toLowerCase();
          final name = friend.name?.toLowerCase() ?? '';
          return displayName.contains(query) || name.contains(query);
        }).toList();
      });
    }
  }

  Future<void> _loadFriends({String triggeredBy = "unknown"}) async {
    // Add parameter
    if (!mounted) return;
    debugPrint(
      "FriendsListScreen: _loadFriends called (Trigger: $triggeredBy)",
    ); // Add log with trigger
    if (!mounted) return;
    setState(() {
      _isLoading = true;
    });
    debugPrint("Refreshing authoritative friend list...");
    List<Friend> combinedFriends = []; // 임시 변수 선언
    try {
      // A separate favorites response must not resurrect withdrawn friends.
      combinedFriends = await _authService.getFriends();

      _sortFriendsList(combinedFriends);

      debugPrint(
        "Combined friends list created: ${combinedFriends.length} friends total.",
      );

      if (mounted) {
        setState(() {
          debugPrint(
            "[LoadFriends] Calling setState (Trigger: $triggeredBy)",
          ); // 로그 추가
          _friends = combinedFriends;
          _filteredFriends = _friends; // Initialize filtered list
          _isLoading = false;
        });
        _filterFriends();
      }
    } catch (e) {
      debugPrint("Error loading friends lists: $e");
      if (mounted) {
        setState(() {
          _isLoading = false;
          // Clear existing friends on error? Optional.
          _friends = [];
          _filteredFriends = [];
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load friends lists: ${e.toString()}'),
          ),
        );
      }
    }
  }

  void showAddFriendOptions(BuildContext context) {
    // 바로 친구 추가 화면으로 이동
    _addByPhoneNumber(context);
  }

  String generateRoomNameWithDateTime() {
    final now = DateTime.now();
    final formatter = DateFormat(
      'yyyyMMdd HHmm',
    ); // 'yyyyMMdd HHmm' 형식 (예: 20230615 1423)
    return formatter.format(now);
  }

  void _addByPhoneNumber(BuildContext context) {
    Navigator.of(context)
        .push(MaterialPageRoute(builder: (context) => const AddFriendScreen()))
        .then((result) {
          if (result == true) {
            _loadFriends(triggeredBy: "addFriendResult");
          }
        });
  }

  void _showFriendDetailsModal(BuildContext context, Friend friend) {
    final l10n = AppLocalizations.of(context)!;
    final String? imageUrl =
        (friend.linkedUserProfileImageUrl?.isNotEmpty == true)
            ? friend.linkedUserProfileImageUrl
            : (friend.profileImageUrl?.isNotEmpty == true
                ? friend.profileImageUrl
                : null);
    final String? fullImageUrl = imageUrl != null
        ? AppConfig.resolveUrl(imageUrl)
        : null;
    final String displayName = friend.linkedUserNickname?.isNotEmpty == true
        ? friend.linkedUserNickname!
        : (friend.nickname.isNotEmpty
              ? friend.nickname
              : (AppLocalizations.of(context)?.unknown ?? 'Unknown'));

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppTheme.radiusLg),
        ),
      ),
      builder: (BuildContext bc) {
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.6,
          minChildSize: 0.3,
          maxChildSize: 0.9,
          builder: (_, scrollController) {
            return SingleChildScrollView(
              controller: scrollController,
              padding: const EdgeInsets.all(20.0),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  FlatAvatar(
                    radius: 50,
                    backgroundImage: fullImageUrl != null
                        ? NetworkImage(fullImageUrl)
                        : null,
                    child: fullImageUrl == null
                        ? const Icon(Icons.person, size: 50)
                        : null,
                  ),
                  const SizedBox(height: 16),
                  SelectableText(
                    displayName,
                    style: Theme.of(context).textTheme.headlineMedium,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  SelectableText(
                    friend.linkedUserStatusMessage ??
                        friend.statusMessage ??
                        '',
                    style: Theme.of(
                      context,
                    ).textTheme.titleMedium?.copyWith(color: Colors.grey[600]),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  if (friend.linkedUserIdValue != null &&
                      friend.linkedUserIdValue!.isNotEmpty)
                    SelectableText(
                      '@${friend.linkedUserIdValue}',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Colors.blueGrey,
                        fontWeight: FontWeight.bold,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  const SizedBox(height: 24),
                  const Divider(),
                  if (_isRegisteredFriend(friend)) ...[
                    ListTile(
                      leading: const Icon(Icons.chat_bubble_outline),
                      title: Text(l10n.startChat),
                      onTap: () async {
                        Navigator.of(context).pop(); // Close the modal first
                        _startChatWithFriend(friend);
                      },
                    ),
                    ListTile(
                      leading: const Icon(Icons.call_outlined),
                      title: Text(FeatureLabels.text(context, 'voiceCall')),
                      onTap: () async {
                        Navigator.of(context).pop();
                        _startVideoCall(friend, audioOnly: true);
                      },
                    ),
                    ListTile(
                      leading: const Icon(Icons.videocam_outlined),
                      title: Text(l10n.videoCall),
                      onTap: () async {
                        Navigator.of(context).pop(); // Close the modal first
                        _startVideoCall(friend);
                      },
                    ),
                  ] else ...[
                    ListTile(
                      leading: Icon(
                        Icons.sms_outlined,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                      title: Text(FeatureLabels.text(context, 'inviteViaSms')),
                      subtitle: Text(
                        friend.phones.isNotEmpty
                            ? friend.phones.first
                            : FriendAvailabilityLabels.unavailable(context),
                      ),
                      onTap: () async {
                        Navigator.of(context).pop();
                        await _inviteUnregisteredFriend(friend);
                      },
                    ),
                  ],
                  if (friend.phones.isNotEmpty)
                    ListTile(
                      leading: const Icon(Icons.phone),
                      title: Text(friend.phones.join(', ')),
                    ),
                  ListTile(
                    leading: const Icon(Icons.favorite),
                    title: Text(l10n.favorite),
                    trailing: Switch(
                      value: friend.isFavorite,
                      onChanged: (value) async {
                        Navigator.of(context).pop(); // Close the current modal
                        await _toggleFavorite(friend);
                      },
                    ),
                  ),
                  ListTile(
                    leading: const Icon(Icons.block),
                    title: Text(friend.isBlocked ? l10n.unblock : l10n.block),
                    onTap: () async {
                      Navigator.of(context).pop(); // Close the current modal
                      await _toggleBlock(friend);
                    },
                    trailing: Icon(
                      Icons.block,
                      color: friend.isBlocked ? Colors.red : Colors.grey,
                    ),
                  ),
                  ListTile(
                    leading: const Icon(
                      Icons.delete_outline,
                      color: Colors.red,
                    ),
                    title: Text(
                      l10n.deleteFriend,
                      style: const TextStyle(color: Colors.red),
                    ),
                    onTap: () {
                      Navigator.of(context).pop(); // Close the modal first
                      _showDeleteConfirmation(context, friend);
                    },
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _toggleFavorite(Friend friend) async {
    if (!mounted || _pendingFavoriteIds.contains(friend.id)) return;
    final bool currentStatus = friend.isFavorite;
    final bool targetStatus = !currentStatus;
    debugPrint(
      "[ToggleFavorite] Friend: ${friend.nickname} (${friend.id}), CurrentStatus: $currentStatus, TargetStatus: $targetStatus",
    ); // 로그 추가

    // Optimistic UI update + Re-sorting the list
    setState(() {
      _pendingFavoriteIds.add(friend.id);
      final index = _friends.indexWhere((f) => f.id == friend.id);
      if (index != -1) {
        // 1. Update the specific friend's status on the latest record
        _friends[index] = _friends[index].copyWith(isFavorite: targetStatus);

        // 2. Re-sort the entire _friends list
        _sortFriendsList(_friends);

        // 3. Apply filtering based on the newly sorted list
        _filterFriends();

        debugPrint(
          "[ToggleFavorite] Optimistic UI update & Re-sort completed. TargetStatus: $targetStatus", // 로그 수정
        ); // 로그 추가
      }
    });

    bool success = false;
    try {
      debugPrint(
        "[ToggleFavorite] Calling API toggleFavoriteFriend(${friend.id}, $targetStatus)...",
      ); // 로그 추가
      success = await _authService.toggleFavoriteFriend(
        friend.id,
        targetStatus,
      );
      debugPrint("[ToggleFavorite] API call result: $success"); // 로그 추가
    } catch (e) {
      debugPrint("[ToggleFavorite] API call error: $e"); // 로그 추가
      success = false;
    }

    if (!mounted) return;
    setState(() {
      _pendingFavoriteIds.remove(friend.id);
    });

    if (!success) {
      debugPrint(
        "[ToggleFavorite] API call failed. Reverting UI and re-sorting.",
      ); // 로그 수정
      // Revert UI on failure
      setState(() {
        final index = _friends.indexWhere((f) => f.id == friend.id);
        if (index != -1) {
          // 1. Revert the specific friend's status on the latest record
          _friends[index] = _friends[index].copyWith(isFavorite: currentStatus);

          // 2. Re-sort the list again after reverting
          _sortFriendsList(_friends);

          // 3. Apply filtering again
          _filterFriends();
        }
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(AppLocalizations.of(context)!.failedToUpdateFavorite),
          ),
        );
      }
    } else {
      final index = _friends.indexWhere((f) => f.id == friend.id);
      if (index != -1) {
        await _authService.saveFriendSnapshot(_friends[index]);
      }
      debugPrint(
        "[ToggleFavorite] API call successful and persisted to Hive cache.",
      );
    }
  }

  Future<void> _toggleBlock(Friend friend) async {
    final l10n = AppLocalizations.of(context)!;
    final bool currentStatus = friend.isBlocked;
    final bool targetStatus = !currentStatus;
    late Friend updatedFriend;
    setState(() {
      // Optimistic UI update
      final index = _friends.indexWhere((f) => f.id == friend.id);
      if (index != -1) {
        updatedFriend = _friends[index].copyWith(isBlocked: targetStatus);
        _friends[index] = updatedFriend;
        _filterFriends();
      } else {
        updatedFriend = friend.copyWith(isBlocked: targetStatus);
      }
    });

    bool success = await _authService.blockFriend(friend.id, targetStatus);
    if (success) {
      await _authService.saveFriendSnapshot(updatedFriend);
      if (friend.linkedUserId != null && friend.linkedUserId!.isNotEmpty) {
        try {
          await AuthService().dio.post(
            '/safety/blocks/${friend.linkedUserId}',
            data: {'blocked': targetStatus},
          );
        } catch (_) {}
      }
    }

    if (!success) {
      // Revert UI on failure
      setState(() {
        final index = _friends.indexWhere((f) => f.id == friend.id);
        if (index != -1) {
          _friends[index] = friend.copyWith(isBlocked: currentStatus);
          _filterFriends();
        }
      });
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(l10n.failedToUpdateBlock)));
      }
    } else {
      // _loadFriends(triggeredBy: "toggleBlockSuccess");
    }
  }

  Future<void> _deleteFriend(String friendId) async {
    final l10n = AppLocalizations.of(context);
    bool success = await _authService.deleteFriend(friendId);
    if (success) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n?.friendDeletedSuccess ?? "친구가 성공적으로 삭제되었습니다."),
          ),
        );
        _loadFriends(triggeredBy: "deleteFriendSuccess");
      }
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n?.failedToDeleteFriend ?? "친구 삭제에 실패했습니다."),
          ),
        );
      }
    }
  }

  void _showDeleteConfirmation(BuildContext context, Friend friend) {
    final l10n = AppLocalizations.of(context);

    showDialog(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          title: Text(l10n?.deleteFriend ?? "친구 삭제"),
          content: Text(
            l10n?.deleteFriendConfirmation(friend.nickname) ??
                "${friend.nickname}님을 친구 목록에서 삭제하시겠습니까?",
          ),
          actions: <Widget>[
            TextButton(
              child: Text(l10n?.cancel ?? "취소"),
              onPressed: () => Navigator.of(context).pop(),
            ),
            TextButton(
              child: Text(
                l10n?.delete ?? "삭제",
                style: const TextStyle(color: Colors.red),
              ),
              onPressed: () {
                Navigator.of(context).pop();
                _deleteFriend(friend.id);
              },
            ),
          ],
        );
      },
    );
  }

  Future<void> _startVideoCall(Friend friend, {bool audioOnly = false}) async {
    if (!_canContactFriend(friend)) return;
    if (!await VideoCallService().ensureCallPermissions(
      context,
      audioOnly: audioOnly,
    )) {
      return;
    }
    if (!mounted) return;
    final String? currentUserId = Provider.of<AuthProvider>(
      context,
      listen: false,
    ).userProfile?.id;

    if (currentUserId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('User ID not found.')),
      );
      return;
    }

    // 1:1 통화를 위한 고유한 룸 이름 생성 (정렬된 ID 조합)
    final ids = [currentUserId, friend.linkedUserId!];
    ids.sort();
    final roomName = 'call_${ids[0]}_${ids[1]}';

    // 로딩 표시
    bool loadingDialogOpen = true;
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => const Center(child: CircularProgressIndicator()),
    );

    try {
      final videoCallService = VideoCallService();
      final friendUserId = friend.linkedUserId!;

      // 1. 상대방에게 초대 알림 발송
      final inviteSuccess = await videoCallService.sendInvite(
        friendUserId,
        roomName,
        audioOnly: audioOnly,
      );
      if (!inviteSuccess) {
        if (kDebugMode) {
          debugPrint('Warning: Failed to send video call invite notification.');
        }
        if (!mounted) return;
        if (loadingDialogOpen) {
          loadingDialogOpen = false;
          Navigator.of(context).pop();
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'callInviteFailed'))),
        );
        return;
      }

      // 2. 백엔드로부터 본인의 접속 토큰 획득
      final token = await videoCallService.getLiveKitToken(
        roomName,
        currentUserId, // 참가자 식별자로 본인의 ID 사용
      );

      if (!mounted) return;
      if (loadingDialogOpen) {
        loadingDialogOpen = false;
        Navigator.of(context).pop(); // 로딩 닫기
      }

      if (token != null) {
        Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute(
            settings: const RouteSettings(name: '/video_call'),
            builder: (context) => VideoCallScreen(
              roomName: roomName,
              participantIdentity: currentUserId,
              token: token,
              targetUserId: friendUserId,
              callerName: friend.linkedUserNickname ?? friend.nickname,
              audioOnly: audioOnly,
            ),
          ),
        );
      } else {
        unawaited(videoCallService.endCall(roomName, peerUserId: friendUserId));
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'callTokenFailed'))),
        );
      }
    } catch (e) {
      if (!mounted) return;
      if (loadingDialogOpen) {
        loadingDialogOpen = false;
        Navigator.of(context).pop(); // 로딩 닫기
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error starting video call: $e')),
      );
    }
  }

  bool _isRegisteredFriend(Friend friend) => _friendIsRegistered(friend);

  void _sortFriendsList(List<Friend> friends) {
    sortFriendsForDisplay(
      friends,
      fallbackName: AppLocalizations.of(context)?.unknown ?? 'Unknown',
    );
  }

  bool _canContactFriend(Friend friend) {
    if (!_isRegisteredFriend(friend)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(FriendAvailabilityLabels.unavailable(context))),
      );
      return false;
    }
    if (friend.isBlocked) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(safetyLabel(context, 'blocked'))),
      );
      return false;
    }
    return true;
  }

  Future<void> _inviteUnregisteredFriend(Friend friend) async {
    final currentUserId = Provider.of<AuthProvider>(
      context,
      listen: false,
    ).userProfile?.userId;
    await showInviteForFriend(
      context,
      friend: friend,
      userId: currentUserId,
    );
  }

  Future<void> _startChatWithFriend(Friend friend) async {
    if (!_canContactFriend(friend)) return;
    // Get current user ID
    final String? currentUserId = Provider.of<AuthProvider>(
      context,
      listen: false,
    ).userProfile?.id;
    if (currentUserId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('User ID not found. Cannot start chat.')),
      );
      return;
    }

    // Determine friend's user ID
    final String friendUserId =
        friend.linkedUserId!; // Prefer linked ID

    // Show loading indicator
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (BuildContext context) {
        return const Center(child: CircularProgressIndicator());
      },
    );

    try {
      // Create or get the chatroom
      final chatroom = await _authService.createOrGetChatroom(
        [currentUserId, friendUserId],
        null, // Use default name generation on backend for 1:1
      );

      if (!mounted) return;
      Navigator.of(context).pop(); // Dismiss loading indicator

      if (chatroom != null) {
        if (widget.onSelectChatroom != null) {
          widget.onSelectChatroom!(chatroom);
        } else {
          Navigator.of(context).push(
            MaterialPageRoute(
              settings: RouteSettings(name: ChatScreen.routeName(chatroom.id)),
              builder: (context) => ChatScreen(
                chatroomId: chatroom.id,
                chatroomName:
                    chatroom.name ?? 'Chat', // Use returned name or default
                participants: chatroom.participants, // Pass participants
              ),
            ),
          );
        }
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to create or get chatroom.')),
        );
      }
    } catch (e) {
      if (mounted) {
        Navigator.of(context).pop(); // Dismiss loading indicator on error
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error starting chat: ${e.toString()}')),
        );
      }
      if (kDebugMode) {
        debugPrint('Error creating/getting chatroom: $e');
      }
    }
  }

  Widget _buildUserProfileSection(BuildContext context) {
    // Correctly access userProfile using Provider within the build method context
    final userProfile = Provider.of<AuthProvider>(context).userProfile;

    if (userProfile == null) {
      return const SizedBox.shrink(); // Or a placeholder
    }

    // Access authService instance from the state class
    final String? fullImageUrl = userProfile.profileImageUrl != null
        ? AppConfig.resolveUrl(userProfile.profileImageUrl!)
        : null;

    return Column(
      children: [
        ListTile(
          leading: FlatAvatar(
            backgroundImage: fullImageUrl != null
                ? NetworkImage(fullImageUrl)
                : null,
            child: fullImageUrl == null ? const Icon(Icons.person) : null,
          ),
          title: Text(
            userProfile.nickname,
            style: const TextStyle(fontWeight: FontWeight.bold),
          ),
          subtitle: Text(userProfile.statusMessage ?? 'No status message'),
          onTap: () {
            Navigator.of(context).push(
              MaterialPageRoute(builder: (context) => const ProfileScreen()),
            );
          },
        ),
        const Divider(height: 1, indent: 16, endIndent: 16),
      ],
    );
  }

  Widget _buildFriendListContent() {
    // null 체크를 추가하여 AppLocalizations이 null인 경우 대체 텍스트 사용
    final l10n = AppLocalizations.of(context);

    // Use _filteredFriends list which is updated by search
    final isSearchActive = _searchController.text.isNotEmpty;
    final friendsToDisplay = isSearchActive ? _filteredFriends : _friends;

    if (_isLoading) {
      return SliverFillRemaining(
        hasScrollBody: false,
        child: const SizedBox(
          height: 200,
          child: Center(child: CircularProgressIndicator()),
        ),
      );
    }
    if (friendsToDisplay.isEmpty && !isSearchActive) {
      final currentUserId = context.read<AuthProvider>().userProfile?.userId;
      return SliverFillRemaining(
        hasScrollBody: false,
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.group_add_outlined, size: 48, color: Colors.grey),
                const SizedBox(height: 12),
                Text(
                  l10n?.noFriendsYet ?? "아직 친구가 없습니다. 친구를 추가해보세요!",
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                InviteEmptyStateActions(
                  userId: currentUserId,
                  onTryPracticeBot: () => openPracticeBotFromEmptyState(
                    context,
                    onSelectChatroom: widget.onSelectChatroom,
                  ),
                  onAddFriend: () async {
                    final added = await Navigator.of(context).push<bool>(
                      MaterialPageRoute(
                        builder: (_) => const AddFriendScreen(),
                      ),
                    );
                    if (added == true && mounted) {
                      _loadFriends(triggeredBy: 'emptyStateAddFriend');
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      );
    }
    if (friendsToDisplay.isEmpty && isSearchActive) {
      return SliverFillRemaining(
        hasScrollBody: false,
        child: SizedBox(
          height: 200,
          child: Center(
            child: Text(
              l10n?.noFriendsFoundForSearch ?? "검색과 일치하는 친구를 찾을 수 없습니다",
            ),
          ),
        ),
      );
    }

    // Refined calculation for the end index of the favorites section
    int favoriteEndIndex;
    final int firstNonFavoriteIndex = friendsToDisplay.indexWhere(
      (f) => !f.isFavorite,
    );

    if (firstNonFavoriteIndex == -1) {
      // No non-favorites found: all are favorites, or the list is empty.
      favoriteEndIndex = friendsToDisplay.length;
    } else {
      // The index of the first non-favorite marks the end of the favorites section.
      favoriteEndIndex = firstNonFavoriteIndex;
    }

    final bool hasFavorites = favoriteEndIndex > 0;
    final bool hasRegularFriends = favoriteEndIndex < friendsToDisplay.length;

    // Calculate total item count including headers
    int totalItemCount = friendsToDisplay.length;
    if (hasFavorites) totalItemCount++;
    if (hasRegularFriends) totalItemCount++;

    return SliverList(
      delegate: SliverChildBuilderDelegate((context, index) {
        // Determine if the current item is a header or a friend item
        if (hasFavorites && index == 0) {
          // Favorite Header
          return Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 2),
            child: Text(
              l10n?.favoritesHeader ?? "즐겨찾기",
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          );
        } else if (hasRegularFriends &&
            index == (hasFavorites ? favoriteEndIndex + 1 : 0)) {
          // Friend Header (adjust index based on whether favorite header exists)
          return Padding(
            padding: EdgeInsets.fromLTRB(16, hasFavorites ? 10.0 : 8.0, 16, 2),
            child: Text(
              l10n?.friendsHeader ?? "친구",
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          );
        } else {
          // Friend Item
          int friendIndex = index;
          if (hasFavorites) friendIndex--; // Adjust index for favorite header
          if (hasRegularFriends &&
              index > (hasFavorites ? favoriteEndIndex + 1 : 0)) {
            friendIndex--; // Adjust index for friend header
          }

          // Safeguard check
          if (friendIndex < 0 || friendIndex >= friendsToDisplay.length) {
            return const SizedBox.shrink();
          }

          final friend = friendsToDisplay[friendIndex];
          final String? imageUrl =
              (friend.linkedUserProfileImageUrl?.isNotEmpty == true)
                  ? friend.linkedUserProfileImageUrl
                  : (friend.profileImageUrl?.isNotEmpty == true
                      ? friend.profileImageUrl
                      : null);
          final String? fullImageUrl = imageUrl != null
              ? AppConfig.resolveUrl(imageUrl)
              : null;
          final String displayName =
              friend.linkedUserNickname?.isNotEmpty == true
              ? friend.linkedUserNickname!
              : (friend.nickname.isNotEmpty
                    ? friend.nickname
                    : (AppLocalizations.of(context)?.unknown ?? 'Unknown'));

          return ListTile(
            leading: SizedBox.square(
              dimension: 44,
              child: InkWell(
                onTap: () {
                  FocusManager.instance.primaryFocus?.unfocus();
                  _showFriendDetailsModal(context, friend);
                },
                child: Center(
                  child: FlatAvatar(
                    backgroundImage: fullImageUrl != null
                        ? NetworkImage(fullImageUrl)
                        : null,
                    child: fullImageUrl == null
                        ? const Icon(Icons.person)
                        : null,
                  ),
                ),
              ),
            ),
            title: Text(displayName),
            subtitle: Text(
              friend.isBlocked
                  ? safetyLabel(context, 'block')
                  : (!_isRegisteredFriend(friend)
                      ? FriendAvailabilityLabels.unavailable(context)
                      : friend.linkedUserStatusMessage ??
                          friend.statusMessage ??
                          ''),
            ),
            onTap: () {
              FocusManager.instance.primaryFocus?.unfocus();
              if (!_isRegisteredFriend(friend)) {
                _inviteUnregisteredFriend(friend);
              } else if (friend.isBlocked) {
                _showFriendDetailsModal(context, friend);
              } else {
                _startChatWithFriend(friend);
              }
            },
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (!_isRegisteredFriend(friend))
                  IconButton(
                    tooltip: FeatureLabels.text(context, 'inviteViaSms'),
                    icon: Icon(
                      Icons.sms_outlined,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                    onPressed: () {
                      FocusManager.instance.primaryFocus?.unfocus();
                      _inviteUnregisteredFriend(friend);
                    },
                  ),
                IconButton(
                  tooltip: AppLocalizations.of(context)?.favorite ?? '즐겨찾기',
                  isSelected: friend.isFavorite,
                  icon: const Icon(Icons.star_border),
                  selectedIcon: const Icon(Icons.star, color: Colors.amber),
                  onPressed: _pendingFavoriteIds.contains(friend.id)
                      ? null
                      : () => _toggleFavorite(friend),
                ),
              ],
            ),
          );
        }
      }, childCount: totalItemCount),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusManager.instance.primaryFocus?.unfocus(),
        child: Column(
          children: [
            _buildUserProfileSection(context),
            Expanded(child: _buildScrollableFriendList()),
          ],
        ),
      ),
    );
  }

  // Scrollable friend list with search bar
  Widget _buildScrollableFriendList() {
    return RefreshIndicator(
      onRefresh: () => _loadFriends(triggeredBy: "pullToRefresh"),
      child: CustomScrollView(
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(child: _buildSearchBar()),
          _buildFriendListContent(),
        ],
      ),
    );
  }

  // Search bar widget
  Widget _buildSearchBar() {
    return FlatSearchBar(
      controller: _searchController,
      hintText: AppLocalizations.of(context)?.searchFriends ?? 'Search friends...',
    );
  }
}
