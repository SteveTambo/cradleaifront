package com.cradletechafrica.app;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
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
