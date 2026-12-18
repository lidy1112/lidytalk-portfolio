#!/bin/sh
# Run after flutter_launcher_icons when replacing assets/icon/icon.png.
set -eu
cd "$(dirname "$0")/.."
source_icon=assets/icon/icon.png
launch_dir=ios/Runner/Assets.xcassets/LaunchImage.imageset
sips -z 168 168 "$source_icon" --out "$launch_dir/LaunchImage.png" >/dev/null
sips -z 336 336 "$source_icon" --out "$launch_dir/LaunchImage@2x.png" >/dev/null
sips -z 504 504 "$source_icon" --out "$launch_dir/LaunchImage@3x.png" >/dev/null
for density in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  icon_dir="android/app/src/main/res/mipmap-$density"
  cp "$icon_dir/launcher_icon.png" "$icon_dir/ic_launcher.png"
done
