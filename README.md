# YouTube TL;DR

[Install or update in Violentmonkey](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload YouTube. The existing userscript name and installation identity are unchanged. Automatic updates use this repo.

On Home, Subscriptions, and other supported feeds, click **TL;DR** under a video title. The preview appears in the same card as one short paragraph using Gemini 3.8 Flash. No watch page, extra tab, embedded player, or autoplay.

Paste a Gemini API key the first time, or use **Set Gemini API key** in the userscript menu. Your key is saved in that browser's userscript storage, not in GitHub. It can be the same valid Gemini key you use elsewhere, but another userscript cannot read it. To generate previews without clicking individual cards, use **Toggle auto previews** in the userscript menu. It is off by default and covers supported video cards already loaded on your current YouTube page, including off-screen cards. Previews run one at a time in the foreground and pause on a Gemini rate-limit response. Saved previews don't consume requests. The script doesn't scroll or open videos.

The script sends the selected public video's canonical URL to Google's [Gemini video input API](https://ai.google.dev/gemini-api/docs/video-understanding#youtube) with a request for a concise, grounded preview. API limits and billing depend on the key's project. The key is sent to Gemini in a request header, not to YouTube. Private, unlisted, livestream, or unsupported videos may have no preview. The script does not guess from thumbnails or titles.
