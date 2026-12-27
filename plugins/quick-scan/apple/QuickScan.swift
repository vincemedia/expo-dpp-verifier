import SwiftUI
import WidgetKit

// The widget never reads history or activates the camera. One static timeline
// entry is enough, even when the device changes appearance.
private struct ScanEntry: TimelineEntry {
    let date = Date()
}

private struct ScanProvider: TimelineProvider {
    func placeholder(in context: Context) -> ScanEntry { ScanEntry() }
    func getSnapshot(in context: Context, completion: @escaping (ScanEntry) -> Void) {
        completion(ScanEntry())
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ScanEntry>) -> Void) {
        completion(Timeline(entries: [ScanEntry()], policy: .never))
    }
}

private struct ScanView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var rendering
    @Environment(\.colorScheme) private var scheme

    private var background: some View {
        LinearGradient(
            colors: scheme == .dark
                ? [Color(red: 0.19, green: 0.25, blue: 0.58), Color(red: 0.07, green: 0.09, blue: 0.22)]
                : [Color(red: 0.21, green: 0.35, blue: 1), Color(red: 0.12, green: 0.21, blue: 0.8)],
            startPoint: .topLeading, endPoint: .bottomTrailing
        )
    }

    @ViewBuilder private var content: some View {
        if family == .accessoryCircular {
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: "qrcode.viewfinder").font(.title2.weight(.medium))
            }
        } else {
            VStack(spacing: 10) {
                Image(systemName: "qrcode.viewfinder")
                    .resizable().scaledToFit().frame(maxWidth: 65, maxHeight: 65)
                    .widgetAccentable()
                Text("Quick Scan")
                    .font(.headline.weight(.semibold))
                    .lineLimit(1).minimumScaleFactor(0.7)
            }
            .padding(6)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .foregroundStyle(rendering == .fullColor ? Color.white : Color.primary)
        }
    }

    var body: some View {
        Group {
            if #available(iOS 17.0, *) {
                content.containerBackground(for: .widget) { background }
            } else {
                content.background { if family == .systemSmall { background } }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Scan a product passport")
        .widgetURL(scanURL)
    }
}

private struct QuickScanWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "QuickScan", provider: ScanProvider()) { _ in ScanView() }
            .configurationDisplayName("Quick Scan")
            .description("Scan a product passport")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

@available(iOS 18.0, *)
private struct ScanControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "QuickScanControl") {
            ControlWidgetButton(action: QuickScanIntent()) {
                Label("Quick Scan", systemImage: "qrcode.viewfinder")
            }
        }
        .displayName("Quick Scan")
        .description("Scan a product passport")
    }
}

@main
struct QuickScanBundle: WidgetBundle {
    var body: some Widget {
        QuickScanWidget()
        if #available(iOS 18.0, *) { ScanControl() }
    }
}
