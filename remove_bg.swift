import Foundation
import Vision
import CoreImage
import AppKit

guard CommandLine.arguments.count >= 3 else {
  fputs("Usage: remove_bg.swift <input> <output>\n", stderr)
  exit(1)
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])

guard let inputImage = NSImage(contentsOf: inputURL) else {
  fputs("Failed to load input image\n", stderr)
  exit(1)
}

guard
  let tiffData = inputImage.tiffRepresentation,
  let bitmap = NSBitmapImageRep(data: tiffData),
  let cgImage = bitmap.cgImage
else {
  fputs("Failed to create CGImage\n", stderr)
  exit(1)
}

let ciImage = CIImage(cgImage: cgImage)
let request = VNGeneratePersonSegmentationRequest()
request.qualityLevel = .accurate
request.outputPixelFormat = kCVPixelFormatType_OneComponent8

let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
do {
  try handler.perform([request])
} catch {
  fputs("Vision request failed: \(error)\n", stderr)
  exit(1)
}

guard
  let observation = request.results?.first as? VNPixelBufferObservation
else {
  fputs("No segmentation result\n", stderr)
  exit(1)
}

let maskImage = CIImage(cvPixelBuffer: observation.pixelBuffer)
let scaleX = ciImage.extent.width / maskImage.extent.width
let scaleY = ciImage.extent.height / maskImage.extent.height
let scaledMask = maskImage.transformed(by: CGAffineTransform(scaleX: scaleX, y: scaleY))

let clearBG = CIImage(color: .clear).cropped(to: ciImage.extent)
let blend = CIFilter.blendWithMask()
blend.inputImage = ciImage
blend.backgroundImage = clearBG
blend.maskImage = scaledMask

guard let outputCI = blend.outputImage else {
  fputs("Failed to blend image\n", stderr)
  exit(1)
}

let context = CIContext(options: nil)
guard let outCG = context.createCGImage(outputCI, from: outputCI.extent) else {
  fputs("Failed to render output image\n", stderr)
  exit(1)
}

let outputRep = NSBitmapImageRep(cgImage: outCG)
guard let pngData = outputRep.representation(using: .png, properties: [:]) else {
  fputs("Failed to encode PNG\n", stderr)
  exit(1)
}

do {
  try pngData.write(to: outputURL)
} catch {
  fputs("Failed to write output image: \(error)\n", stderr)
  exit(1)
}
