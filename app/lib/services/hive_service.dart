import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:hive_ce_flutter/hive_flutter.dart';
import 'package:lidytalk/models/user_profile.dart'; // Adjust path if needed
import 'package:lidytalk/models/chat_message.dart'; // Import ChatMessage model
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/chatroom.dart';

typedef MessageDraft = ({String text, String? replyId});

class HiveService {
  String _draftKey(String user, String room) => 'draft:$user:$room';

  MessageDraft? draft(String user, String room) {
    final raw = Hive.box<String>(_syncBoxName).get(_draftKey(user, room));
    if (raw == null) return null;
    final data = jsonDecode(raw) as List;
    return (text: data[0] as String, replyId: data[1] as String?);
  }

  Listenable watchDraft(String user, String room) =>
      Hive.box<String>(_syncBoxName).listenable(keys: [_draftKey(user, room)]);

  Future<void> saveDraft(String user, String room, String text, String? replyId) async {
    final box = Hive.box<String>(_syncBoxName);
    final key = _draftKey(user, room);
    if (text.isEmpty && replyId == null) {
      if (box.containsKey(key)) await box.delete(key);
    } else {
      final encoded = jsonEncode([text, replyId]);
      if (box.get(key) != encoded) await box.put(key, encoded);
    }
  }

  ChatMessage? cachedReply(String room, String id) =>
      _messagesById(Hive.box<List<dynamic>>(_chatMessagesBoxName).get(room))[id];

  // Box names
  static const String _authBoxName = 'authBox';
  static const String _profileBoxName = 'profileBox';
  static const String _chatMessagesBoxName =
      'chatMessagesBox'; // Box for chat messages
  static const String _friendsBoxName = 'friendsBox';
  static const String _chatroomsBoxName = 'chatroomsBox';
  static const String _syncBoxName = 'syncBox';

  // Keys within boxes
  static const String _accessTokenKey = 'access_token'; // Renamed
  static const String _refreshTokenKey = 'refresh_token'; // Added
  static const String _profileKey = 'user_profile';
  static const String _lastFriendsSyncKey = 'last_friends_sync';
  static const String _lastFcmTokenKey = 'last_fcm_token';

  // Ensure boxes are open before use (call this during app initialization or before first use)
  Future<void> openBoxes() async {
    await Hive.openBox<String>(_authBoxName); // Box for String token
    await Hive.openBox<UserProfile>(
      _profileBoxName,
    ); // Box for UserProfile object
    // Open the chat messages box. It will store Lists of ChatMessages, keyed by roomId (String).
    // Note: ChatMessageAdapter needs to be registered before this runs.
    await Hive.openBox<List<dynamic>>(_chatMessagesBoxName);
    await Hive.openBox<Friend>(_friendsBoxName);
    await Hive.openBox<Chatroom>(_chatroomsBoxName);
    await Hive.openBox<String>(_syncBoxName);
  }

  // --- Sync Timing Management ---

  Future<void> saveLastFriendsSync(DateTime timestamp) async {
    final box = Hive.box<String>(_syncBoxName);
    await box.put(_lastFriendsSyncKey, timestamp.toUtc().toIso8601String());
  }

  Future<DateTime?> getLastFriendsSync() async {
    final box = Hive.box<String>(_syncBoxName);
    final value = box.get(_lastFriendsSyncKey);
    return value != null ? DateTime.parse(value).toUtc() : null;
  }

  // --- Friends Management ---

  Future<void> saveFriends(List<Friend> friends) async {
    final box = Hive.box<Friend>(_friendsBoxName);
    final entries = {for (var f in friends) f.id: f};
    await box.putAll(entries);
  }

  Future<void> replaceFriends(List<Friend> friends) async {
    final box = Hive.box<Friend>(_friendsBoxName);
    final entries = {for (final friend in friends) friend.id: friend};
    final staleKeys = box.keys.where((key) => !entries.containsKey(key)).toList();
    await box.putAll(entries);
    await box.deleteAll(staleKeys);
  }

  Future<List<Friend>> getFriends() async {
    final box = Hive.box<Friend>(_friendsBoxName);
    return box.values.toList();
  }

  // --- Chatrooms Management ---

  Future<void> replaceChatrooms(List<Chatroom> chatrooms) async {
    final box = Hive.box<Chatroom>(_chatroomsBoxName);
    final entries = {for (final room in chatrooms) room.id: room};
    final staleKeys = box.keys.where((key) => !entries.containsKey(key)).toList();
    await box.putAll(entries);
    await box.deleteAll(staleKeys);
  }

  Future<void> removeChatroom(String roomId) async {
    await Hive.box<Chatroom>(_chatroomsBoxName).delete(roomId);
    if (!Hive.isBoxOpen(_profileBoxName)) return;
    final user = await getUserProfile();
    if (user != null) await saveDraft(user.id, roomId, '', null);
  }

  Future<List<Chatroom>> getChatrooms() async {
    final box = Hive.box<Chatroom>(_chatroomsBoxName);
    final rooms = box.values.toList();
    // Sort by last message timestamp descending
    rooms.sort((a, b) {
      final aTs = a.lastMessageTimestamp ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bTs = b.lastMessageTimestamp ?? DateTime.fromMillisecondsSinceEpoch(0);
      return bTs.compareTo(aTs);
    });
    return rooms;
  }

  // --- Token Management ---

  Future<void> saveTokens(String accessToken, String refreshToken) async {
    final box = Hive.box<String>(_authBoxName);
    await box.put(_accessTokenKey, accessToken);
    await box.put(_refreshTokenKey, refreshToken);
  }

  Future<String?> getAccessToken() async {
    final box = Hive.box<String>(_authBoxName);
    return box.get(_accessTokenKey);
  }

  Future<String?> getRefreshToken() async {
    final box = Hive.box<String>(_authBoxName);
    return box.get(_refreshTokenKey);
  }

  Future<void> saveLastFcmToken(String token) async {
    final box = Hive.box<String>(_syncBoxName);
    await box.put(_lastFcmTokenKey, token);
  }

  Future<String?> getLastFcmToken() async {
    final box = Hive.box<String>(_syncBoxName);
    return box.get(_lastFcmTokenKey);
  }

  Future<void> deleteTokens() async {
    final box = Hive.box<String>(_authBoxName);
    await box.delete(_accessTokenKey);
    await box.delete(_refreshTokenKey);
  }

  // --- User Profile Management ---

  Future<void> saveUserProfile(UserProfile profile) async {
    final box = Hive.box<UserProfile>(_profileBoxName);
    await box.put(_profileKey, profile); // Store the whole object
  }

  Future<UserProfile?> getUserProfile() async {
    final box = Hive.box<UserProfile>(_profileBoxName);
    return box.get(_profileKey);
  }

  Future<void> deleteUserProfile() async {
    final box = Hive.box<UserProfile>(_profileBoxName);
    await box.delete(_profileKey);
  }

  Future<void> removeFriendById(String friendId) async {
    if (!Hive.isBoxOpen(_friendsBoxName)) return;
    await Hive.box<Friend>(_friendsBoxName).delete(friendId);
  }

  /// Clears all cached per-account data on logout or forced session end so
  /// another account signing in on the same device never inherits stale IDs.
  Future<void> clearUserSessionData() async {
    if (Hive.isBoxOpen(_friendsBoxName)) {
      await Hive.box<Friend>(_friendsBoxName).clear();
    }
    if (Hive.isBoxOpen(_chatroomsBoxName)) {
      await Hive.box<Chatroom>(_chatroomsBoxName).clear();
    }
    if (Hive.isBoxOpen(_chatMessagesBoxName)) {
      await Hive.box<List<dynamic>>(_chatMessagesBoxName).clear();
    }
    if (Hive.isBoxOpen(_syncBoxName)) {
      await Hive.box<String>(_syncBoxName).clear();
    }
  }

  // Close boxes when app is disposed (optional, but good practice)
  Future<void> closeBoxes() async {
    await Hive.close(); // Closes all open boxes
  }

  Future<void> saveAccessToken(String newAccessToken) async {
    final box = Hive.box<String>(_authBoxName);
    await box.put(_accessTokenKey, newAccessToken);
  }

  Future<void> saveRefreshToken(String data) async {
    final box = Hive.box<String>(_authBoxName);
    await box.put(_refreshTokenKey, data);
  }

  // --- Chat Message Management ---

  Map<String, ChatMessage> _messagesById(List<dynamic>? stored) => {
    for (final message in (stored ?? []).cast<ChatMessage>())
      message.id: message,
  };

  Set<String> deletedMessageIds(String roomId) =>
      (Hive.box<List<dynamic>>(_chatMessagesBoxName).get('deleted:$roomId') ?? []).cast<String>().toSet();

  Stream<BoxEvent> watchDeletedMessages(String roomId) =>
      Hive.box<List<dynamic>>(_chatMessagesBoxName).watch(key: 'deleted:$roomId');

  Future<void> removeChatMessages(String roomId, Iterable<String> ids) async {
    final box = Hive.box<List<dynamic>>(_chatMessagesBoxName);
    final deleted = deletedMessageIds(roomId);
    final fresh = ids.where((id) => !deleted.contains(id)).toSet();
    if (fresh.isEmpty) return;
    deleted.addAll(fresh);
    final messages = _messagesById(box.get(roomId))..removeWhere((id, _) => deleted.contains(id));
    await box.putAll({'deleted:$roomId': deleted.toList(), roomId: messages.values.toList()});
  }

  Future<void> addChatMessage(String roomId, ChatMessage message) async {
    final box = Hive.box<List<dynamic>>(_chatMessagesBoxName);
    final messages = _messagesById(box.get(roomId));
    if (deletedMessageIds(roomId).contains(message.id)) return;
    messages[message.id] = message;
    await box.put(roomId, messages.values.toList());
  }

  Future<void> updateChatMessage(String roomId, ChatMessage message) async {
    await addChatMessage(roomId, message);
  }

  Future<List<ChatMessage>> getChatMessages(String roomId) async {
    final box = Hive.box<List<dynamic>>(_chatMessagesBoxName);
    final messages = _messagesById(box.get(roomId)).values.toList();
    messages.sort((a, b) => a.timestamp.compareTo(b.timestamp));
    return messages;
  }

  Future<DateTime?> getLastMessageTimestamp(String roomId) async {
    final messages = await getChatMessages(roomId);
    if (messages.isNotEmpty) {
      // Assuming messages are sorted chronologically
      return messages.last.timestamp;
    }
    return null;
  }
}
