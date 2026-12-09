plugins {
  id("com.android.application")
}

android {
  namespace = "id.villarevolution.app"
  compileSdk = 37

  defaultConfig {
    applicationId = "id.villarevolution.app"
    minSdk = 26
    targetSdk = 37
    versionCode = 1
    versionName = "2.0.0"
  }

  buildTypes {
    debug {
      isDebuggable = true
    }
    release {
      isMinifyEnabled = false
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

dependencies {
  implementation("androidx.core:core-ktx:1.19.1")
  implementation("androidx.activity:activity-ktx:1.13.0")
}
