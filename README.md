# SpoilerShield

A Chrome extension that hides potential spoilers on Reddit, X, and YouTube. Choose a topic, set how closely a post has to match, and reveal individual posts when you want to see them. Filtering runs in your browser.

[Download SpoilerShield for Chrome](https://github.com/Sotelo1789/spoiler-shield/releases/download/v0.2.0/SpoilerShield-0.2.0.zip) · [Build from source](#build-and-test)

![SpoilerShield settings with topic filters, media masking, and per-site controls](docs/settings.png)

## Install in desktop Chrome

1. Download the extension ZIP above and extract it to a folder you plan to keep.
2. Open `chrome://extensions`, turn on **Developer mode**, and click **Load unpacked**. Choose the extracted folder containing `manifest.json`.
3. Pin SpoilerShield and open **All settings**. Edit or disable the sample movie topic, then add your own. The sample starts in Strict mode with media masking enabled.
4. Reload any open feed tabs. Check the popup for coverage. If it says **Check protection**, review Chrome’s extension permissions and reload the page.

Click **Watched** to stop filtering a topic. A planned viewing date is only a reminder. To turn filtering off at a specific time, set an automatic end time.

## How it works

A content script starts as the page loads. It reads text, links, and media labels from recognized feed items, checks them against your rules, and replaces matching posts with a **Reveal anyway** button. It checks new posts as you scroll and rechecks cards when a site reuses them.

The extension uses TypeScript and Chrome Manifest V3. React powers the popup and settings page.

## Controls

- **Filter** checks recognized items. **Off** skips the site. **Lock site** hides the entire page while at least one topic is active. This is a visual cover. The site still loads and may run scripts. Global pause and disabling the last topic release all locks.
- **Reveal anyway** shows the entire item, including its media. **Show media** displays media in an otherwise allowed card. **Hide again** reverses either action. Editing a post, changing media or navigating can cancel the reveal.
- **Strict** checks the topic name, keywords, aliases, simple patterns, sources, related terms, common disguises and selected one-edit misspellings. False positives are intentional. **Balanced** requires two distinct related terms and skips fuzzy matching. **Permissive** skips related terms entirely. Explicit rules apply in every mode.
- **Exceptions** remove exact phrases from ordinary word matching in one topic. Blocked sources and patterns still apply. Sources use normalized links and available author or community metadata.
- **Hide unchecked media** applies across topics. Leaving it on can hide unrelated thumbnails, avatars, videos and player controls. It attempts to pause hidden media. Turning it off can expose spoilers in otherwise safe posts.
- **Clear cache** resets temporary decisions and reveals. The popup counts currently hidden or masked items in this tab, including unrelated media.

## Coverage and limits

| Site | Targeted surfaces |
| --- | --- |
| Reddit | Recognized feed cards, posts, comments and old Reddit entries |
| X / Twitter | Posts, replies, quotes inside a post, trend cards and selected suggestions |
| YouTube | Video cards, search results, Shorts, recommendations, comments and recognized player surfaces |

Site layouts change. A positive popup status means recognized items were found, with no guarantee that every surface is covered. Page titles in browser tabs, native apps, notifications, browser suggestions, some backgrounds, shadow DOM, frames and unfamiliar layouts can escape filtering. Reload tabs after changes to the installed extension. For higher confidence, set risky sites to **Lock site** in advance.

This version checks text and metadata. It does not understand plot meaning, read pixels, transcribe audio, or classify video frames.

## Privacy and permissions

Settings and chosen host locks stay in Chrome local storage. Temporary matching runs in the tab. A bounded memory cache holds up to 384 entries of at most 4,096 characters per tab. Revealed items retain their identity in memory until reset or removed. No captured posts, images or browsing history are written to disk by the extension or sent for inference.

The packaged manifest lists the exact built-in HTTPS hosts. The popup uses activeTab to identify the current page. For a different web host, choosing Lock site requests optional access to that scheme and hostname. Grant it only where you want a lock. Reload other open tabs on that host. Removing the lock requests removal of the optional permission. Restricted Chrome pages cannot be covered.

## Build and test

Use Node.js 24 and npm. The build writes the unpacked extension to `dist/`. Load that folder in Chrome if you build it yourself.

```sh
npm ci
npx playwright install chromium --no-shell
npm run check
```

The check runs Vitest, TypeScript, the Vite production build and Playwright in a temporary Chromium profile. The tests serve synthetic feed pages locally under the expected hostnames. The optional-lock test uses a separate temporary manifest with a simulated host grant. Run `npm run smoke` separately for public logged-out pages. This prints counts without saving feed text or media.

The browser tests exercise scrolling feeds with 500 inserted cards, recycled items, nested replies, media controls, and site locks. These tests use local fixtures. Live sites can change their layouts, and some content may briefly appear before filtering.

The source manifest is a build input. The build generates site-specific CSS and content script matches from src/sites.ts. Reload the extension in Chrome after rebuilding.

Chrome references include [content script timing](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [dynamic registration](https://developer.chrome.com/docs/extensions/reference/api/scripting) and [optional host permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions).
