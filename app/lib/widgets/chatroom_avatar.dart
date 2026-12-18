import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';

class ChatroomAvatar extends StatelessWidget {
  final List<ChatroomParticipant> participants;
  final String? currentUserId;
  final double size;

  const ChatroomAvatar({
    super.key,
    required this.participants,
    required this.currentUserId,
    this.size = 44,
  });

  @override
  Widget build(BuildContext context) {
    final others = participants
        .where((p) => p.userId != currentUserId)
        .map((p) => p.user)
        .toList();
    final members = others.isNotEmpty
        ? others
        : participants.map((p) => p.user).toList();

    if (members.length <= 1) {
      return _singleAvatar(context, members.firstOrNull, size / 2);
    }

    final tiles = members.take(4).toList();
    final tileSize = (size - 2) / 2;
    return SizedBox(
      width: size,
      height: size,
      child: Wrap(
        spacing: 2,
        runSpacing: 2,
        children: [
          for (final user in tiles) _singleAvatar(context, user, tileSize / 2),
        ],
      ),
    );
  }

  Widget _singleAvatar(BuildContext context, UserProfile? user, double radius) {
    final rawUrl = user?.profileImageUrl;
    final resolved =
        rawUrl != null && rawUrl.isNotEmpty ? AppConfig.resolveUrl(rawUrl) : null;
    final name = (user?.nickname.isNotEmpty == true
            ? user!.nickname
            : user?.name ?? '')
        .trim();
    final initial = name.isNotEmpty ? name.substring(0, 1).toUpperCase() : '?';

    if (resolved != null) {
      return FlatAvatar(
        radius: radius,
        child: CachedNetworkImage(
          imageUrl: resolved,
          width: radius * 2,
          height: radius * 2,
          fit: BoxFit.cover,
          fadeInDuration: Duration.zero,
          fadeOutDuration: Duration.zero,
          errorWidget: (_, _, _) => Text(
            initial,
            style: TextStyle(fontSize: radius * 0.8, fontWeight: FontWeight.bold),
          ),
        ),
      );
    }

    return FlatAvatar(
      radius: radius,
      child: name.isEmpty
          ? Icon(Icons.person, size: radius * 1.1)
          : Text(
              initial,
              style: TextStyle(fontSize: radius * 0.85, fontWeight: FontWeight.bold),
            ),
    );
  }
}
