import 'dart:async';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:provider/provider.dart'; // To get current user ID
// To get current user ID
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/chatroom.dart'; // Import Chatroom model
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/screens/call/video_call_screen.dart';
import 'package:lidytalk/screens/chat/chat_screen.dart'; // Import ChatScreen
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
import 'package:lidytalk/l10n/app_localizations.dart';

class FriendProfileScreen extends StatefulWidget {
  final Friend friend;

  const FriendProfileScreen({super.key, required this.friend});

  @override
  State<FriendProfileScreen> createState() => _FriendProfileScreenState();
}

class _FriendProfileScreenState extends State<FriendProfileScreen> {
  late bool _isFavorite;
  bool _isLoadingFavorite =
      false; // To handle loading state for favorite toggle

  @override
  void initState() {
    super.initState();
    // Initialize _isFavorite based on the friend's initial state
    _isFavorite =
        widget.friend.isFavorite; // Assuming Friend model has isFavorite
  }

  // Method to handle starting a chat
  Future<void> _startChat() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final currentUserId = authProvider.userProfile?.id;
    final friendUserId = widget.friend.linkedUserId; // Access friend via widget

    if (currentUserId == null || friendUserId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not identify users for chat.')),
      );
      return;
    }

    // Show loading indicator for chat creation
    bool loadingDialogOpen = true;
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => const Center(child: CircularProgressIndicator()),
    );

    try {
      final authService = AuthService(); // Instantiate service
      final Chatroom? chatroom = await authService.createOrGetChatroom(
        [currentUserId, friendUserId],
        null, // Pass null for name in 1:1 chat
      );

      if (!mounted) return;
      if (loadingDialogOpen) {
        loadingDialogOpen = false;
        Navigator.of(context).pop(); // Close chat loading dialog
      }

      if (chatroom != null) {
        final String chatroomId = chatroom.id;
        final String chatName =
            widget.friend.linkedUserNickname?.isNotEmpty == true
            ? widget.friend.linkedUserNickname!
            : (widget.friend.nickname.isNotEmpty
                  ? widget.friend.nickname
                  : 'Unknown');

        Navigator.push(
          context,
          MaterialPageRoute(
            settings: RouteSettings(name: ChatScreen.routeName(chatroomId)),
            builder: (context) => ChatScreen(
              chatroomId: chatroomId,
              chatroomName: chatName,
              participants: chatroom.participants,
            ),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to create or get chatroom.')),
        );
      }
    } catch (e) {
      if (!mounted) return;
      if (loadingDialogOpen) {
        loadingDialogOpen = false;
        Navigator.of(context).pop(); // Close chat loading dialog on error
      }
      debugPrint("Error starting chat: $e");
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error starting chat: ${e.toString()}')),
      );
    }
  }

  // Method to handle toggling favorite status
  Future<void> _toggleFavorite() async {
    if (_isLoadingFavorite) return; // Prevent multiple simultaneous requests

    setState(() {
      _isLoadingFavorite = true;
    });

    try {
      final authService = AuthService(); // Instantiate service
      // Call the API method, passing the OPPOSITE of the current state
      final success = await authService.toggleFavoriteFriend(
        widget.friend.id,
        !_isFavorite,
      );

      if (success && mounted) {
        setState(() {
          _isFavorite = !_isFavorite; // Toggle the local state
        });
        await authService.saveFriendSnapshot(
          widget.friend.copyWith(isFavorite: _isFavorite),
        );
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              _isFavorite ? 'Added to favorites' : 'Removed from favorites',
            ),
          ),
        );
      } else if (mounted) {
        // Handle API call failure
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update favorite status.')),
        );
      }
    } catch (e) {
      debugPrint("Error toggling favorite: $e");
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Error: ${e.toString()}')));
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoadingFavorite = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final String? imageUrl =
        (widget.friend.linkedUserProfileImageUrl?.isNotEmpty == true)
            ? widget.friend.linkedUserProfileImageUrl
            : (widget.friend.profileImageUrl?.isNotEmpty == true
                ? widget.friend.profileImageUrl
                : null);
    final String? fullImageUrl = imageUrl != null
        ? AppConfig.resolveUrl(imageUrl)
        : null;

    // Determine the name to display
    final String displayName =
        widget.friend.linkedUserNickname?.isNotEmpty == true
        ? widget.friend.linkedUserNickname!
        : (widget.friend.nickname.isNotEmpty
              ? widget.friend.nickname
              : 'Unknown');

    return Scaffold(
      appBar: AppBar(
        title: Text(displayName),
        actions: [
          // Favorite Button
          _isLoadingFavorite
              ? const Padding(
                  padding: EdgeInsets.only(right: 16.0),
                  child: SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                )
              : IconButton(
                  icon: Icon(
                    _isFavorite ? Icons.star : Icons.star_border,
                    color: _isFavorite ? Colors.yellow.shade700 : null,
                  ),
                  tooltip: _isFavorite
                      ? 'Remove from favorites'
                      : 'Add to favorites',
                  onPressed: _toggleFavorite,
                ),
          // Add Delete Button
          IconButton(
            icon: const Icon(Icons.delete_outline),
            tooltip: 'Delete Friend',
            onPressed: _deleteFriend, // Call delete method
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Center(
          // Center content horizontally
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // Profile Image
              FlatAvatar(
                radius: 80,
                backgroundImage: fullImageUrl != null
                    ? NetworkImage(fullImageUrl)
                    : null,
                child: fullImageUrl == null
                    ? const Icon(Icons.person, size: 80)
                    : null,
              ),
              const SizedBox(height: 24),

              // Name/Nickname
              // Name/Nickname
              SelectableText(
                displayName,
                style: Theme.of(context).textTheme.headlineSmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),

              // Status Message
              SelectableText(
                widget.friend.linkedUserStatusMessage ??
                    widget.friend.statusMessage ??
                    '',
                style: Theme.of(context).textTheme.titleMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              const Divider(),
              const SizedBox(height: 16),

              // Phone Numbers (if available in Friend model - currently mapped from 'name')
              // If the Friend model's 'nickname' or 'name' actually holds phone, adjust here.
              // Assuming 'phones' field might exist in the future or is needed.
              // For now, let's display the 'name' field which currently holds the API 'name'.
              ListTile(
                leading: const Icon(
                  Icons.contact_phone_outlined,
                ), // Or use a different icon
                title: const Text('Original Name'),
                subtitle: SelectableText(
                  widget.friend.name ?? 'N/A', // Access via widget
                ),
              ),

              // TODO: Add more details if available in the Friend model or API response
              // e.g., Email, etc.
              const SizedBox(height: 24),
              // Action Button: Chat & Calls (or Invite for unregistered contacts)
              if (widget.friend.linkedUserId?.isNotEmpty == true)
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  alignment: WrapAlignment.center,
                  children: [
                    ElevatedButton.icon(
                      icon: const Icon(Icons.chat_bubble_outline),
                      label: Text(AppLocalizations.of(context)?.startChat ?? 'Chat'),
                      onPressed: _startChat,
                    ),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.call_outlined),
                      label: Text(FeatureLabels.text(context, 'voiceCall')),
                      onPressed: () => _startCall(audioOnly: true),
                    ),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.videocam_outlined),
                      label: Text(AppLocalizations.of(context)?.videoCall ?? 'Video Call'),
                      onPressed: () => _startCall(audioOnly: false),
                    ),
                  ],
                )
              else
                FilledButton.icon(
                  icon: const Icon(Icons.sms_outlined),
                  label: Text(FeatureLabels.text(context, 'inviteViaSms')),
                  onPressed: () {
                    final currentUserId = Provider.of<AuthProvider>(
                      context,
                      listen: false,
                    ).userProfile?.userId;
                    showInviteForFriend(
                      context,
                      friend: widget.friend,
                      userId: currentUserId,
                    );
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  bool _isStartingCall = false;

  Future<void> _startCall({required bool audioOnly}) async {
    if (_isStartingCall || widget.friend.isBlocked) return;
    if (!await VideoCallService().ensureCallPermissions(
      context,
      audioOnly: audioOnly,
    )) {
      return;
    }
    if (!mounted) return;
    final currentUserId = Provider.of<AuthProvider>(context, listen: false).userProfile?.id;
    final friendUserId = widget.friend.linkedUserId;
    if (currentUserId == null || friendUserId == null) return;
    _isStartingCall = true;
    try {
      final ids = [currentUserId, friendUserId]..sort();
      final roomName = 'call_${ids[0]}_${ids[1]}';
      final callService = VideoCallService();
      final invited = await callService.sendInvite(
        friendUserId,
        roomName,
        audioOnly: audioOnly,
      );
      if (!mounted) return;
      if (!invited) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'callInviteFailed'))),
        );
        return;
      }
      final token = await callService.getLiveKitToken(roomName, currentUserId);
      if (!mounted) return;
      if (token == null) {
        unawaited(callService.endCall(roomName, peerUserId: friendUserId));
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'callTokenFailed'))),
        );
        return;
      }
      Navigator.of(context, rootNavigator: true).push(
        MaterialPageRoute(
          settings: const RouteSettings(name: '/video_call'),
          builder: (_) => VideoCallScreen(
            roomName: roomName,
            participantIdentity: currentUserId,
            token: token,
            targetUserId: friendUserId,
            callerName: widget.friend.linkedUserNickname ?? widget.friend.nickname,
            audioOnly: audioOnly,
          ),
        ),
      );
    } finally {
      _isStartingCall = false;
    }
  }

  // Method to handle deleting the friend
  Future<void> _deleteFriend() async {
    final bool? confirm = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Delete Friend'),
        content: Text(
          'Are you sure you want to delete ${widget.friend.nickname}?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Delete', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );

    if (confirm == true && mounted) {
      // Show loading indicator maybe?
      try {
        final authService = AuthService();
        final success = await authService.deleteFriend(widget.friend.id);

        if (success && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Friend deleted successfully.')),
          );
          // Pop the screen after successful deletion
          Navigator.of(context).pop();
        } else if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Failed to delete friend.')),
          );
        }
      } catch (e) {
        debugPrint("Error deleting friend: $e");
        if (mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text('Error: ${e.toString()}')));
        }
      }
    }
  }
}
