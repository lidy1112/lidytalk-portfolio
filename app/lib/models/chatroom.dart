import 'package:hive_ce/hive.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart'; // Import UserProfile model

part 'chatroom.g.dart';

// Define the participant model based on the new API response structure
@HiveType(typeId: 3)
@JsonSerializable(explicitToJson: true)
class ChatroomParticipant extends HiveObject {
  @HiveField(0)
  final String id; // Participant entry ID

  @HiveField(1)
  final String userId;

  @HiveField(2)
  final String roomId;

  @HiveField(3)
  final UserProfile user; // Nested UserProfile object

  @HiveField(4)
  final DateTime joinedAt;

  @HiveField(5)
  final DateTime? lastReadAt;

  ChatroomParticipant({
    required this.id,
    required this.userId,
    required this.roomId,
    required this.user,
    required this.joinedAt,
    this.lastReadAt,
  });

  factory ChatroomParticipant.fromJson(Map<String, dynamic> json) =>
      _$ChatroomParticipantFromJson(json);

  Map<String, dynamic> toJson() => _$ChatroomParticipantToJson(this);
}

@HiveType(typeId: 4)
@JsonSerializable(explicitToJson: true) // Add explicitToJson: true
class Chatroom extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String? name; // Optional name for group chats

  @HiveField(2)
  @JsonKey(name: 'participants') // API key remains 'participants'
  final List<ChatroomParticipant> participants; // Use the new Participant model

  @HiveField(3)
  @JsonKey(name: 'latestMessage') // Assuming API key is 'latestMessage'
  final ChatMessage? lastMessage;
  // Assuming the API might not send lastMessageTimestamp directly anymore if it's in lastMessage
  // final DateTime? lastMessageTimestamp;

  @HiveField(4)
  final DateTime? updatedAt;

  @HiveField(5)
  @JsonKey(defaultValue: false)
  final bool isMuted;

  @HiveField(6)
  @JsonKey(defaultValue: false)
  final bool isPinned;

  @HiveField(7)
  final DateTime? pinnedAt;

  @HiveField(8)
  final String? pinnedMessageId;

  // Calculated property for last message timestamp for sorting/display
  DateTime? get lastMessageTimestamp =>
      lastMessage?.timestamp; // Use timestamp field from ChatMessage

  Chatroom({
    required this.id,
    this.name,
    required this.participants, // Make participants required
    this.lastMessage,
    // this.lastMessageTimestamp, // Remove if not directly in API response
    this.updatedAt,
    this.isMuted = false,
    this.isPinned = false,
    this.pinnedAt,
    this.pinnedMessageId,
  });

  Chatroom withSettings(Map<String, dynamic> settings) => Chatroom(
    id: id,
    name: name,
    participants: participants,
    lastMessage: lastMessage,
    updatedAt: updatedAt,
    isMuted: settings['isMuted'] == true,
    isPinned: settings['isPinned'] == true,
    pinnedAt: DateTime.tryParse(settings['pinnedAt']?.toString() ?? ''),
    pinnedMessageId: pinnedMessageId,
  );

  factory Chatroom.fromJson(Map<String, dynamic> json) =>
      _$ChatroomFromJson(json);

  Map<String, dynamic> toJson() => _$ChatroomToJson(this);
}
