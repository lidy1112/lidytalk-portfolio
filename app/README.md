# lidytalk

A new Flutter project.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Lab: Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Cookbook: Useful Flutter samples](https://docs.flutter.dev/cookbook)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
# LidyTalk

모바일 채팅 애플리케이션

## 국제화 (Localization) 설정하기

이 프로젝트는 Flutter의 국제화(Localization) 기능을 사용합니다. 올바른 작동을 위해 다음과 같이 설정하세요:

1. 최초 설치 후 다음 명령어를 실행하여 국제화 파일을 생성하세요:
   ```
   flutter gen-l10n
   ```

2. `l10n.yaml` 파일의 설정이 다음과 같은지 확인하세요:
   ```yaml
   arb-dir: lib/l10n
   template-arb-file: app_en.arb
   output-localization-file: app_localizations.dart
   output-class: AppLocalizations
   synthetic-package: true
   ```

3. 사용할 때는 다음과 같이 import 하세요:
   ```dart
   import 'package:flutter_gen/gen_l10n/app_localizations.dart';
   ```

4. 텍스트 사용 예시:
   ```dart
   final l10n = AppLocalizations.of(context)!;
   Text(l10n.appTitle);
   ```

새로운 문자열을 추가할 때는 `lib/l10n/app_en.arb`에 추가한 후 모든 언어 파일에 해당 문자열을 추가하세요.

## Android 개발 관련 정보

### 앱 서명 (App Signing)

이 앱은 릴리스 빌드를 위해 특정 키스토어 파일을 사용합니다. 키스토어 설정은 `android/key.properties` 파일에 정의되어 있습니다.

### 알려진 문제

#### 앱 설치 오류: 서명 불일치 (Signature Mismatch)

앱을 설치할 때 다음과 같은 오류가 발생할 수 있습니다:
```
INSTALL_FAILED_UPDATE_INCOMPATIBLE: Package signatures do not match previously installed version
```

이 문제는 이전에 설치된 앱과 현재 설치하려는 앱의 서명이 다를 때 발생합니다.

**해결 방법**:
- 자세한 내용과 해결 방법은 [android/README.md](android/README.md) 파일을 참조하세요.
- 빠른 해결을 위해 `android/reinstall.sh` 스크립트를 사용할 수 있습니다.

## 로고 변경 후 시작 화면 동기화

`assets/icon/icon.png` 교체 후 아래 명령을 실행합니다. 앱 아이콘 생성만으로는
별도의 iOS LaunchImage가 갱신되지 않습니다.

```sh
dart run flutter_launcher_icons
sh scripts/sync-brand-assets.sh
```

시작 화면 로고는 168pt 정사각형으로 표시하며 1x/2x/3x 이미지를 함께 생성합니다.
