import 'package:flutter/material.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/utils/additional_language_labels.dart';
import 'package:lidytalk/utils/safety_labels.dart';

String feedbackLabel(BuildContext context) {
  final lang = Localizations.localeOf(context).languageCode;
  return AdditionalLanguageLabels.extraLookup(lang, 'feedback') ??
      const {
        'en': 'Feedback',
        'ko': '피드백',
        'ja': 'フィードバック',
        'zh': '意见反馈',
        'id': 'Masukan',
        'vi': 'Góp ý',
        'es': 'Comentarios',
        'pt': 'Comentários',
        'th': 'ข้อเสนอแนะ',
        'fr': 'Votre avis',
        'de': 'Feedback',
        'ar': 'ملاحظات',
        'hi': 'प्रतिक्रिया',
        'fil': 'Puna',
      }[lang] ??
      'Feedback';
}

class FeedbackDialog extends StatefulWidget {
  final String senderId;
  const FeedbackDialog({super.key, required this.senderId});

  @override
  State<FeedbackDialog> createState() => _FeedbackDialogState();
}

class _FeedbackDialogState extends State<FeedbackDialog> {
  String text = '';
  bool sending = false;
  bool failed = false;

  Future<void> submit() async {
    if (sending || text.trim().isEmpty) return;
    setState(() {
      sending = true;
      failed = false;
    });
    var sent = false;
    try {
      sent = await ChatService().sendFeedback(widget.senderId, text);
    } catch (_) {
      sent = false;
    }
    if (!mounted) return;
    if (sent) {
      Navigator.pop(context, true);
    } else {
      setState(() {
        sending = false;
        failed = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final labels = AppLocalizations.of(context)!;
    return PopScope(
      canPop: !sending,
      child: AlertDialog(
        scrollable: true,
        title: Text(feedbackLabel(context)),
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('→ @LIDY'),
            TextField(
              autofocus: true,
              readOnly: sending,
              minLines: 3,
              maxLines: 7,
              decoration: InputDecoration(labelText: feedbackLabel(context)),
              onChanged: (value) => setState(() => text = value),
            ),
            if (failed) Text(safetyLabel(context, 'error')),
          ],
        ),
        actions: [
          TextButton(
            onPressed: sending ? null : () => Navigator.pop(context),
            child: Text(labels.cancel),
          ),
          FilledButton(
            onPressed: sending || text.trim().isEmpty ? null : submit,
            child: sending
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(labels.send),
          ),
        ],
      ),
    );
  }
}
