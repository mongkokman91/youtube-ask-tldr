# YouTube Ask TL;DR

[Install or update in Violentmonkey](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload YouTube in that browser. This runs on desktop and mobile YouTube websites, not in the native app.

Version 0.3 replaces video previews with a short **Comment recap** under supported feed cards. It uses only the first batch of YouTube's Top comments, up to 20 actual top-level comments. Automatic recaps do not scroll, load further batches, expand replies, open watch tabs, or fall back to summarizing video/audio. Top is YouTube's order, not a separate sort by like count. If comments are disabled or can't be read, the card says so instead of inventing a recap. The label shows the number of comments used and the recap starts with the most useful specific takeaway from the comments. It shows one to three useful or interesting points, strongest first, without a fixed word limit. Interesting trivia, scene details, callbacks, and production anecdotes are welcome even if they are not actionable. When useful, takeaways keep concrete steps, outcomes, caveats, or timestamps; generic reaction summaries are skipped.

Your existing Gemini key stays saved. Choose **Enable comment recaps** once because the inputs changed. After enabling, the script sends sampled public comment text, without author metadata, to your existing Gemini project. Nothing enables billing. Use a Free tier key to avoid charges. The script limits itself to three concurrent jobs and eight ordinary starts per 61 seconds per tab. Recaps are cached for up to a day; old video previews are never reused. Hadzy is not needed.

**Go deeper (v0.3.6):** Click under a recap or a first-batch “No concrete takeaways” notice to sample up to 40 top-level comments on that video, using at most one extra native batch. A click gets priority over new automatic recaps and waits for a free slot if needed. There is no automatic expansion or reply loading. The original recap stays available via **Back to quick recap**, and remains in place if no more comments can be read.

**Optional automatic backups:** Select **Enable free model backups / set OpenRouter key** once in the userscript menu. After a Gemini timeout, temporary error, or quota response, the script immediately tries Qwen, then Gemma if Qwen fails. All attempts reuse the same cleaned sample; model failover never loads more YouTube comments. Both backups are pinned to free variants with zero cost limits. Shared OpenRouter key, billing, or quota errors stop the chain; missing comments never start it. If you previously enabled Qwen, select the menu once to allow Gemma too; your saved key is reused.

If YouTube omits the comment client version, the script can reuse a recent version confirmed for the very same YouTube site and client. Recent public client settings survive a page reload. Go deeper can reuse a first batch already confirmed for that video and still checks that the video is public before fetching more.

Transcript copy, video-link copy, and the desktop progress-bar feature are unchanged.

Test the comment parser and request behavior without API credentials:

```sh
node --check youtube-ask-tldr.user.js
node test-comments.cjs
```
