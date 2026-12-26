import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        LaunchBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Keeps the launch screen's tray on top until the page has painted its own (src/launch/launchHtml.ts).
/// Without it the tray blinks: the page's first frame is empty.
final class LaunchBridgeViewController: CAPBridgeViewController {
    /// The message the page sends once its tray is on screen.
    private static let paintedMessage = "launchPainted"
    /// Once loading has ended, well or badly, the page gets this long to report before the tray goes anyway.
    /// Counted from then and not from the start: a slow phone would lose the tray while the page is still empty.
    private static let graceAfterLoading: TimeInterval = 1

    private var loading: NSKeyValueObservation?

    override func capacitorDidLoad() {
        guard let webView, let image = UIImage(named: "LaunchTray") else { return }

        let tray = UIImageView(image: image)
        tray.translatesAutoresizingMaskIntoConstraints = false
        webView.addSubview(tray)
        NSLayoutConstraint.activate([
            tray.centerXAnchor.constraint(equalTo: webView.centerXAnchor),
            tray.centerYAnchor.constraint(equalTo: webView.centerYAnchor)
        ])

        let removeTray = { [weak tray] in tray?.removeFromSuperview() ?? () }
        webView.configuration.userContentController.add(MessageListener(onMessage: removeTray), name: Self.paintedMessage)
        loading = webView.observe(\.isLoading, options: .new) { [weak self] _, change in
            guard change.newValue == false else { return }
            self?.loading = nil
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.graceAfterLoading, execute: removeTray)
        }
    }
}

private final class MessageListener: NSObject, WKScriptMessageHandler {
    private let onMessage: () -> Void

    init(onMessage: @escaping () -> Void) {
        self.onMessage = onMessage
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        onMessage()
    }
}
