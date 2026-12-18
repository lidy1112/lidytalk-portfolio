// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chat_message.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ChatMessageAdapter extends TypeAdapter<ChatMessage> {
  @override
  final typeId = 2;

  @override
  ChatMessage read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ChatMessage(
      reply: (fields[14] as Map?)?.cast<String, String>(),
      metadata: (fields[15] as Map?)?.cast<String, dynamic>(),
      id: fields[0] as String,
      chatroomId: fields[1] as String,
      senderId: fields[2] as String?,
      content: fields[3] as String,
      timestamp: fields[4] as DateTime,
      messageType: fields[5] == null ? 'text' : fields[5] as String?,
      filePath: fields[6] as String?,
      fileName: fields[7] as String?,
      fileSize: (fields[8] as num?)?.toInt(),
      mimeType: fields[9] as String?,
      sender: fields[10] as UserProfile?,
      translatedContent: fields[11] as String?,
      sourceLanguage: fields[12] as String?,
      targetLanguage: fields[13] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, ChatMessage obj) {
    writer
      ..writeByte(16)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.chatroomId)
      ..writeByte(2)
      ..write(obj.senderId)
      ..writeByte(3)
      ..write(obj.content)
      ..writeByte(4)
      ..write(obj.timestamp)
      ..writeByte(5)
      ..write(obj.messageType)
      ..writeByte(6)
      ..write(obj.filePath)
      ..writeByte(7)
      ..write(obj.fileName)
      ..writeByte(8)
      ..write(obj.fileSize)
      ..writeByte(9)
      ..write(obj.mimeType)
      ..writeByte(10)
      ..write(obj.sender)
      ..writeByte(11)
      ..write(obj.translatedContent)
      ..writeByte(12)
      ..write(obj.sourceLanguage)
      ..writeByte(13)
      ..write(obj.targetLanguage)
      ..writeByte(14)
      ..write(obj.reply)
      ..writeByte(15)
      ..write(obj.metadata);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChatMessageAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$ChatMessageToJson(ChatMessage instance) =>
    <String, dynamic>{
      'id': instance.id,
      'chatroomId': instance.chatroomId,
      'senderId': instance.senderId,
      'content': instance.content,
      'timestamp': instance.timestamp.toIso8601String(),
      'messageType': instance.messageType,
      'filePath': instance.filePath,
      'fileName': instance.fileName,
      'fileSize': instance.fileSize,
      'mimeType': instance.mimeType,
      'translatedContent': instance.translatedContent,
      'sourceLanguage': instance.sourceLanguage,
      'targetLanguage': instance.targetLanguage,
      'reply': instance.reply,
      'metadata': instance.metadata,
    };
