package com.lidy.lidytalk

// Import necessary classes
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugins.GeneratedPluginRegistrant

// Change back to FlutterFragmentActivity for v1 plugin compatibility
class MainActivity : FlutterFragmentActivity() {
    // Add configureFlutterEngine to register v1 plugins
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        GeneratedPluginRegistrant.registerWith(flutterEngine)
    }
}
