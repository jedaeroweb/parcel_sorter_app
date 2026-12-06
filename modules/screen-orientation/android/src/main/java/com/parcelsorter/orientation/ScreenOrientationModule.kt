package com.parcelsorter.orientation

import android.content.pm.ActivityInfo
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil

class ScreenOrientationModule(context: ReactApplicationContext) :
    NativeScreenOrientationSpec(context) {

  override fun getName(): String = NAME

  override fun lockLandscape() {
    setOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE)
  }

  override fun unlock() {
    setOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED)
  }

  private fun setOrientation(orientation: Int) {
    val activity = reactApplicationContext.currentActivity ?: return
    UiThreadUtil.runOnUiThread { activity.requestedOrientation = orientation }
  }

  companion object {
    const val NAME = NativeScreenOrientationSpec.NAME
  }
}
