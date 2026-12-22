# YouTube Ask TL;DR

[Install or update in Violentmonkey](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload YouTube in that browser. This runs on desktop and mobile YouTube websites, not in the native app.

Version 0.3 replaces video previews with a short **Comment recap** under supported feed cards. It uses only the first batch of YouTube's Top comments, up to 20 actual top-level comments. Automatic recaps do not scroll, load further batches, expand replies, open watch tabs, or fall back to summarizing video/audio. Top is YouTube's order, not a separate sort by like count. If comments are disabled or can't be read, the card says so instead of inventing a recap. The label shows the number of comments used and the recap starts with the most useful specific takeaway from the comments. Recaps group concrete details into useful themes, strongest first. They usually aim for two or three short bullets (roughly 45–75 English words per batch), with room for a distinct extra point and no hard cut-off. Thin batches are shorter. Interesting trivia, scene details, callbacks, and production anecdotes are welcome even if they are not actionable. When useful, takeaways keep concrete steps, outcomes, caveats, or timestamps; generic reaction summaries are skipped.

Your existing Gemini key stays saved. Choose **Enable comment recaps** once because the inputs changed. After enabling, the script sends sampled public comment text, without author metadata, to your existing Gemini project. Nothing enables billing. Use a Free tier key to avoid charges. The script limits itself to three concurrent jobs and eight ordinary starts per 61 seconds per tab. Recaps are cached for up to a day; old video previews are never reused. Hadzy is not needed.

**Search results (v0.3.55):** On supported video and Shorts cards, filtered and unfiltered results keep their selected filters. While an automatic recap is waiting, use **Recap comments** to request that result. If YouTube returns an unreadable comment batch, **Retry recap** is available without refreshing; explicitly disabled comments are not retried. Search recap controls do not load more videos.

**Mobile Home (v0.3.61)** prioritizes visible cards, then nearby cards added by **Load more videos**. During the first 30 seconds of a burst, it holds the last two automatic starts for these videos. Unused capacity returns to background cards. The limits stay at three simultaneous comment jobs and eight normal starts per 61 seconds. When all starts are used, queued cards show a waiting message and the scheduler checks the viewport again when capacity returns.

**Mobile feed:** On supported regular Home and Subscriptions mobile video cards, the recap renders below the whole native metadata block at the card’s full width. Recap points render as separate list items. A long one-line saved recap may be split at safe sentence boundaries without shortening its text or requesting it again. A thin batch does not show a warning; **Scan more comments** appears only if the first batch supplied a verified next batch. It never pages automatically.

**Load more videos (mobile):** On mobile YouTube Home, Subscriptions, and channel video feeds, when the supported native video continuation is present, scroll to **Load more videos** and click to open one batch of video cards. Previously loaded cards and comment recaps are unaffected. Watch pages, search, Shorts, and unsupported layouts keep YouTube’s normal behavior.

**Video recap:** Tap **Recap video** under the comment recap on a supported regular video card or watch page. This sends the canonical URL of a verified public video to the selected Gemini model only, never to OpenRouter. One paragraph, at most 50 words, cached separately by video and language. Scrolling never requests a video recap; private/unlisted, unverified, or over-limit videos are not submitted. Use a [Gemini Free Tier key](https://aistudio.google.com/docs/video-understanding#youtube); Google’s separate daily video limits apply.

**Watch page:** The recap also appears just below the player on regular YouTube video pages, above the comments. Opening a video with a saved recap reuses it without another model request. A missing recap uses the same public-comments and free-tier rules, only for the video you opened. The watch-page **Recap detail** menu (also in Violentmonkey’s script menu) offers **Short** (default), **Balanced**, and **Detailed**. Each setting has its own cache. This is for YouTube in a browser, not the native phone app.

**Mobile comment loading:** When mobile watch HTML omits the comment list, the script may make one anonymous same-site setup request for the verified public video before reading the first batch. This does not load extra comment batches.

**Recap more comments (v0.3.12):** Keeps the first recap visible and adds a separate **Next comments** overview directly below it. Only the next unseen top-level comments (up to 20) go into the second recap; it never replaces the first with a combined 40-comment summary. It reads at most one extra batch, only on click. The button can hide or reopen the cached next recap without another request. Empty or unreadable batches leave the first recap alone.

**Comment models** — With **Helium for comments**, the script tries Helium, 3.5 Flash-Lite, Hydrogen and 3.8 Flash in that order when a model runs out of quota or becomes unavailable. They share the existing Google project and reuse the same cleaned comments for that video. **Flash-Lite only** excludes all other models. The script skips models on cooldown and queues eligible retries while the page stays open. The displayed time is the earliest retry, subject to request limits. Free tiers have limits. Use a free-tier project to avoid charges.

**Local fallback** — The phone receives a small sample of public comments and the video title for context before optional OpenRouter backups. The queue handles one phone request at a time per page. Summaries need supporting comment IDs and pass checks for copied comments, unsupported figures and off-topic reactions. Tutorial summaries need a practical detail. Older unchecked phone results are ignored. Video permissions are unchanged.

Use **Pair on-phone comment backup** in the userscript menu, then **Test on-phone comment backup**. The script accepts the local model service’s 48-character hex pairing key or an eight-digit, single-use code from a compatible temporary pairing helper on `127.0.0.1:37355`. Pair each script separately. The key stays in userscript storage. Use **Disable on-phone comment backup** to forget it. Flash-Lite-only mode excludes the phone.

The local service needs to be running and reachable at `http://127.0.0.1:37354/v1/chat/completions` as `qwen-phone`. With an already authorized Android device, `adb forward tcp:37354 tcp:37354` connects the desktop to the phone’s loopback port. Reconnect after an ADB disconnect and restart the model if Android stops it. Keep the server bound to loopback and require authentication. The script installs no model. Processing uses phone resources and may be slower with the screen off or multiple requests queued.

**Optional automatic backups:** Select **Enable free model backups / set OpenRouter key** once in the userscript menu. In Helium first mode, if the Gemini routes are unavailable, the script can try Qwen, then Gemma if Qwen fails. All attempts reuse the same cleaned sample; model failover never loads more YouTube comments. Both backups are pinned to free variants with zero cost limits. Shared OpenRouter key, billing, or quota errors stop the chain; missing comments never start it. If you previously enabled Qwen, select the menu once to allow Gemma too; your saved key is reused.

If YouTube omits the comment client version, the script can reuse a recent version confirmed for the very same YouTube site and client. Recent public client settings survive a page reload. Go deeper can reuse a first batch already confirmed for that video and still checks that the video is public before fetching more.

Transcript copy, video-link copy, and the desktop progress-bar feature are unchanged.

Run the search and comment fallback checks without API credentials.

```sh
node --check youtube-ask-tldr.user.js
node tests/test_search_recap.cjs
node tests/test_comment_backups.cjs
```
