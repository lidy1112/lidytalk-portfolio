import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/widgets/swipe_to_leave_chat.dart';

void main() {
  Future<void> showRow(
    WidgetTester tester,
    VoidCallback leave, {
    bool busy = false,
    VoidCallback? open,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              SwipeToLeaveChat(
                label: 'Leave',
                onLeave: leave,
                busy: busy,
                child: ListTile(title: const Text('Conversation'), onTap: open),
              ),
              const SizedBox(
                height: 100,
                child: Center(child: Text('Outside')),
              ),
            ],
          ),
        ),
      ),
    );
  }

  testWidgets('left swipe reveals action without leaving or opening chat', (
    tester,
  ) async {
    var leaves = 0, opens = 0;
    await showRow(tester, () => leaves++, open: () => opens++);
    expect(find.text('Leave'), findsNothing);
    await tester.drag(find.text('Conversation'), const Offset(-180, 0));
    await tester.pumpAndSettle();
    expect(find.text('Leave'), findsOneWidget);
    expect(leaves, 0);
    expect(opens, 0);
    await tester.tap(find.text('Leave'));
    expect(leaves, 1);
  });
  testWidgets('outside tap and reverse swipe close revealed actions', (
    tester,
  ) async {
    var leaves = 0;
    await showRow(tester, () => leaves++);
    await tester.drag(find.text('Conversation'), const Offset(-150, 0));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Outside'));
    await tester.pumpAndSettle();
    expect(find.text('Leave'), findsNothing);
    await tester.drag(find.text('Conversation'), const Offset(-150, 0));
    await tester.pumpAndSettle();
    await tester.drag(find.text('Conversation'), const Offset(150, 0));
    await tester.pumpAndSettle();
    expect(find.text('Leave'), findsNothing);
    expect(leaves, 0);
  });
  testWidgets('normal taps open chat and busy rows cannot trigger actions', (
    tester,
  ) async {
    var leaves = 0, opens = 0;
    await showRow(tester, () => leaves++, open: () => opens++);
    await tester.tap(find.text('Conversation'));
    expect(opens, 1);
    await showRow(tester, () => leaves++, busy: true, open: () => opens++);
    await tester.drag(find.text('Conversation'), const Offset(-180, 0));
    await tester.pump(const Duration(milliseconds: 250));
    await tester.tap(find.text('Conversation'), warnIfMissed: false);
    expect(find.text('Leave'), findsNothing);
    expect(opens, 1);
    expect(leaves, 0);
  });
  testWidgets('vertical scrolling does not reveal leave actions', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ListView(
            children: [
              SwipeToLeaveChat(
                label: 'Leave',
                onLeave: () => fail('Unexpected leave'),
                child: const ListTile(title: Text('Conversation')),
              ),
              const SizedBox(height: 1600),
            ],
          ),
        ),
      ),
    );
    await tester.drag(find.text('Conversation'), const Offset(0, -180));
    await tester.pumpAndSettle();
    expect(find.text('Leave'), findsNothing);
  });
}
