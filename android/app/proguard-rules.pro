# R8 / ProGuard rules for Acharya Dhunro Pasal (Capacitor Android)

# Keep WebView @JavascriptInterface bridge methods intact
-keepattributes JavascriptInterface, *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.acharya.dhunropasal.MainActivity$AndroidAppBridge {
    public *;
}

# Keep Capacitor bridge, plugins, and reflective annotations
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class org.apache.cordova.** { *; }

# Keep AndroidX WebKit classes used by Capacitor WebView
-keep class androidx.webkit.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn com.getcapacitor.**
