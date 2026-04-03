package com.miniphotovault.app

import android.media.ExifInterface
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ExifModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ExifModule"

    @ReactMethod
    fun getExifData(imagePath: String, promise: Promise) {
        try {
            // Strip the file:// prefix if present
            val normalizedPath = imagePath.removePrefix("file://")

            val exif = ExifInterface(normalizedPath)

            val date = exif.getAttribute(ExifInterface.TAG_DATETIME) ?: ""
            val device = exif.getAttribute(ExifInterface.TAG_MODEL) ?: ""
            val latitude = exif.getAttribute(ExifInterface.TAG_GPS_LATITUDE) ?: ""
            val longitude = exif.getAttribute(ExifInterface.TAG_GPS_LONGITUDE) ?: ""

            val result = Arguments.createMap().apply {
                putString("date", date)
                putString("device", device)
                putString("latitude", latitude)
                putString("longitude", longitude)
            }

            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("EXIF_ERROR", "Failed to read EXIF data: ${e.message}", e)
        }
    }
}
