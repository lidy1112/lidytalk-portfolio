// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chatroom.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ChatroomParticipantAdapter extends TypeAdapter<ChatroomParticipant> {
  @override
  final typeId = 3;

  @override
  ChatroomParticipant read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ChatroomParticipant(
      id: fields[0] as String,
      userId: fields[1] as String,
      roomId: fields[2] as String,
      user: fields[3] as UserProfile,
      joinedAt: fields[4] as DateTime,
      lastReadAt: fields[5] as DateTime?,
    );
  }

  @override
  void write(BinaryWriter writer, ChatroomParticipant obj) {
    writer
      ..writeByte(6)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.userId)
      ..writeByte(2)
      ..write(obj.roomId)
      ..writeByte(3)
      ..write(obj.user)
      ..writeByte(4)
      ..write(obj.joinedAt)
      ..writeByte(5)
      ..write(obj.lastReadAt);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChatroomParticipantAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}

class ChatroomAdapter extends TypeAdapter<Chatroom> {
  @override
  final typeId = 4;

  @override
  Chatroom read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return Chatroom(
      id: fields[0] as String,
      name: fields[1] as String?,
      participants: (fields[2] as List).cast<ChatroomParticipant>(),
      lastMessage: fields[3] as ChatMessage?,
      updatedAt: fields[4] as DateTime?,
      isMuted: fields[5] as bool? ?? false,
      isPinned: fields[6] as bool? ?? false,
      pinnedAt: fields[7] as DateTime?,
      pinnedMessageId: fields[8] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, Chatroom obj) {
    writer
      ..writeByte(9)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.name)
      ..writeByte(2)
      ..write(obj.participants)
      ..writeByte(3)
      ..write(obj.lastMessage)
      ..writeByte(4)
      ..write(obj.updatedAt)
      ..writeByte(5)
      ..write(obj.isMuted)
      ..writeByte(6)
      ..write(obj.isPinned)
      ..writeByte(7)
      ..write(obj.pinnedAt)
      ..writeByte(8)
      ..write(obj.pinnedMessageId);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChatroomAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChatroomParticipant _$ChatroomParticipantFromJson(Map<String, dynamic> json) =>
    ChatroomParticipant(
      id: json['id'] as String,
      userId: json['userId'] as String,
      roomId: json['roomId'] as String,
      user: UserProfile.fromJson(json['user'] as Map<String, dynamic>),
      joinedAt: DateTime.parse(json['joinedAt'] as String),
      lastReadAt: json['lastReadAt'] == null
          ? null
          : DateTime.parse(json['lastReadAt'] as String),
    );

Map<String, dynamic> _$ChatroomParticipantToJson(
  ChatroomParticipant instance,
) => <String, dynamic>{
  'id': instance.id,
  'userId': instance.userId,
  'roomId': instance.roomId,
  'user': instance.user.toJson(),
  'joinedAt': instance.joinedAt.toIso8601String(),
  'lastReadAt': instance.lastReadAt?.toIso8601String(),
};

Chatroom _$ChatroomFromJson(Map<String, dynamic> json) => Chatroom(
  id: json['id'] as String,
  name: json['name'] as String?,
  participants: (json['participants'] as List<dynamic>)
      .map((e) => ChatroomParticipant.fromJson(e as Map<String, dynamic>))
      .toList(),
  isMuted: json['isMuted'] as bool? ?? false,
  isPinned: json['isPinned'] as bool? ?? false,
  pinnedAt: json['pinnedAt'] == null
      ? null
      : DateTime.parse(json['pinnedAt'] as String),
  pinnedMessageId: json['pinnedMessageId'] as String?,
  lastMessage: json['latestMessage'] == null
      ? null
      : ChatMessage.fromJson(json['latestMessage'] as Map<String, dynamic>),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$ChatroomToJson(Chatroom instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'participants': instance.participants.map((e) => e.toJson()).toList(),
  'isMuted': instance.isMuted,
  'isPinned': instance.isPinned,
  'pinnedAt': instance.pinnedAt?.toIso8601String(),
  'pinnedMessageId': instance.pinnedMessageId,
  'latestMessage': instance.lastMessage?.toJson(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
};
