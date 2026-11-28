# YouTube TL;DR

[Install or update in your userscript manager](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload desktop YouTube or **m.youtube.com** in that browser. The script does not run in the native YouTube app. Updating the existing script keeps its key and saved previews in the same browser profile.

On Home, Subscriptions, and other supported feeds, previews appear as one short paragraph under each supported loaded video card. No clicks per video, watch pages, new tabs, autoplay, or auto-scrolling. Existing opt-in carries over. Otherwise, use the one-time setup under the first unsummarized card or **Toggle auto TL;DRs** in the userscript menu. A key is required in this script’s storage, which other userscripts cannot share.

This sends the canonical public video URL to the [Gemini video input API](https://ai.google.dev/gemini-api/docs/video-understanding#youtube) using Gemini 3.8 Flash. For no charges, use a key tied to a **Free tier** project in AI Studio; this script does not enable billing, create keys, change projects, or switch models. Auto previews run one at a time in the foreground. Cached previews don't use API quota. Unsupported videos may not have a preview; summaries are not guessed from titles or thumbnails.

After a temporary service or network error, the script retries once, then pauses if it still fails. Rate limits and access errors pause immediately. Check the displayed reason and use **Resume auto TL;DRs** in the userscript menu when ready.
