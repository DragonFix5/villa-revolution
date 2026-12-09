package id.villarevolution.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.PorterDuff
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : Activity() {

  private data class NavTabSpec(val key: String, val label: String, val iconRes: Int)

  private lateinit var webView: WebView
  private lateinit var progressBar: ProgressBar
  private lateinit var offlinePanel: LinearLayout
  private lateinit var statusBarSpacer: View
  private lateinit var bottomNavContainer: LinearLayout

  private lateinit var tabContainers: List<LinearLayout>
  private lateinit var tabPills: List<FrameLayout>
  private lateinit var tabIcons: List<ImageView>
  private lateinit var tabLabels: List<TextView>

  private var currentRole = "guest"
  private var currentSpecs: List<NavTabSpec> = emptyList()
  private var currentBrandColor = Color.parseColor("#1B4332")

  private val baseUrl = "https://villa.dragonsoof.xyz"
  private val startUrl = "$baseUrl/?client=android"

  inner class AndroidBridge {
    @JavascriptInterface
    fun setThemeColor(hex: String) {
      runOnUiThread {
        try {
          val parsed = Color.parseColor(hex)
          currentBrandColor = parsed
          statusBarSpacer.setBackgroundColor(parsed)
          @Suppress("DEPRECATION")
          window.statusBarColor = parsed
        } catch (_: Exception) {
        }
      }
    }

    @JavascriptInterface
    fun setRoleMode(role: String, activeTab: String) {
      runOnUiThread {
        applyRoleNav(role, activeTab)
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_main)

    statusBarSpacer = findViewById(R.id.statusBarSpacer)
    bottomNavContainer = findViewById(R.id.bottomNavContainer)
    webView = findViewById(R.id.webView)
    progressBar = findViewById(R.id.progressBar)
    offlinePanel = findViewById(R.id.offlinePanel)

    val insetsController = WindowCompat.getInsetsController(window, window.decorView)
    insetsController.isAppearanceLightStatusBars = false
    insetsController.isAppearanceLightNavigationBars = true

    ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.rootContainer)) { _, insets ->
      val sys = insets.getInsets(WindowInsetsCompat.Type.systemBars())
      val lp = statusBarSpacer.layoutParams
      if (lp.height != sys.top) {
        lp.height = sys.top
        statusBarSpacer.layoutParams = lp
      }
      bottomNavContainer.setPadding(0, 0, 0, sys.bottom)
      insets
    }

    tabContainers = listOf(
      findViewById(R.id.tab0),
      findViewById(R.id.tab1),
      findViewById(R.id.tab2),
      findViewById(R.id.tab3)
    )
    tabPills = listOf(
      findViewById(R.id.pill0),
      findViewById(R.id.pill1),
      findViewById(R.id.pill2),
      findViewById(R.id.pill3)
    )
    tabIcons = listOf(
      findViewById(R.id.ic0),
      findViewById(R.id.ic1),
      findViewById(R.id.ic2),
      findViewById(R.id.ic3)
    )
    tabLabels = listOf(
      findViewById(R.id.lbl0),
      findViewById(R.id.lbl1),
      findViewById(R.id.lbl2),
      findViewById(R.id.lbl3)
    )

    val cm = CookieManager.getInstance()
    cm.setAcceptCookie(true)
    cm.setAcceptThirdPartyCookies(webView, true)

    webView.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      databaseEnabled = true
      loadWithOverviewMode = true
      useWideViewPort = true
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      mediaPlaybackRequiresUserGesture = false
      userAgentString = "$userAgentString VillaRevolutionAndroid/2.1"
    }

    webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

    webView.webChromeClient = object : WebChromeClient() {
      override fun onProgressChanged(view: WebView?, newProgress: Int) {
        if (newProgress >= 100) {
          progressBar.visibility = View.GONE
        } else {
          progressBar.visibility = View.VISIBLE
          progressBar.progress = newProgress
        }
      }
    }

    webView.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val url = request?.url?.toString() ?: return false
        if (url.lowercase().endsWith(".apk")) return true
        val host = request.url.host ?: ""
        val stayInApp = host.endsWith("dragonsoof.xyz") || host.endsWith("midtrans.com")
        if (stayInApp) return false
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        return true
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        offlinePanel.visibility = View.GONE
        webView.visibility = View.VISIBLE
      }

      override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?
      ) {
        if (request?.isForMainFrame == true) {
          offlinePanel.visibility = View.VISIBLE
          webView.visibility = View.GONE
        }
      }
    }

    findViewById<Button>(R.id.btnRetryOffline).setOnClickListener {
      offlinePanel.visibility = View.GONE
      webView.visibility = View.VISIBLE
      webView.loadUrl(startUrl)
    }

    tabContainers.forEachIndexed { idx, container ->
      container.setOnClickListener {
        val spec = currentSpecs.getOrNull(idx) ?: return@setOnClickListener
        highlightTab(idx)
        offlinePanel.visibility = View.GONE
        webView.visibility = View.VISIBLE
        val js = "if (window.vrSwitchRoleTab) { window.vrSwitchRoleTab('${spec.key}'); } else if (window.vrNavigate) { window.vrNavigate('/'); }"
        webView.evaluateJavascript(js, null)
      }
    }

    applyRoleNav("guest", "home")
    webView.loadUrl(startUrl)
  }

  private fun specsForRole(role: String): List<NavTabSpec> {
    return when (role) {
      "partner_admin" -> listOf(
        NavTabSpec("overview", "Ringkasan", R.drawable.ic_nav_chart),
        NavTabSpec("villas", "Unit", R.drawable.ic_nav_home),
        NavTabSpec("instay", "Layanan", R.drawable.ic_nav_bell),
        NavTabSpec("template", "Template", R.drawable.ic_nav_sliders)
      )
      "staff" -> listOf(
        NavTabSpec("checkin", "Verifikasi", R.drawable.ic_nav_qr),
        NavTabSpec("queue", "Antrean", R.drawable.ic_nav_calendar),
        NavTabSpec("logout", "Keluar", R.drawable.ic_nav_logout)
      )
      "super_admin" -> listOf(
        NavTabSpec("overview", "Mitra", R.drawable.ic_nav_building),
        NavTabSpec("finance", "Keuangan", R.drawable.ic_nav_chart),
        NavTabSpec("midtrans", "Midtrans", R.drawable.ic_nav_shield),
        NavTabSpec("logout", "Keluar", R.drawable.ic_nav_logout)
      )
      else -> listOf(
        NavTabSpec("home", "Jelajah", R.drawable.ic_nav_home),
        NavTabSpec("account", "Pesanan", R.drawable.ic_nav_calendar),
        NavTabSpec("instay", "Menginap", R.drawable.ic_nav_key),
        NavTabSpec("portal", "Akun", R.drawable.ic_nav_user)
      )
    }
  }

  private fun applyRoleNav(role: String, activeTab: String) {
    currentRole = role
    currentSpecs = specsForRole(role)
    var activeIdx = 0
    for (i in tabContainers.indices) {
      val spec = currentSpecs.getOrNull(i)
      if (spec == null) {
        tabContainers[i].visibility = View.GONE
      } else {
        tabContainers[i].visibility = View.VISIBLE
        tabLabels[i].text = spec.label
        tabIcons[i].setImageResource(spec.iconRes)
        if (spec.key == activeTab) activeIdx = i
      }
    }
    highlightTab(activeIdx)
  }

  private fun highlightTab(activeIdx: Int) {
    val activeColor = Color.parseColor("#1B4332")
    val idleColor = Color.parseColor("#78716C")
    val density = resources.displayMetrics.density
    val pillBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = 999f * density
      setColor(Color.parseColor("#E3F2EA"))
    }
    for (i in tabLabels.indices) {
      val isAct = i == activeIdx
      tabLabels[i].setTextColor(if (isAct) activeColor else idleColor)
      tabLabels[i].setTypeface(null, if (isAct) Typeface.BOLD else Typeface.NORMAL)
      tabPills[i].background = if (isAct) pillBg else null
      tabIcons[i].setColorFilter(if (isAct) activeColor else idleColor, PorterDuff.Mode.SRC_IN)
    }
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {
    if (webView.canGoBack()) {
      webView.goBack()
    } else {
      super.onBackPressed()
    }
  }
}
