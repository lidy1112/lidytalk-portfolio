import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/utils/chat_room_title.dart';

void main() {
  ChatroomParticipant member(String id, String nickname) => ChatroomParticipant(
    id: 'participant-$id',
    userId: id,
    roomId: 'room',
    user: UserProfile(id: id, email: '', nickname: nickname),
    joinedAt: DateTime(2026, 11, 18),
  );
  final me = member('me', '내 이름');
  final daewoo = member('daewoo', '이대우');
  final minsu = member('minsu', '민수');

  test('direct chat always displays the other participant', () {
    expect(
      chatRoomTitle(
        participants: [me, daewoo],
        currentUserId: 'me',
        name: '20261118 0620',
      ),
      '이대우',
    );
    expect(
      chatRoomTitle(
        participants: [me, daewoo],
        currentUserId: 'daewoo',
        name: '20261118 0620',
      ),
      '내 이름',
    );
  });

  test('named groups keep their chosen name', () {
    expect(
      chatRoomTitle(
        participants: [me, daewoo, minsu],
        currentUserId: 'me',
        name: '가족 모임',
      ),
      '가족 모임',
    );
  });

  test('date named groups display other members and the remaining count', () {
    final members = [
      me,
      daewoo,
      minsu,
      member('third', '세 번째'),
      member('fourth', '네 번째'),
    ];
    expect(
      chatRoomTitle(
        participants: members,
        currentUserId: 'me',
        name: '20261118 0620',
        languageCode: 'ko',
      ),
      '이대우, 민수 외 2명',
    );
    expect(
      chatRoomTitle(
        participants: [me, daewoo, minsu],
        currentUserId: 'me',
        name: '20261118 0620',
        languageCode: 'ko',
      ),
      '이대우, 민수',
    );
  });

  test('missing nicknames use the profile name', () {
    final unknown = member('other', '')..user.name = 'Profile name';
    expect(
      chatRoomTitle(participants: [me, unknown], currentUserId: 'me'),
      'Profile name',
    );
  });
}
