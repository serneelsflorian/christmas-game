# F0 test report: deploy and placeholder page

- Issue: [#11](https://github.com/serneelsflorian/christmas-game/issues/11)
- Tested build: commit `5fa75b5` (F0: scaffold, Pages deploy and placeholder page)
- Date: 2026-12-21, 15:00 CET
- Browser: Chrome on macOS, via Claude in Chrome
- Result: **PASS**

## Pass criteria

| # | Criterion | Result |
|---|-----------|--------|
| 1 | `https://serneelsflorian.github.io/christmas-game/` loads over HTTPS | Pass: HTTP 200, `https:`, HTTP/2 |
| 2 | `https://serneelsflorian.github.io/christmas-game/#abc123` loads over HTTPS | Pass: HTTP 200, hash kept as `#abc123` |
| 3 | Both render in a mobile viewport | Pass: 390x844, no horizontal overflow |
| 4 | No console errors from the page | Pass: none from the site (see note) |
| 5 | "Coming soon" page shows | Pass: gift illustration, "Something is being wrapped for you…", "Come back on 24 December to unwrap it.", "Merry Christmas!" |

## Steps

1. Opened the root URL in a new tab, checked protocol, title, text and viewport meta.
2. Loaded both URLs in 390x844 frames (iPhone-sized) and took a screenshot.
3. Opened `#abc123` directly, reloaded, and checked the navigation and resource entries and the console.

## Evidence

- Resources: `assets/index-D6rhaEmz.js` 200, `assets/index-Cl9e55gy.css` 200. No failed loads.
- Page title: "Something is being wrapped".
- Viewport meta: `width=device-width, initial-scale=1, viewport-fit=cover`.

![Mobile 390x844: root URL (left) and #abc123 (right)](mobile-390x844-both-urls.jpg)

![Desktop width, root URL](desktop-root.jpg)

## Notes

- Chrome would not shrink the window below about 500px wide, so the mobile check ran in same-origin 390x844 frames instead of a resized window. Layout is real at that width, but it is not a touch device emulation. A check on a real phone via QR is still worth doing before print.
- The only console errors seen came from a Chrome extension (`chrome-extension://…`), not from the site.
