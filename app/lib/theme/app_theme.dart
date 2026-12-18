import 'package:flutter/material.dart';

abstract final class AppTheme {
  /// Matches the exact brand blue used in `assets/icon/icon.png`.
  static const Color brandSeed = Color(0xFF3E80EE);

  /// Subtle corner radii that soften sharp edges without crowding content.
  static const double radiusSm = 6;
  static const double radiusMd = 8;
  static const double radiusLg = 12;

  static ThemeData build(Brightness brightness) {
    final scheme = ColorScheme.fromSeed(
      seedColor: brandSeed,
      brightness: brightness,
    );
    const controlShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(radiusMd)),
    );
    const compactShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(radiusSm)),
    );
    const dialogShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(radiusLg)),
    );
    const sheetShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(radiusLg)),
    );
    final buttons = ButtonStyle(
      shape: const WidgetStatePropertyAll(controlShape),
      elevation: const WidgetStatePropertyAll(0),
      shadowColor: const WidgetStatePropertyAll(Colors.transparent),
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      appBarTheme: AppBarTheme(
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        shape: Border(
          bottom: BorderSide(color: scheme.outlineVariant),
        ),
      ),
      dividerTheme: DividerThemeData(
        color: scheme.outlineVariant,
        space: 1,
        thickness: 1,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(style: buttons),
      filledButtonTheme: FilledButtonThemeData(style: buttons),
      outlinedButtonTheme: OutlinedButtonThemeData(style: buttons),
      textButtonTheme: TextButtonThemeData(style: buttons),
      iconButtonTheme: IconButtonThemeData(style: buttons),
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(radiusMd)),
        ),
      ),
      cardTheme: const CardThemeData(elevation: 0, shape: controlShape),
      dialogTheme: const DialogThemeData(elevation: 0, shape: dialogShape),
      bottomSheetTheme: const BottomSheetThemeData(
        elevation: 0,
        modalElevation: 0,
        shape: sheetShape,
      ),
      popupMenuTheme: const PopupMenuThemeData(elevation: 0, shape: controlShape),
      menuTheme: MenuThemeData(
        style: MenuStyle(
          shape: const WidgetStatePropertyAll(controlShape),
          elevation: const WidgetStatePropertyAll(0),
          side: WidgetStatePropertyAll(
            BorderSide(color: scheme.outlineVariant),
          ),
        ),
      ),
      snackBarTheme: const SnackBarThemeData(elevation: 0, shape: controlShape),
      chipTheme: const ChipThemeData(
        shape: compactShape,
        elevation: 0,
        pressElevation: 0,
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        shape: dialogShape,
        elevation: 0,
        focusElevation: 0,
        hoverElevation: 0,
        highlightElevation: 0,
      ),
      navigationBarTheme: const NavigationBarThemeData(
        elevation: 0,
        indicatorShape: controlShape,
      ),
      bottomNavigationBarTheme: BottomNavigationBarThemeData(
        elevation: 0,
        backgroundColor: scheme.surface,
        selectedItemColor: scheme.primary,
        unselectedItemColor: scheme.onSurfaceVariant,
      ),
      listTileTheme: const ListTileThemeData(
        shape: controlShape,
        visualDensity: VisualDensity(vertical: -3),
        minVerticalPadding: 3,
        contentPadding: EdgeInsets.symmetric(horizontal: 16),
      ),
    );
  }
}
