package id.villarevolution.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

class MainActivity : Activity() {

  private lateinit var webView: WebView
  private lateinit var progressBar: ProgressBar
  private lateinit var offlinePanel: LinearLayout
  private lateinit var tabLabels: List<TextView>

  private val baseUrl = "https://villa.dragonsoof.xyz"
  private val startUrl = "$baseUrl/?client=android"

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_main)

    webView = findViewById(R.id.webView)
    progressBar = findViewById(R.id.progressBar)
    offlinePanel = findViewById(R.id.offlinePanel)

    val lblExplore: TextView = findViewById(R.id.lblExplore)
    val lblOrders: TextView = findViewById(R.id.lblOrders)
    val lblInstay: TextView = findViewById(R.id.lblInstay)
    val lblAccount: TextView = findViewById(R.id.lblAccount)
    tabLabels = listOf(lblExplore, lblOrders, lblInstay, lblAccount)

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
      userAgentString = "$userAgentString VillaRevolutionAndroid/2.0"
    }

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
        val host = request.url.host ?: ""
        val stayInApp = host.endsWith("dragonsoof.xyz") || host.endsWith("midtrans.com")
        if (stayInApp) return false
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        return true
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        offlinePanel.visibility = View.GONE
        webView.visibility = View.VISIBLE
        syncActiveTab(url ?: "")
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

    findViewById<TextView>(R.id.btnRefresh).setOnClickListener {
      offlinePanel.visibility = View.GONE
      webView.visibility = View.VISIBLE
      webView.reload()
    }
    findViewById<Button>(R.id.btnRetryOffline).setOnClickListener {
      offlinePanel.visibility = View.GONE
      webView.visibility = View.VISIBLE
      webView.loadUrl(startUrl)
    }

    findViewById<LinearLayout>(R.id.tabExplore).setOnClickListener { navigateRoute("/", 0) }
    findViewById<LinearLayout>(R.id.tabOrders).setOnClickListener { navigateRoute("/account", 1) }
    findViewById<LinearLayout>(R.id.tabInstay).setOnClickListener { navigateRoute("/instay", 2) }
    findViewById<LinearLayout>(R.id.tabAccount).setOnClickListener { navigateRoute("/login", 3) }

    webView.loadUrl(startUrl)
  }

  private fun navigateRoute(route: String, idx: Int) {
    highlightTab(idx)
    offlinePanel.visibility = View.GONE
    webView.visibility = View.VISIBLE
    val js = "if (window.vrNavigate) { window.vrNavigate('$route'); } else { window.location.href = '$baseUrl$route?client=android'; }"
    webView.evaluateJavascript(js, null)
  }

  private fun syncActiveTab(url: String) {
    val idx = when {
      url.contains("/account") -> 1
      url.contains("/instay") -> 2
      url.contains("/login") || url.contains("/admin") || url.contains("/staff") || url.contains("/superadmin") -> 3
      else -> 0
    }
    highlightTab(idx)
  }

  private fun highlightTab(activeIdx: Int) {
    val activeColor = Color.parseColor("#1B4332")
    val idleColor = Color.parseColor("#6E6861")
    tabLabels.forEachIndexed { idx, tv ->
      tv.setTextColor(if (idx == activeIdx) activeColor else idleColor)
      tv.setTypeface(null, if (idx == activeIdx) Typeface.BOLD else Typeface.NORMAL)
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
