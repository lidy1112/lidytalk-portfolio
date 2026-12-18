import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/chat/widgets/media_attachment_picker_screen.dart';

void main() {
  late Directory directory;
  late List<PlatformFile> files;

  setUp(() async {
    directory = await Directory.systemTemp.createTemp('media-selection-');
    final bytes = base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    );
    files = [];
    for (final name in ['first.png', 'second.png']) {
      final file = await File('${directory.path}/$name').writeAsBytes(bytes);
      files.add(PlatformFile(name: name, size: bytes.length, path: file.path));
    }
  });
  tearDown(() => directory.delete(recursive: true));

  Widget screen(Future<bool> Function(PlatformFile) onSend) => MaterialApp(
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    locale: const Locale('en'),
    home: MediaAttachmentPickerScreen(files: files, onSend: onSend),
  );

  testWidgets('unchecked media is excluded from sending', (tester) async {
    final sent = <String>[];
    await tester.pumpWidget(
      screen((file) async {
        sent.add(file.name);
        return false;
      }),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byType(Checkbox).last);
    await tester.pump();
    await tester.tap(
      find.byWidgetPredicate((widget) => widget is FilledButton),
    );
    await tester.pumpAndSettle();
    expect(sent, ['first.png']);
  });

  testWidgets('retry sends only failed attachments', (tester) async {
    final sent = <String>[];
    final finish = <bool>[];
    await tester.pumpWidget(
      screen((file) async {
        sent.add(file.name);
        return file.name == 'first.png' || finish.isNotEmpty;
      }),
    );
    await tester.pumpAndSettle();
    await tester.tap(
      find.byWidgetPredicate((widget) => widget is FilledButton),
    );
    await tester.pumpAndSettle();
    expect(sent, ['first.png', 'second.png']);
    expect(find.byTooltip('first.png'), findsNothing);
    expect(find.byTooltip('second.png'), findsOneWidget);
    finish.add(true);
    await tester.tap(
      find.byWidgetPredicate((widget) => widget is FilledButton),
    );
    await tester.pumpAndSettle();
    expect(sent, ['first.png', 'second.png', 'second.png']);
  });
}
