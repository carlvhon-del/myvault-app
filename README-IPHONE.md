# MyVault – iPhone-installable starter

## What this is
A small offline-first Progressive Web App starter. It has four tabs:
- Passwords
- Notes
- To Do
- Travel

All vault records are encrypted together using AES-256-GCM. The encryption key is derived from the master password using PBKDF2-SHA-256 (310,000 iterations) and a random salt. The master password is not stored. The encrypted vault is stored in this browser's local storage. The service worker caches the app shell for offline launching.

## Important limitations — read before using
This is a prototype starter, not a security-audited password manager. Do not store real banking, email, or other important credentials until the implementation has been independently reviewed and tested.

- There is no password recovery. If the master password is forgotten, the vault cannot be decrypted.
- Data is stored only in this Safari/PWA installation on this device. Clearing website data, removing the app, or browser storage eviction may permanently delete the vault. Export/backup is not implemented yet.
- There is no iCloud sync or cross-device sync.
- The app locks when the page is hidden and requires the master password again. It does not use Face ID; Safari web apps do not offer the same native app authentication integration as a Swift app.
- Clipboard copying may be restricted by iOS/browser permissions.
- Offline use requires the app to have been opened online at least once so its service worker can cache the app shell.
- Hosting must use HTTPS for service workers and secure Web Crypto APIs.
- The app does not send vault data to a server; host only these static app files.

## Install on iPhone 15 Pro Max
1. Host the contents of this folder at an HTTPS address. A static host such as GitHub Pages, Netlify, or Cloudflare Pages can be used.
2. Open the HTTPS address in Safari on the iPhone.
3. Wait for the app to load completely once while online.
4. Tap Safari's Share button.
5. Choose **Add to Home Screen**. If shown, enable **Open as Web App**, then tap **Add**.
6. Launch MyVault from the new Home Screen icon.
7. Create a strong master password. Keep it somewhere safe; it cannot be recovered.

## Hosting options
Upload the contents of this folder (not the ZIP itself) to a static HTTPS host. For example, with GitHub Pages, create a repository, upload these files to its root, enable Pages in repository settings, then open the published HTTPS URL in Safari. Do not put any real passwords into a demo or test deployment.

## Files
- index.html: app screens and navigation
- styles.css: minimalist responsive styling
- app.js: vault encryption and app functionality
- sw.js: offline app-shell cache
- manifest.webmanifest: home-screen app metadata
- icon-192.png / icon-512.png: app icons
