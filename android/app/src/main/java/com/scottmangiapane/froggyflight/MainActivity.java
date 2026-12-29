package com.scottmangiapane.froggyflight;

import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** The splash screen never outstays this, even if the page fails to load. */
    private static final long LONGEST_SPLASH_MS = 4000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        registerPlugin(OtherMusicPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // A flight can go a while between touches.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        WebView web = getBridge() == null ? null : getBridge().getWebView();
        if (web == null) return;
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        // Holding is how you fly, so it mustn't buzz or select anything.
        web.setLongClickable(false);
        web.setOnLongClickListener((v) -> true);
        web.setHapticFeedbackEnabled(false);
        // A TV remote's buttons go to whatever has focus, and there's no touch to give it any.
        web.requestFocus();

        long started = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(
            () -> web.getProgress() < 100 && SystemClock.uptimeMillis() - started < LONGEST_SPLASH_MS
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // The system bars come back after some dialogs, so hide them every time.
        if (hasFocus) goFullScreen();
        // The page isn't told about the notification shade, so pass it on; the game pauses.
        else if (getBridge() != null) getBridge().triggerWindowJSEvent("blur");
    }

    private void goFullScreen() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
