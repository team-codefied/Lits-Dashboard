package com.litsapp.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Keep the layout as designed: Android otherwise scales WebView text by the phone's font-size setting,
        // which pushes text out of the cards. The app's own text sizes already follow the designs.
        if (getBridge() != null) getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
