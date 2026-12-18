import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/chatroom.dart';

void main() {
  test(
    'room preferences survive cache persistence and old JSON defaults safely',
    () async {
      Hive.registerAdapter(ChatroomAdapter());
      final box = await Hive.openBox<Chatroom>(
        'settings-cache',
        bytes: Uint8List(0),
      );
      addTearDown(box.close);
      final old = Chatroom.fromJson({'id': 'room', 'participants': []});
      expect(old.isMuted, isFalse);
      expect(old.isPinned, isFalse);
      final room = old.withSettings({
        'isMuted': true,
        'isPinned': true,
        'pinnedAt': '2026-11-25T00:00:00Z',
      });
      await box.put('room', room);
      final saved = box.get('room')!;
      expect(saved.isMuted, isTrue);
      expect(saved.isPinned, isTrue);
      final decoded = Chatroom.fromJson(saved.toJson());
      expect(decoded.pinnedAt, DateTime.utc(2026, 11, 25));
      expect(decoded.isMuted, isTrue);
    },
  );
}
