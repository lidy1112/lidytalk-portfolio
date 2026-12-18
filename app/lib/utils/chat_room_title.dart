import 'additional_language_labels.dart';
import 'package:lidytalk/models/chatroom.dart';

String chatRoomTitle({
  required List<ChatroomParticipant> participants,
  required String? currentUserId,
  String? name,
  String languageCode = 'en',
}) {
  final fallback =
      AdditionalLanguageLabels.extraLookup(languageCode, 'chat_fallback') ??
      const {
        'ko': '채팅',
        'vi': 'Trò chuyện',
        'fr': 'Discussion',
        'hi': 'चैट',
        'ar': 'محادثة',
        'de': 'Chat',
      }[languageCode] ??
      'Chat';
  final members = {
    for (final participant in participants) participant.userId: participant,
  }.values.toList();
  final others = members
      .where((member) => member.userId != currentUserId)
      .toList();
  final visibleMembers = others.isEmpty ? members : others;
  String memberName(ChatroomParticipant member) {
    final user = member.user;
    return [user.nickname, user.name, user.userId]
            .whereType<String>()
            .where((value) => value.trim().isNotEmpty)
            .map((value) => value.trim())
            .firstOrNull ??
        fallback;
  }

  if (members.length <= 2) {
    return visibleMembers.firstOrNull == null
        ? fallback
        : memberName(visibleMembers.first);
  }

  final customName = name?.trim() ?? '';
  final generatedDate = RegExp(r'^\d{8}\s+\d{4}$').hasMatch(customName);
  if (customName.isNotEmpty && !generatedDate) return customName;

  final names = visibleMembers.take(2).map(memberName).join(', ');
  final remaining = visibleMembers.length - 2;
  if (remaining <= 0) return names;
  final additional = AdditionalLanguageLabels.lookup(
    languageCode,
    'group_remaining',
    args: {'names': names, 'count': remaining},
  );
  if (additional != null) return additional;
  return switch (languageCode) {
    'ko' => '$names 외 $remaining명',
    'ja' => '$names、他$remaining人',
    'zh' => '$names，另$remaining人',
    'id' => '$names dan $remaining lainnya',
    'pt' => '$names e mais $remaining',
    'es' => '$names y $remaining más',
    'th' => '$names และอีก $remaining คน',
    'fil' => '$names at $remaining pa',
    _ => '$names +$remaining',
  };
}
