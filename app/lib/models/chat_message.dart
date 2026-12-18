import 'package:hive_ce/hive.dart';
import 'package:json_annotation/json_annotation.dart'; // Import json_annotation
import 'package:lidytalk/models/user_profile.dart'; // Import UserProfile model

part 'chat_message.g.dart'; // Generated file

@HiveType(typeId: 2) // Assign a unique typeId
@JsonSerializable(explicitToJson: true, createFactory: false) // Ensure nested objects are serialized
class ChatMessage extends HiveObject {
  @HiveField(0)
  final String id; // Unique message ID from backend

  @HiveField(1)
  final String chatroomId;

  @HiveField(2)
  final String? senderId; // Allow null for system messages

  @HiveField(3)
  final String content;

  @HiveField(4)
  final DateTime timestamp;

  // File related fields (nullable as they only exist for file messages)
  @HiveField(5)
  final String? messageType; // 'text', 'audio', 'file', 'system'

  @HiveField(6)
  final String? filePath; // Relative path on server

  @HiveField(7)
  final String? fileName;

  @HiveField(8)
  final int? fileSize; // Size in bytes

  @HiveField(9)
  final String? mimeType;

  // Add sender field (populated from nested 'sender' object in JSON)
  @HiveField(10) // Next available Hive field index
  @JsonKey(
    includeFromJson: true,
    includeToJson: false,
  ) // Parse 'sender' from JSON, don't include in toJson
  final UserProfile? sender;

  // 번역 관련 필드 추가
  @HiveField(11)
  String? translatedContent;

  @HiveField(12)
  String? sourceLanguage;

  @HiveField(13)
  String? targetLanguage;

  @HiveField(14)
  final Map<String, String>? reply;

  @HiveField(15)
  final Map<String, dynamic>? metadata;

  ChatMessage({
    this.reply,
    this.metadata,
    required this.id,
    required this.chatroomId,
    required this.senderId, // Keep required, but type is now nullable
    required this.content, // Keep content for potential captions or fallback
    required this.timestamp,
    this.messageType = 'text', // Default to 'text'
    this.filePath,
    this.fileName,
    this.fileSize,
    this.mimeType,
    this.sender, // Add sender to constructor
    this.translatedContent,
    this.sourceLanguage,
    this.targetLanguage,
  });

  // senderName getter 추가 - 발신자 이름을 반환
  String? get senderName => sender?.nickname;

  String? get albumId => metadata?['albumId']?.toString();
  bool get isForwarded => metadata?['forwardedFrom'] is Map;
  String? get forwardedSenderName =>
      (metadata?['forwardedFrom'] as Map?)?['senderName']?.toString();
  List<String> get mentions =>
      (metadata?['mentions'] as List?)?.map((e) => e.toString()).toList() ??
      const [];

  String? translationFor(String language) {
    final translation = translatedContent?.trim();
    if (targetLanguage != language ||
        translation == null ||
        translation.isEmpty) {
      return null;
    }
    final whitespace = RegExp(r'\s+');
    if (translation.replaceAll(whitespace, '') ==
        content.replaceAll(whitespace, '')) {
      return null;
    }
    if (language == 'ko' &&
        RegExp(r'[a-zA-Z]+').allMatches(content).length >= 3 &&
        !RegExp(r'[가-힣]').hasMatch(content) &&
        !RegExp(r'[가-힣]').hasMatch(translation)) {
      return null;
    }
    return translation;
  }

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    // Handle potential null 'sender' object for system messages
    final senderJson = json['sender'] as Map<String, dynamic>?;
    final senderProfile = senderJson != null
        ? UserProfile.fromJson(senderJson)
        : null;

    // Get senderId from the parsed senderProfile object
    final senderIdValue = senderProfile?.id;

    return ChatMessage(
      reply: (json['reply'] as Map?)?.cast<String, String>(),
      metadata: (json['metadata'] as Map?)?.cast<String, dynamic>(),
      id: json['id'] as String,
      chatroomId: json['roomId'] as String, // Use 'roomId' from API response
      senderId: senderIdValue, // Use the ID from the nested sender object
      content:
          json['content'] as String? ??
          '', // Handle potential null content for file messages
      timestamp: DateTime.parse(
        json['createdAt'] as String,
      ), // Assuming 'createdAt' field
      messageType:
          json['messageType'] as String? ?? 'text', // Default to 'text' if null
      filePath: json['filePath'] as String?,
      fileName: json['fileName'] as String?,
      fileSize: json['fileSize'] as int?,
      mimeType: json['mimeType'] as String?,
      sender: senderProfile, // Assign parsed sender profile
      translatedContent: json['translatedContent'] as String?,
      sourceLanguage: json['sourceLanguage'] as String?,
      targetLanguage: json['targetLanguage'] as String?,
    );
  }

  // Add toJson method for json_serializable
  Map<String, dynamic> toJson() => _$ChatMessageToJson(this);
}
