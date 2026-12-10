package com.pagepace.reader;

import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MotionPreferences")
public class MotionPreferencesPlugin extends Plugin {
    @PluginMethod
    public void get(PluginCall call) {
        float animatorScale = Settings.Global.getFloat(
            getContext().getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f
        );
        JSObject result = new JSObject();
        result.put("reduced", animatorScale == 0f);
        call.resolve(result);
    }
}
