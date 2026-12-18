import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final service = AuthService();
  final cache = HiveService();
  late Directory directory;
  setUpAll(() async {
    directory = await Directory.systemTemp.createTemp('friend-snapshot-');
    Hive.init(directory.path);
    Hive.registerAdapter(FriendAdapter());
    await Hive.openBox<Friend>('friendsBox');
  });
  tearDownAll(() async {
    await Hive.close();
    await directory.delete(recursive: true);
  });
  setUp(() async {
    service.dio.interceptors.clear();
    await Hive.box<Friend>('friendsBox').clear();
  });
  tearDown(() => service.dio.interceptors.clear());
  void respond(Object body) => service.dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (request, handler) {
        expect(request.path, '/friends');
        expect(request.queryParameters.containsKey('updatedSince'), isFalse);
        handler.resolve(
          Response(requestOptions: request, statusCode: 200, data: body),
        );
      },
    ),
  );
  Friend old() => Friend(
    id: 'old-friend',
    nickname: 'Old account',
    phones: [],
    linkedUserId: 'withdrawn-user',
    linkedUserNickname: 'Stale profile',
    isFavorite: true,
  );
  test(
    'snapshot removes withdrawn favorites and keeps new account distinct',
    () async {
      await cache.saveFriends([old()]);
      respond({
        'updated': [
          {
            'id': 'new-friend',
            'name': 'New account',
            'linkedUserId': 'new-user',
            'phones': [],
          },
        ],
        'deletedIds': ['old-friend'],
      });
      final friends = await service.getFriends();
      expect(friends.map((f) => f.id), ['new-friend']);
      expect(friends.single.linkedUserId, 'new-user');
      expect(friends.single.isFavorite, isFalse);
    },
  );
  test(
    'null user link replaces the old cached profile and preserves the contact',
    () async {
      await cache.saveFriends([old()]);
      respond({
        'updated': [
          {
            'id': 'old-friend',
            'name': 'Contact',
            'phones': ['01012345678'],
            'linkedUserId': null,
          },
        ],
        'deletedIds': [],
      });
      final friend = (await service.getFriends()).single;
      expect(friend.linkedUserId, isNull);
      expect(friend.linkedUserNickname, isNull);
      expect(friend.phones, ['01012345678']);
    },
  );
  test('empty server snapshot clears stale cache', () async {
    await cache.saveFriends([old()]);
    respond({'updated': [], 'deletedIds': []});
    expect(await service.getFriends(), isEmpty);
  });
  test('legacy full response also reconciles missing records', () async {
    await cache.saveFriends([old()]);
    respond(<Object>[]);
    expect(await service.getFriends(), isEmpty);
  });
  test('malformed server response preserves offline contacts', () async {
    await cache.saveFriends([old()]);
    respond({'unexpected': true});
    expect((await service.getFriends()).single.id, 'old-friend');
  });

  test('emits newlyRegisteredFriendsStream only when cached unlinked contact registers', () async {
    await cache.saveFriends([
      Friend(
        id: 'unreg-1',
        nickname: 'Kim',
        phones: ['01012345678'],
        linkedUserId: null,
      ),
      old(),
    ]);
    final emitted = <List<Friend>>[];
    final sub = service.newlyRegisteredFriendsStream.listen(emitted.add);
    addTearDown(sub.cancel);

    respond([
      {
        'id': 'unreg-1',
        'name': 'Kim',
        'phones': ['01012345678'],
        'linkedUserId': 'new-user-1',
        'linkedUser': {
          'id': 'new-user-1',
          'userId': 'kim99',
          'nickname': 'Minji',
        },
      },
      {
        'id': 'old-friend',
        'name': 'Old account',
        'phones': [],
        'linkedUserId': 'withdrawn-user',
      },
      {
        'id': 'brand-new-reg',
        'name': 'Fresh',
        'phones': ['01099998888'],
        'linkedUserId': 'user-fresh',
      },
    ]);

    await service.getFriends();
    await Future<void>.delayed(Duration.zero);

    expect(emitted, hasLength(1));
    expect(emitted.single.map((f) => f.id).toList(), ['unreg-1']);
    expect(emitted.single.single.linkedUserNickname, 'Minji');
  });
}
