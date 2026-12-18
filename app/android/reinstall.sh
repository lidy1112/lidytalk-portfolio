#!/bin/bash

# Script to fix the "INSTALL_FAILED_UPDATE_INCOMPATIBLE" error
# by uninstalling the app and reinstalling it

echo "Fixing signature mismatch issue for com.lidy.lidytalk"
echo "Uninstalling existing app..."

# Uninstall the app from the connected device
adb uninstall com.lidy.lidytalk

# Check if uninstall was successful
if [ $? -eq 0 ]; then
    echo "App successfully uninstalled."
    echo "Installing new version..."
    
    # Navigate to project root (assuming script is run from android directory)
    cd ..
    
    # Install the app in release mode
    flutter install --release
    
    echo "Installation complete. Please check your device."
else
    echo "Failed to uninstall app. Make sure:"
    echo "1. A device is connected and detected by ADB"
    echo "2. The app is actually installed on the device"
    echo "3. You have the necessary permissions"
    echo ""
    echo "You can check connected devices with: adb devices"
fi