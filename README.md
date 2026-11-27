# YouTube Ask TL;DR

[Install or update YouTube Ask TL;DR](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js) in Violentmonkey or Tampermonkey, then reload YouTube while signed in. If you previously installed the ZIP prototype, confirm this as an update to the existing script to keep saved summaries. Future versions are checked by your userscript manager when automatic updates are enabled.

1. Open **Subscriptions**. A TL;DR box sits below each supported video title. Choose **Open video to summarize** to open its normal watch page in a new tab.
2. Choose **Summarize with YouTube Ask** below the video. The script opens the native **Ask about this video** panel and clicks its built-in **Summarize the video** button.
3. If the panel exposes an identifiable new assistant answer, its text appears below the video and on the matching feed card. Otherwise copy the completed summary from the native panel and use **Paste Ask answer manually → Save TL;DR** below the video. You can close the watch tab after the summary is saved.

It only asks one video at a time when you click on the watch page. Existing summaries appear on the feed without further requests. It does not make requests itself, call undocumented endpoints, use an API key, send text to another AI, or play videos in hidden tabs. Summaries are stored in the userscript manager's local storage in the current browser profile (no cross-device sync); use **Clear saved TL;DR** under a video to remove its saved summary.

YouTube shows Ask on select signed-in watch pages. This prototype expects English control labels and is intended for the desktop website; no guarantee for Shorts, native apps, or every video. The Ask panel layout can change. [YouTube Help: Ask on the watch page](https://support.google.com/youtube/answer/14110396).
