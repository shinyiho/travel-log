import ExpoModulesCore
import Vision
import UIKit
import CoreImage

public class BgRemoverModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BgRemover")

    AsyncFunction("removeBackground") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          guard #available(iOS 17.0, *) else {
            throw BgRemoverError.unsupportedVersion
          }
          let image = try BgRemoverModule.loadImage(from: uri)
          let masked = try BgRemoverModule.makeMaskedImage(from: image)
          let outUrl = try BgRemoverModule.writePNG(masked)
          promise.resolve(outUrl.absoluteString)
        } catch {
          promise.reject(
            "ERR_BG_REMOVER",
            "Background removal failed: \(error.localizedDescription)"
          )
        }
      }
    }

    AsyncFunction("isSupported") { () -> Bool in
      if #available(iOS 17.0, *) { return true }
      return false
    }
  }

  private static func loadImage(from uri: String) throws -> UIImage {
    let url: URL
    if uri.hasPrefix("file://") {
      guard let u = URL(string: uri) else { throw BgRemoverError.invalidUri }
      url = u
    } else if uri.hasPrefix("/") {
      url = URL(fileURLWithPath: uri)
    } else if let u = URL(string: uri) {
      url = u
    } else {
      throw BgRemoverError.invalidUri
    }

    guard let data = try? Data(contentsOf: url),
          let image = UIImage(data: data) else {
      throw BgRemoverError.cannotLoadImage
    }
    return image
  }

  @available(iOS 17.0, *)
  private static func makeMaskedImage(from image: UIImage) throws -> CIImage {
    guard let cgImage = image.cgImage else {
      throw BgRemoverError.cannotConvert
    }
    let orientation = CGImagePropertyOrientation(image.imageOrientation)
    let handler = VNImageRequestHandler(
      cgImage: cgImage,
      orientation: orientation,
      options: [:]
    )
    let request = VNGenerateForegroundInstanceMaskRequest()
    try handler.perform([request])
    guard let observation = request.results?.first else {
      throw BgRemoverError.noForegroundDetected
    }
    let pixelBuffer = try observation.generateMaskedImage(
      ofInstances: observation.allInstances,
      from: handler,
      croppedToInstancesExtent: false
    )
    return CIImage(cvPixelBuffer: pixelBuffer)
  }

  private static func writePNG(_ image: CIImage) throws -> URL {
    let context = CIContext()
    guard let cg = context.createCGImage(image, from: image.extent) else {
      throw BgRemoverError.cannotEncode
    }
    let ui = UIImage(cgImage: cg)
    guard let png = ui.pngData() else {
      throw BgRemoverError.cannotEncode
    }
    let fileUrl = FileManager.default.temporaryDirectory
      .appendingPathComponent("bgr-\(UUID().uuidString).png")
    try png.write(to: fileUrl)
    return fileUrl
  }
}

private enum BgRemoverError: LocalizedError {
  case unsupportedVersion
  case invalidUri
  case cannotLoadImage
  case cannotConvert
  case noForegroundDetected
  case cannotEncode

  var errorDescription: String? {
    switch self {
    case .unsupportedVersion: return "Requires iOS 17 or later"
    case .invalidUri: return "Invalid URI"
    case .cannotLoadImage: return "Could not load the image"
    case .cannotConvert: return "Could not convert image to CGImage"
    case .noForegroundDetected: return "No foreground subject detected"
    case .cannotEncode: return "Could not encode the output image"
    }
  }
}

private extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .up: self = .up
    case .down: self = .down
    case .left: self = .left
    case .right: self = .right
    case .upMirrored: self = .upMirrored
    case .downMirrored: self = .downMirrored
    case .leftMirrored: self = .leftMirrored
    case .rightMirrored: self = .rightMirrored
    @unknown default: self = .up
    }
  }
}
