import 'chat_message.dart';

/// Supports both the sync API envelope and the legacy list response.
List<ChatMessage> parseChatMessageResponse(dynamic data) {
  final dynamic items = data is Map ? data['updated'] : data;
  if (items is! List) {
    throw const FormatException('Invalid chat message response');
  }
  return items.map((item) {
    if (item is! Map<String, dynamic>) {
      throw const FormatException('Invalid chat message item');
    }
    return ChatMessage.fromJson(item);
  }).toList();
}
