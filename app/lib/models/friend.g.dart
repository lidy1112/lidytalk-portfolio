// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'friend.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class FriendAdapter extends TypeAdapter<Friend> {
  @override
  final typeId = 1;

  @override
  Friend read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return Friend(
      id: fields[0] as String,
      nickname: fields[1] as String,
      name: fields[2] as String?,
      linkedUserNickname: fields[3] as String?,
      linkedUserProfileImageUrl: fields[4] as String?,
      linkedUserStatusMessage: fields[5] as String?,
      statusMessage: fields[6] as String?,
      profileImageUrl: fields[7] as String?,
      phones: (fields[8] as List).cast<String>(),
      isBlocked: fields[9] == null ? false : fields[9] as bool,
      isFavorite: fields[10] == null ? false : fields[10] as bool,
      linkedUserId: fields[11] as String?,
      linkedUserIdValue: fields[12] as String?,
      updatedAt: fields[13] as DateTime?,
    );
  }

  @override
  void write(BinaryWriter writer, Friend obj) {
    writer
      ..writeByte(14)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.nickname)
      ..writeByte(2)
      ..write(obj.name)
      ..writeByte(3)
      ..write(obj.linkedUserNickname)
      ..writeByte(4)
      ..write(obj.linkedUserProfileImageUrl)
      ..writeByte(5)
      ..write(obj.linkedUserStatusMessage)
      ..writeByte(6)
      ..write(obj.statusMessage)
      ..writeByte(7)
      ..write(obj.profileImageUrl)
      ..writeByte(8)
      ..write(obj.phones)
      ..writeByte(9)
      ..write(obj.isBlocked)
      ..writeByte(10)
      ..write(obj.isFavorite)
      ..writeByte(11)
      ..write(obj.linkedUserId)
      ..writeByte(12)
      ..write(obj.linkedUserIdValue)
      ..writeByte(13)
      ..write(obj.updatedAt);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FriendAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
