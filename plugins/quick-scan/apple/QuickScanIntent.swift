import AppIntents
import Foundation
#if !WIDGET_EXTENSION
import UIKit
#endif

let scanURL = URL(string: "__SCAN_URL__")!

// Compile in both targets so the system launches the foreground app to perform
// the intent. Deliver through its existing Expo linking path, including cold starts.
@available(iOS 18.0, *)
struct QuickScanIntent: AppIntent {
    static let title: LocalizedStringResource = "Quick Scan"
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        #if !WIDGET_EXTENSION
        let app = UIApplication.shared
        _ = app.delegate?.application?(app, open: scanURL, options: [:])
        #endif
        return .result()
    }
}
