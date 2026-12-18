import 'package:flutter/material.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/utils/manual_localizations.dart';
import 'package:provider/provider.dart';

class LanguageSelector extends StatelessWidget {
  const LanguageSelector({super.key, this.asSettingsTile = false});

  final bool asSettingsTile;

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<LocaleProvider>();
    final options = ManualLocalizations.getSupportedLanguageOptions(context);
    final selected = options.firstWhere(
      (option) => option['locale'] == provider.locale,
      orElse: () => options.first,
    );
    return PopupMenuButton<Locale>(
      tooltip: AppLocalizations.of(context)!.language,
      initialValue: provider.locale,
      onSelected: provider.setLocale,
      itemBuilder: (_) => [
        for (final option in options)
          PopupMenuItem<Locale>(
            value: option['locale'] as Locale,
            child: Text(option['label'] as String),
          ),
      ],
      child: asSettingsTile
          ? ListTile(
              leading: const Icon(Icons.language),
              title: Text(AppLocalizations.of(context)!.language),
              subtitle: Text(selected['label'] as String),
              trailing: const Icon(Icons.arrow_drop_down),
            )
          : Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.language, size: 20),
                  const SizedBox(width: 6),
                  Text(selected['label'] as String),
                  const Icon(Icons.arrow_drop_down),
                ],
              ),
            ),
    );
  }
}
