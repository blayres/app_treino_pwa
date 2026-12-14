// Generates the Android "maskable" PWA icon (manifest purpose: maskable).
// Android crops icons into its own shape (circle, squircle…) and only the
// central circle (80% of the size) is always visible: full-bleed background,
// the icon's rounded corners hidden in it, the logo shrunk into the safe zone.
// Run on macOS when the icon changes:
//   swift scripts/generateMaskableIcon.swift assets/icons/icon-512.png assets/icons/icon-maskable-512.png 512
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
let a = CommandLine.arguments
let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!
let icon = CGImageSourceCreateImageAtIndex(src, 0, nil)!
let size = Int(a[3])!
// The icon's background colour, read from a pixel on its left edge (middle height).
let probe = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
  space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
probe.draw(icon, in: CGRect(x: -CGFloat(icon.width) * 0.06, y: -CGFloat(icon.height) * 0.5,
  width: CGFloat(icon.width), height: CGFloat(icon.height)))
let px = probe.data!.assumingMemoryBound(to: UInt8.self)
let bg = CGColor(srgbRed: CGFloat(px[0]) / 255, green: CGFloat(px[1]) / 255, blue: CGFloat(px[2]) / 255, alpha: 1)
print("background rgb(\(px[0]), \(px[1]), \(px[2]))")
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
  space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
ctx.setFillColor(bg)
ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
ctx.interpolationQuality = .high
// 74%: the logo's farthest corner stays inside the 80% safe circle.
let s = CGFloat(size) * 0.74
// Only the icon's inner square (11.5% in from each side, the logo is inside it):
// its antialiased rounded corners would leave a faint outline on the background.
let inset = 0.115
let iw = CGFloat(icon.width), ih = CGFloat(icon.height)
let inner = icon.cropping(to: CGRect(x: iw * inset, y: ih * inset, width: iw * (1 - 2 * inset), height: ih * (1 - 2 * inset)))!
let innerSize = s * CGFloat(1 - 2 * inset)
ctx.draw(inner, in: CGRect(x: (CGFloat(size) - innerSize) / 2, y: (CGFloat(size) - innerSize) / 2, width: innerSize, height: innerSize))
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
CGImageDestinationFinalize(dest)
