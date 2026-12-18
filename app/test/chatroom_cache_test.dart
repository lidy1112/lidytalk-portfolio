import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/services/hive_service.dart';

void main() {
  test('a full room refresh evicts rooms missing from the server', () async {
    final directory = await Directory.systemTemp.createTemp('chatroom-cache-');
    Hive.init(directory.path);
    Hive.registerAdapter(ChatroomAdapter());
    await Hive.openBox<Chatroom>('chatroomsBox');
    addTearDown(() async {
      await Hive.close();
      await directory.delete(recursive: true);
    });

    final cache = HiveService();
    final active = Chatroom(id: 'active', participants: []);
    final departed = Chatroom(id: 'departed', participants: []);
    await cache.replaceChatrooms([active, departed]);

    await cache.replaceChatrooms([active]);
    expect((await cache.getChatrooms()).map((room) => room.id), ['active']);

    await cache.replaceChatrooms([]);
    expect(await cache.getChatrooms(), isEmpty);
  });
}
