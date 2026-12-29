package com.scottmangiapane.froggyflight;

import android.content.Context;
import android.media.AudioManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Tells the game whether the player has music of their own on. The answer includes the game's sound, so ask while it's silent. */
@CapacitorPlugin(name = "OtherMusic")
public class OtherMusicPlugin extends Plugin {

    @PluginMethod
    public void isPlaying(PluginCall call) {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        call.resolve(new JSObject().put("playing", audio != null && audio.isMusicActive()));
    }
}
