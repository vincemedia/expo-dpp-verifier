package __PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.TileService
import android.widget.RemoteViews

private fun Context.scanIntent() =
    Intent(Intent.ACTION_VIEW, Uri.parse("__SCAN_URL__"), this, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)

private fun Context.scanAction() = PendingIntent.getActivity(
    this, 0, scanIntent(), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
)

class QuickScanWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val views = RemoteViews(context.packageName, R.layout.quick_scan)
        views.setOnClickPendingIntent(R.id.quick_scan, context.scanAction())
        manager.updateAppWidget(ids, views)
    }
}

class QuickScanTile : TileService() {
    override fun onClick() {
        super.onClick()
        if (isLocked) unlockAndRun { launchScanner() } else launchScanner()
    }

    @Suppress("DEPRECATION")
    private fun launchScanner() {
        if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(scanAction())
        else startActivityAndCollapse(scanIntent())
    }
}
