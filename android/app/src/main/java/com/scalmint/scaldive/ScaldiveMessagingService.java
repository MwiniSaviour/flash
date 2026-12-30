package com.scalmint.scaldive;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.speech.tts.TextToSpeech;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public class ScaldiveMessagingService extends FirebaseMessagingService {
    public static final String URGENT_CHANNEL_ID = "scaldive_urgent";
    public static final String UPDATES_CHANNEL_ID = "scaldive_updates";

    private static final String NOTIFICATION_TAG = "scaldive";
    private static final String ACTION_OPEN_NOTIFICATION = "com.scalmint.scaldive.OPEN_NOTIFICATION";
    private static final int BRAND_COLOR = 0xFFFC5303;

    private static final Object TTS_LOCK = new Object();
    private static final AtomicInteger SPEECH_UTTERANCE = new AtomicInteger();

    private static TextToSpeech tts;
    private static boolean ttsReady;
    private static boolean ttsFailed;
    private static boolean ttsInitializing;
    private static String pendingSpeech;

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        if (remoteMessage == null) return;
        Map<String, String> data = remoteMessage.getData();
        if (data == null || data.isEmpty()) return;

        String title = text(data.get("title"));
        String body = text(data.get("body"));
        RemoteMessage.Notification notification = remoteMessage.getNotification();
        if (title.isEmpty() && notification != null) title = text(notification.getTitle());
        if (body.isEmpty() && notification != null) body = text(notification.getBody());
        if (title.isEmpty() && body.isEmpty()) return;
        if (title.isEmpty()) title = getString(R.string.app_name);

        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
        createChannels(this);

        boolean urgent = isUrgent(data);
        if (!postNotification(data, title, body, urgent)) return;
        if (urgent && "true".equalsIgnoreCase(text(data.get("voiceAlert")))) {
            speakUrgent(getApplicationContext(), text(data.get("speakText")));
        }
    }

    private boolean postNotification(
        Map<String, String> data,
        String title,
        String body,
        boolean urgent
    ) {
        String kind = text(data.get("kind"));
        String refType = text(data.get("refType"));
        String refId = text(data.get("refId"));
        int notificationId = notificationId(kind, refType, refId);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setAction(ACTION_OPEN_NOTIFICATION);
        String url = text(data.get("url"));
        if (!url.isEmpty()) openIntent.putExtra("url", url);
        openIntent.setData(
            Uri.parse(
                "scaldive://notification/" +
                    Uri.encode(kind) +
                    "/" +
                    Uri.encode(refType) +
                    "/" +
                    Uri.encode(refId)
            )
        );
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            this,
            notificationId,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(
            this,
            urgent ? URGENT_CHANNEL_ID : UPDATES_CHANNEL_ID
        )
            .setSmallIcon(R.drawable.ic_stat_scaldive)
            .setColor(BRAND_COLOR)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(urgent ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(urgent ? NotificationCompat.CATEGORY_EVENT : NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true)
            .setContentIntent(contentIntent);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setDefaults(
                NotificationCompat.DEFAULT_SOUND |
                    NotificationCompat.DEFAULT_VIBRATE |
                    NotificationCompat.DEFAULT_LIGHTS
            );
            if (urgent) builder.setVibrate(new long[] { 0L, 350L, 200L, 350L });
        }
        try {
            NotificationManagerCompat.from(this).notify(NOTIFICATION_TAG, notificationId, builder.build());
            return true;
        } catch (SecurityException denied) {
            return false;
        }
    }

    private static int notificationId(String kind, String refType, String refId) {
        String key = refId.isEmpty()
            ? String.valueOf(System.currentTimeMillis())
            : kind + ":" + refType + ":" + refId;
        int id = key.hashCode() & 0x7fffffff;
        return id == 0 ? 1 : id;
    }

    private static boolean isUrgent(Map<String, String> data) {
        return (
            "high".equalsIgnoreCase(text(data.get("priority"))) ||
            "true".equalsIgnoreCase(text(data.get("voiceAlert")))
        );
    }

    private static String text(String value) {
        return value == null ? "" : value.trim();
    }

    public static void createChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(
            Context.NOTIFICATION_SERVICE
        );
        if (manager == null) return;

        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes soundAttributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        NotificationChannel urgent = new NotificationChannel(
            URGENT_CHANNEL_ID,
            context.getString(R.string.scaldive_urgent_channel_name),
            NotificationManager.IMPORTANCE_HIGH
        );
        urgent.setDescription(context.getString(R.string.scaldive_urgent_channel_description));
        urgent.setSound(soundUri, soundAttributes);
        urgent.enableVibration(true);
        urgent.setVibrationPattern(new long[] { 0L, 350L, 200L, 350L });
        urgent.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        urgent.setShowBadge(true);

        NotificationChannel updates = new NotificationChannel(
            UPDATES_CHANNEL_ID,
            context.getString(R.string.scaldive_updates_channel_name),
            NotificationManager.IMPORTANCE_DEFAULT
        );
        updates.setDescription(context.getString(R.string.scaldive_updates_channel_description));
        updates.setSound(soundUri, soundAttributes);
        updates.enableVibration(true);
        updates.setVibrationPattern(new long[] { 0L, 200L });
        updates.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        updates.setShowBadge(true);

        manager.createNotificationChannel(urgent);
        manager.createNotificationChannel(updates);
    }

    private static void speakUrgent(Context context, String text) {
        if (text == null || text.trim().isEmpty()) return;
        String phrase = text.trim();
        synchronized (TTS_LOCK) {
            if (ttsFailed) return;
            if (ttsReady && tts != null) {
                speakNowLocked(phrase);
                return;
            }
            pendingSpeech = phrase;
            if (ttsInitializing) return;
            ttsInitializing = true;
            try {
                tts = new TextToSpeech(context.getApplicationContext(), ScaldiveMessagingService::onTtsInit);
            } catch (RuntimeException unavailable) {
                ttsInitializing = false;
                ttsFailed = true;
                pendingSpeech = null;
                tts = null;
            }
        }
    }

    private static void onTtsInit(int status) {
        synchronized (TTS_LOCK) {
            ttsInitializing = false;
            if (status != TextToSpeech.SUCCESS || tts == null) {
                failTtsLocked();
                return;
            }
            int languageResult = tts.setLanguage(Locale.ENGLISH);
            if (
                languageResult == TextToSpeech.LANG_MISSING_DATA ||
                languageResult == TextToSpeech.LANG_NOT_SUPPORTED
            ) {
                failTtsLocked();
                return;
            }
            tts.setSpeechRate(1.02f);
            tts.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
            ttsReady = true;
            String phrase = pendingSpeech;
            pendingSpeech = null;
            if (phrase != null) speakNowLocked(phrase);
        }
    }

    private static void failTtsLocked() {
        ttsFailed = true;
        ttsReady = false;
        pendingSpeech = null;
        if (tts != null) {
            try {
                tts.shutdown();
            } catch (RuntimeException ignored) {}
            tts = null;
        }
    }

    private static void speakNowLocked(String text) {
        try {
            String utteranceId = "scaldive-alert-" + SPEECH_UTTERANCE.incrementAndGet();
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
        } catch (RuntimeException ignored) {}
    }
}
