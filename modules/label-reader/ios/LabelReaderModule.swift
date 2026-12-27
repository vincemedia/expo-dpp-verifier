import ExpoModulesCore
import Vision

public class LabelReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LabelReader")

    AsyncFunction("lines") { (uri: String) throws -> [String] in
      guard let url = URL(string: uri), url.isFileURL,
        let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first,
        url.resolvingSymlinksInPath().path.hasPrefix(cache.resolvingSymlinksInPath().path + "/")
      else { throw CocoaError(.fileReadNoPermission) }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false
      try VNImageRequestHandler(url: url, options: [:]).perform([request])
      return (request.results ?? []).prefix(100).compactMap { $0.topCandidates(1).first?.string }
    }
  }
}
