# Keep JavaScriptInterface methods exposed to WebView
-keepclassmembers class com.axiomtrine.game.honjakakuro.** {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*

# Keep RoomDatabase / WorkDatabase_Impl default constructors under R8 full mode
# (AdMob transitively includes room-runtime 2.2.5 whose consumer rule omits <init>())
-keep class * extends androidx.room.RoomDatabase {
    <init>();
}
-keep class androidx.work.impl.WorkDatabase_Impl {
    <init>();
}

