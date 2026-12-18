import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/models/chatroom.dart'; // Import ChatroomParticipant
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/widgets/top_banner_ad.dart';

class InviteFriendsScreen extends StatefulWidget {
  final String chatroomId;
  final List<ChatroomParticipant> participants; // Chatroom participants

  const InviteFriendsScreen({
    super.key,
    required this.chatroomId,
    required this.participants,
  });

  @override
  State<InviteFriendsScreen> createState() => _InviteFriendsScreenState();
}

class _InviteFriendsScreenState extends State<InviteFriendsScreen> {
  final AuthService _authService = AuthService();
  final ChatService _chatService = ChatService();
  final TextEditingController _searchController = TextEditingController();

  List<Friend> _allFriends = [];
  List<Friend> _filteredFriends = []; // Friends available to invite
  final Set<String> _selectedFriendUserIds =
      {}; // Store linkedUserIds of selected friends
  bool _isLoading = true;
  bool _isInviting = false;
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_onSearchChanged);
    _loadFriends();
  }

  @override
  void dispose() {
    _searchController.removeListener(_onSearchChanged);
    _searchController.dispose();
    super.dispose();
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text;
      _filterFriendsList();
    });
  }

  Future<void> _loadFriends() async {
    if (!mounted) return;
    setState(() => _isLoading = true);
    try {
      final friendsList = await _authService.getFriends();
      if (mounted) {
        setState(() {
          // Filter out friends who don't have a linked user ID, are blocked, or are already participants
          _allFriends =
              friendsList
                  .where(
                    (friend) =>
                        friend.linkedUserId != null &&
                        !friend.isBlocked &&
                        !widget.participants
                            .map((p) => p.userId)
                            .contains(friend.linkedUserId!),
                  )
                  .toList();
          _isLoading = false;
          _filterFriendsList(); // Apply initial filter (which might be empty search)
        });
      }
    } catch (e) {
      debugPrint("Error loading friends for invite: $e");
      if (mounted) {
        setState(() => _isLoading = false);
        final l10n = AppLocalizations.of(context)!;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.failedToLoadFriends(e.toString()))),
        );
      }
    }
  }

  void _filterFriendsList() {
    List<Friend> potentiallyInvitable = List.from(_allFriends);

    if (_searchQuery.isEmpty) {
      _filteredFriends = potentiallyInvitable;
    } else {
      final queryLower = _searchQuery.toLowerCase();
      _filteredFriends =
          potentiallyInvitable.where((friend) {
            final nicknameLower = friend.nickname.toLowerCase();
            final linkedNicknameLower =
                friend.linkedUserNickname?.toLowerCase() ?? '';
            // Ensure linkedUserId is not null before checking contains
            return friend.linkedUserId != null &&
                (nicknameLower.contains(queryLower) ||
                    linkedNicknameLower.contains(queryLower));
          }).toList();
    }
    // Ensure selected friends remain visible even if they don't match the current search query,
    // but only if they were originally invitable.
    // This part can be complex; for simplicity, we'll just filter based on search for now.
  }

  void _toggleSelection(String friendUserId) {
    setState(() {
      if (_selectedFriendUserIds.contains(friendUserId)) {
        _selectedFriendUserIds.remove(friendUserId);
      } else {
        _selectedFriendUserIds.add(friendUserId);
      }
    });
  }

  Future<void> _handleInvite() async {
    final l10n = AppLocalizations.of(context)!;

    if (_selectedFriendUserIds.isEmpty || _isInviting) {
      return;
    }
    setState(() => _isInviting = true);

    try {
      bool success = await _chatService.inviteUsersToChatroom(
        widget.chatroomId,
        _selectedFriendUserIds.toList(),
      );

      if (mounted) {
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(l10n.inviteFriendsSuccess)),
          );
          Navigator.of(context).pop(true); // Indicate success
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(l10n.failedToInviteFriends)),
          );
        }
      }
    } catch (e) {
      debugPrint("Error inviting friends: $e");
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${l10n.error}: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isInviting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context)!.inviteFriends),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8.0, top: 8.0, bottom: 8.0),
            child: FilledButton(
              onPressed: (_selectedFriendUserIds.isEmpty || _isInviting)
                  ? null
                  : _handleInvite,
              child: _isInviting
                  ? SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(
                          colors.onPrimary,
                        ),
                      ),
                    )
                  : Text(
                      '${AppLocalizations.of(context)!.inviteFriends} (${_selectedFriendUserIds.length})',
                    ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            const TopBannerAd(),
            Expanded(
              child: Column(
                children: [
                  // Current Participants
                  Padding(
                    padding: const EdgeInsets.all(8.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppLocalizations.of(context)!.currentParticipants,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        // Display the list of existing participants
                        Wrap(
                          spacing: 8.0,
                          children: widget.participants.map((p) {
                            final displayName = p.user.nickname.isNotEmpty
                                ? p.user.nickname
                                : (p.user.name ?? 'Unknown');
                            return Chip(label: Text(displayName));
                          }).toList(),
                        ),
                      ],
                    ),
                  ),
                  // Search Bar
                  Padding(
                    padding: const EdgeInsets.all(8.0),
                    child: TextField(
                      controller: _searchController,
                      decoration: InputDecoration(
                        hintText: AppLocalizations.of(context)!.searchFriends,
                        prefixIcon: const Icon(Icons.search),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                          borderSide: BorderSide.none,
                        ),
                        filled: true,
                        fillColor: colors.surfaceContainerHighest,
                        suffixIcon: _searchQuery.isNotEmpty
                            ? IconButton(
                                icon: const Icon(Icons.clear),
                                onPressed: () => _searchController.clear(),
                              )
                            : null,
                      ),
                    ),
                  ),
                  // Friends List
                  Expanded(
                    child:
                        _isLoading
                            ? const Center(child: CircularProgressIndicator())
                            : _filteredFriends.isEmpty
                            ? Center(
                              child: Text(
                                _searchQuery.isEmpty
                                    ? AppLocalizations.of(context)!.noFriendsToInvite
                                    : AppLocalizations.of(context)!.noFriendsFoundForSearch,
                              ),
                            )
                            : ListView.builder(
                              itemCount: _filteredFriends.length,
                              itemBuilder: (context, index) {
                                final friend = _filteredFriends[index];
                                // Use linkedUserId which is guaranteed non-null here due to filtering
                                final friendUserId = friend.linkedUserId!;
                                final bool isSelected = _selectedFriendUserIds.contains(
                                  friendUserId,
                                );

                                // Determine display name and image URL
                                final String displayName =
                                    friend.linkedUserNickname?.isNotEmpty == true
                                        ? friend.linkedUserNickname!
                                        : (friend.nickname.isNotEmpty
                                            ? friend.nickname
                                            : 'Unknown');
                                final String? imageUrl =
                                    (friend.linkedUserProfileImageUrl?.isNotEmpty == true)
                                        ? friend.linkedUserProfileImageUrl
                                        : (friend.profileImageUrl?.isNotEmpty == true
                                            ? friend.profileImageUrl
                                            : null);
                                final String? fullImageUrl = imageUrl != null
                                    ? AppConfig.resolveUrl(imageUrl)
                                    : null;

                                return ListTile(
                                  leading: FlatAvatar(
                                    backgroundImage:
                                        fullImageUrl != null
                                            ? NetworkImage(fullImageUrl)
                                            : null,
                                    child:
                                        fullImageUrl == null
                                            ? Text(
                                              displayName.isNotEmpty
                                                  ? displayName[0].toUpperCase()
                                                  : '?',
                                            )
                                            : null,
                                  ),
                                  title: Text(displayName),
                                  trailing: Checkbox(
                                    value: isSelected,
                                    onChanged: (bool? value) {
                                      _toggleSelection(friendUserId);
                                    },
                                  ),
                                  onTap: () {
                                    _toggleSelection(friendUserId);
                                  },
                                );
                              },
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
