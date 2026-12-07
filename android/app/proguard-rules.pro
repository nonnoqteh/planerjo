# ProGuard / R8 configuration for PlanerJo Release Android builds

-keepattributes *Annotation*

# Preserve JavascriptInterface class and all bridged methods exposed as window.PlanerjoNative
-keepclassmembers class ir.nonnoqteh.planerjo.MainActivity$AndroidThemeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ir.nonnoqteh.planerjo.MainActivity$AndroidThemeBridge { *; }
