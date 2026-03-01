// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapVoice",
    platforms: [.iOS(.v15)],
    products: [
        .library(
            name: "CapVoice",
            targets: ["CapVoicePlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0"),
        // Moonshine Voice on-device ASR SDK
        // Provides real-time streaming and one-shot speech recognition
        .package(url: "https://github.com/moonshine-ai/moonshine-swift/", from: "0.0.49"),
    ],
    targets: [
        .target(
            name: "CapVoicePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                .product(name: "MoonshineVoice", package: "moonshine-swift"),
            ],
            path: "ios/Sources/CapVoicePlugin"),
        .testTarget(
            name: "CapVoicePluginTests",
            dependencies: ["CapVoicePlugin"],
            path: "ios/Tests/CapVoicePluginTests")
    ]
)
