// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_profile.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class UserProfileAdapter extends TypeAdapter<UserProfile> {
  @override
  final typeId = 0;

  @override
  UserProfile read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return UserProfile(
      id: fields[0] as String,
      email: fields[1] as String,
      nickname: fields[2] as String,
      statusMessage: fields[3] as String?,
      profileImageUrl: fields[4] as String?,
      name: fields[5] as String?,
      phone: fields[6] as String?,
      userId: fields[7] as String?,
      googleLinked: fields[8] as bool?,
      appleLinked: fields[9] as bool?,
      isPro: fields[10] as bool?,
      proPlan: fields[11] as String?,
      proPlatform: fields[12] as String?,
      proExpiresAt: fields[13] as String?,
      proAutoRenew: fields[14] as bool?,
      autoTranslateEnabled: fields[15] as bool?,
    );
  }

  @override
  void write(BinaryWriter writer, UserProfile obj) {
    writer
      ..writeByte(16)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.email)
      ..writeByte(2)
      ..write(obj.nickname)
      ..writeByte(3)
      ..write(obj.statusMessage)
      ..writeByte(4)
      ..write(obj.profileImageUrl)
      ..writeByte(5)
      ..write(obj.name)
      ..writeByte(6)
      ..write(obj.phone)
      ..writeByte(7)
      ..write(obj.userId)
      ..writeByte(8)
      ..write(obj.googleLinked)
      ..writeByte(9)
      ..write(obj.appleLinked)
      ..writeByte(10)
      ..write(obj.isPro)
      ..writeByte(11)
      ..write(obj.proPlan)
      ..writeByte(12)
      ..write(obj.proPlatform)
      ..writeByte(13)
      ..write(obj.proExpiresAt)
      ..writeByte(14)
      ..write(obj.proAutoRenew)
      ..writeByte(15)
      ..write(obj.autoTranslateEnabled);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is UserProfileAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$UserProfileToJson(UserProfile instance) =>
    <String, dynamic>{
      'id': instance.id,
      'email': instance.email,
      'nickname': instance.nickname,
      'statusMessage': instance.statusMessage,
      'profileImageUrl': instance.profileImageUrl,
      'name': instance.name,
      'phone': instance.phone,
      'userId': instance.userId,
      'googleLinked': instance.googleLinked,
      'appleLinked': instance.appleLinked,
      'isPro': instance.isPro,
      'proPlan': instance.proPlan,
      'proPlatform': instance.proPlatform,
      'proExpiresAt': instance.proExpiresAt,
      'proAutoRenew': instance.proAutoRenew,
      'autoTranslateEnabled': instance.autoTranslateEnabled,
    };
