import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/services/hive_service.dart';

void main() {
  test('draft text and reply survive restart and stay scoped to account and room', () async {
    final directory = await Directory.systemTemp.createTemp('message-draft-');
    Hive.init(directory.path);
    addTearDown(() async {
      await Hive.close();
      await directory.delete(recursive: true);
    });
    await Hive.openBox<String>('syncBox');
    final store = HiveService();
    await store.saveDraft('alice', 'room', '내일\n몇 시에?', 'message');
    await Hive.close();
    await Hive.openBox<String>('syncBox');
    expect(store.draft('alice', 'room'), (text: '내일\n몇 시에?', replyId: 'message'));
    expect(store.draft('bob', 'room'), isNull);
    expect(store.draft('alice', 'other'), isNull);
    await store.saveDraft('alice', 'room', '', 'message');
    expect(store.draft('alice', 'room')?.replyId, 'message');
    await store.saveDraft('alice', 'room', '', null);
    expect(store.draft('alice', 'room'), isNull);
  });
}
