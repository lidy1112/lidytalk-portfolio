# App Installation Issue: Signature Mismatch

## Issue Description

When trying to install the app, you're encountering the following error:

```
Error: ADB exited with exit code 1
Performing Streamed Install

adb: failed to install /Users/idaeu/lidytalk/lidytalk/build/app/outputs/flutter-apk/app-release.apk: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Package com.lidy.lidytalk signatures do not match previously installed version; ignoring!]
```

## Cause

This error occurs when you try to install an app that has a different signature than the version already installed on the device. This typically happens in one of these scenarios:

1. The app was initially installed as a debug build (signed with the debug key) and now you're trying to install a release build (signed with the upload-keystore.jks)
2. The keystore file has changed since the last installation
3. The app was previously signed with a different key

## Solution

### For Development/Testing

#### Option 1: Use the provided script

We've created a script to automate the process of uninstalling and reinstalling the app:

```bash
# Make sure the script is executable
chmod +x ./reinstall.sh

# Run the script
./reinstall.sh
```

#### Option 2: Manual steps

Alternatively, you can manually uninstall and reinstall the app:

```bash
# Uninstall the app from the connected device
adb uninstall com.lidy.lidytalk

# Then install the new version
flutter install --release
```

### For Production

If this is happening in a production environment, you need to ensure you're using the same keystore for all releases:

1. Make sure you're using the correct keystore file (`/Users/idaeu/upload-keystore.jks`)
2. Verify that the keystore properties in `android/key.properties` are correct
3. If you've lost the original keystore, you'll need to:
   - Increment the `versionCode` in `android/app/build.gradle.kts`
   - Change the `applicationId` (e.g., to "com.lidy.lidytalk.new")
   - Submit the app as a new application to the Play Store

## Preventing This Issue

To prevent this issue in the future:

1. Keep your keystore file in a safe location and back it up
2. Use the same keystore for all release builds
3. Consider storing the keystore in a more accessible location within the project directory (e.g., `android/app/keystore/`)
4. Document the keystore password and alias in a secure location
