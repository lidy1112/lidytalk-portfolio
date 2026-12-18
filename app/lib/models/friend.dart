import 'package:hive_ce/hive.dart';

part 'friend.g.dart';

@HiveType(typeId: 1)
class Friend extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String
  nickname; // This likely corresponds to 'name' in the API response

  @HiveField(2)
  final String?
  name; // Add name field from API if different from nickname concept

  @HiveField(3)
  final String? linkedUserNickname; // Add field for linked user's nickname

  @HiveField(4)
  final String?
  linkedUserProfileImageUrl; // Add field for linked user's image URL

  @HiveField(5)
  final String?
  linkedUserStatusMessage; // Add field for linked user's status message

  @HiveField(6)
  final String?
  statusMessage; // Keep this for potential direct status message in future?

  @HiveField(7)
  final String?
  profileImageUrl; // Keep this for potential direct image URL in future?

  @HiveField(8)
  final List<String> phones; // Add phones field

  @HiveField(9)
  final bool isBlocked; // Add isBlocked field

  @HiveField(10)
  final bool isFavorite; // Add isFavorite field

  @HiveField(11)
  final String? linkedUserId; // Add linkedUserId field

  @HiveField(12)
  final String? linkedUserIdValue; // Add linkedUserIdValue field

  @HiveField(13)
  final DateTime? updatedAt;

  Friend({
    required this.id,
    required this.nickname, // Keep nickname for display logic (maps to 'name' from API)
    this.name, // Add name to constructor (maps to 'name' from API)
    this.linkedUserNickname, // Add linkedUserNickname to constructor
    this.linkedUserProfileImageUrl, // Add linkedUserProfileImageUrl to constructor
    this.linkedUserStatusMessage, // Add linkedUserStatusMessage to constructor
    this.statusMessage, // Keep this for potential direct status message in future?
    this.profileImageUrl, // Keep this for potential direct image URL in future?
    required this.phones, // Add phones to constructor
    this.isBlocked = false, // Add isBlocked to constructor with default value
    this.isFavorite = false, // Add isFavorite to constructor with default value
    this.linkedUserId, // Add linkedUserId to constructor
    this.linkedUserIdValue, // Add linkedUserIdValue to constructor
    this.updatedAt,
  });

  // Factory constructor to create a Friend instance from a map (JSON object)
  factory Friend.fromJson(Map<String, dynamic> json) {
    return Friend(
      // Use null-aware operators or provide default values for safety
      id: json['id'] as String? ?? '', // Provide default empty string if null
      // Map 'name' from JSON to 'nickname' and 'name' fields
      nickname: json['name'] as String? ?? '',
      name: json['name'] as String? ?? '',
      // Extract nickname from linkedUser if available
      linkedUserNickname:
          (json['linkedUser'] != null && json['linkedUser']['nickname'] != null)
              ? json['linkedUser']['nickname'] as String
              : null,
      // Extract profileImageUrl from linkedUser if available
      linkedUserProfileImageUrl:
          (json['linkedUser'] != null &&
                  json['linkedUser']['profileImageUrl'] != null)
              ? json['linkedUser']['profileImageUrl'] as String
              : null,
      // Extract statusMessage from linkedUser if available
      linkedUserStatusMessage:
          (json['linkedUser'] != null &&
                  json['linkedUser']['statusMessage'] != null)
              ? json['linkedUser']['statusMessage'] as String
              : null,
      // Extract userId from linkedUser if available
      linkedUserIdValue:
          (json['linkedUser'] != null &&
                  json['linkedUser']['userId'] != null)
              ? json['linkedUser']['userId'] as String
              : null,
      statusMessage:
          json['statusMessage']
              as String?, // Keep mapping for potential direct status
      profileImageUrl:
          json['profileImageUrl']
              as String?, // Keep mapping for potential direct URL
      // Map phones list, default to empty list if null or not a list
      phones: (json['phones'] is List) ? List<String>.from(json['phones']) : [],
      // Map isBlocked, default to false if null or not boolean
      isBlocked: json['isBlocked'] as bool? ?? false,
      // Map isFavorite, default to false if null or not boolean
      isFavorite: json['isFavorite'] as bool? ?? false,
      // Map linkedUserId
      linkedUserId: json['linkedUserId'] as String?,
      updatedAt: json['updatedAt'] != null ? DateTime.parse(json['updatedAt'] as String).toUtc() : null,
    );
  }

  // Method to create a copy with updated values
  Friend copyWith({
    String? id,
    String? nickname,
    String? name,
    String? linkedUserNickname,
    String? linkedUserProfileImageUrl,
    String? linkedUserStatusMessage,
    String? statusMessage,
    String? profileImageUrl,
    List<String>? phones,
    bool? isBlocked,
    bool? isFavorite,
    String? linkedUserId,
    String? linkedUserIdValue,
    DateTime? updatedAt,
  }) {
    return Friend(
      id: id ?? this.id,
      nickname: nickname ?? this.nickname,
      name: name ?? this.name,
      linkedUserNickname: linkedUserNickname ?? this.linkedUserNickname,
      linkedUserProfileImageUrl:
          linkedUserProfileImageUrl ?? this.linkedUserProfileImageUrl,
      linkedUserStatusMessage:
          linkedUserStatusMessage ?? this.linkedUserStatusMessage,
      statusMessage: statusMessage ?? this.statusMessage,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
      phones: phones ?? this.phones,
      isBlocked: isBlocked ?? this.isBlocked,
      isFavorite: isFavorite ?? this.isFavorite,
      linkedUserId: linkedUserId ?? this.linkedUserId,
      linkedUserIdValue: linkedUserIdValue ?? this.linkedUserIdValue,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
