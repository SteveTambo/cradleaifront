package com.cradletechafrica.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Android 15+ (this app targets SDK 36) forces edge-to-edge layout
        // regardless of what the app asks for — the WebView draws under the
        // status/navigation bars no matter what. Must be called before
        // super.onCreate() (same requirement as androidx.activity's
        // enableEdgeToEdge()). Opting in explicitly here — instead of
        // leaving behavior to differ between "OS forces it" (35+) and
        // "OS doesn't" (<35) — is also what makes Chromium report real
        // system-bar values through env(safe-area-inset-*), which
        // layout.scss/toast.scss/etc. already rely on, instead of those
        // resolving to 0 while content still sits under the bars.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        registerPlugin(MwaPlugin.class);
        super.onCreate(savedInstanceState);

        // Only enable WebView debugging (chrome://inspect) on debug builds.
        // BuildConfig.DEBUG is false for assembleRelease, so this never ships
        // enabled in a production build submitted to the dApp Store.
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
    }
}
