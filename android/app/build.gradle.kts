import java.security.SecureRandom
import java.util.Properties

plugins {
  alias(libs.plugins.android.application)
}

// Automatically generate a persistent release keystore on first build if missing.
// Existing keystore files are NEVER overwritten so Play Store updates keep the same key.
val keystoreFile = rootProject.file("keystore.properties")
val defaultJksFile = rootProject.file("auto-release-keystore.jks")
if (!keystoreFile.exists()) {
  val chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  val rng = SecureRandom()
  val generatedPassword = (1..20).map { chars[rng.nextInt(chars.length)] }.joinToString("")
  val keyAliasName = "hashi-release"

  if (!defaultJksFile.exists()) {
    val keytoolExe = File(System.getProperty("java.home"), "bin/keytool" +
      if (System.getProperty("os.name").lowercase().contains("win")) ".exe" else "")

    val execResult = providers.exec {
      commandLine(
        keytoolExe.absolutePath,
        "-genkeypair",
        "-noprompt",
        "-keystore", defaultJksFile.absolutePath,
        "-storetype", "PKCS12",
        "-keyalg", "RSA",
        "-keysize", "2048",
        "-validity", "10000",
        "-alias", keyAliasName,
        "-storepass", generatedPassword,
        "-keypass", generatedPassword,
        "-dname", "CN=Solitary Hashi, OU=Mobile, O=J-Game, L=Seoul, C=KR"
      )
      isIgnoreExitValue = true
    }
    val exitCode = execResult.result.get().exitValue
    if (exitCode != 0) {
      throw GradleException(
        "Failed to auto-generate release keystore (exit=$exitCode):\n" +
          execResult.standardError.asText.get()
      )
    }
  }

  keystoreFile.writeText(
    """
    # Auto-generated release signing config (DO NOT COMMIT TO GIT - BACK UP SAFELY!)
    storeFile=${defaultJksFile.name}
    storePassword=$generatedPassword
    keyAlias=$keyAliasName
    keyPassword=$generatedPassword
    """.trimIndent() + "\n"
  )
  logger.lifecycle("[Signing] Auto-generated ${defaultJksFile.name} and keystore.properties")
}

val keystoreProps = Properties()
if (keystoreFile.exists()) {
  keystoreFile.inputStream().use { keystoreProps.load(it) }
}

// Optional real AdMob IDs: create android/admob.properties (falls back to official Google test IDs)
val admobProps = Properties()
val admobFile = rootProject.file("admob.properties")
if (admobFile.exists()) {
  admobFile.inputStream().use { admobProps.load(it) }
}

// Official Google AdMob Test IDs (safe for development & testing)
val testAppId = "ca-app-pub-3940256099942544~3347511713"
val testBannerId = "ca-app-pub-3940256099942544/9214589741"
val testInterstitialId = "ca-app-pub-3940256099942544/1033173712"
val testRewardedId = "ca-app-pub-3940256099942544/5224354917"

val releaseAppId = admobProps.getProperty("ADMOB_APP_ID", testAppId)
val releaseBannerId = admobProps.getProperty("ADMOB_BANNER_ID", testBannerId)
val releaseInterstitialId = admobProps.getProperty("ADMOB_INTERSTITIAL_ID", testInterstitialId)
val releaseRewardedId = admobProps.getProperty("ADMOB_REWARDED_ID", testRewardedId)

android {
  namespace = "com.axiomtrine.game.honjahashi"
  compileSdk = 36

  defaultConfig {
    applicationId = "com.axiomtrine.game.honjahashi"
    minSdk = 24
    targetSdk = 36
    versionCode = 1
    versionName = "1.0.0"
  }

  signingConfigs {
    if (keystoreFile.exists()) {
      create("release") {
        storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
        storePassword = keystoreProps.getProperty("storePassword")
        keyAlias = keystoreProps.getProperty("keyAlias")
        keyPassword = keystoreProps.getProperty("keyPassword")
      }
    }
  }

  buildTypes {
    debug {
      manifestPlaceholders["admobAppId"] = testAppId
      buildConfigField("String", "ADMOB_BANNER_ID", "\"$testBannerId\"")
      buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\"$testInterstitialId\"")
      buildConfigField("String", "ADMOB_REWARDED_ID", "\"$testRewardedId\"")
    }
    release {
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(
        getDefaultProguardFile("proguard-android-optimize.txt"),
        "proguard-rules.pro"
      )
      manifestPlaceholders["admobAppId"] = releaseAppId
      buildConfigField("String", "ADMOB_BANNER_ID", "\"$releaseBannerId\"")
      buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\"$releaseInterstitialId\"")
      buildConfigField("String", "ADMOB_REWARDED_ID", "\"$releaseRewardedId\"")
      if (keystoreFile.exists()) {
        signingConfig = signingConfigs.getByName("release")
      }
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  buildFeatures {
    buildConfig = true
    compose = false
    aidl = false
    shaders = false
  }

  packaging {
    resources {
      excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
  }
}

kotlin {
  jvmToolchain(17)
}

dependencies {
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.appcompat)
  implementation(libs.androidx.webkit)
  implementation(libs.google.play.services.ads)
  implementation(libs.google.ump)

  testImplementation(libs.junit)
}
