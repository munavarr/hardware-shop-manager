# Platform notes

The supported path for the current app is Android/iOS with the native Expo SQLite driver.

Web support needs separate configuration before it can be treated as production-ready:

- Metro must include `.wasm` in `resolver.assetExts`.
- The dev and production hosts must send `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` headers so `SharedArrayBuffer` is available.
- Native `withExclusiveTransactionAsync()` calls must be replaced or isolated behind a web-compatible transaction strategy, because that API is not supported on web.

The app keeps the native transaction path intact while web support is deliberately documented as follow-up work.
