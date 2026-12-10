# YouTube Ask TL;DR

[Install or update in Violentmonkey](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload YouTube in that browser. This runs on desktop and mobile YouTube websites, not in the native app.

Version 0.3 replaces video previews with a short **Comment recap** under supported feed cards. It uses only the first batch of YouTube's Top comments, up to 20 actual top-level comments. It does not scroll, load any further comment batches, expand replies, open watch tabs, or fall back to summarizing video/audio. Top is YouTube's order, not a separate sort by like count. If comments are disabled or can't be read, the card says so instead of inventing a recap. The label shows the number of comments used and the recap starts with the most useful specific takeaway from the comments. It shows one to three distinct actionable or insightful takeaways, strongest first, without a fixed word limit. When useful, takeaways keep concrete steps, outcomes, caveats, or timestamps; generic reaction summaries are skipped.

Your existing Gemini key stays saved. Choose **Enable comment recaps** once because the inputs changed. After enabling, the script sends sampled public comment text, without author metadata, to your existing Gemini project. Nothing enables billing. Use a Free tier key to avoid charges. The script limits itself to three concurrent jobs and eight ordinary starts per 61 seconds per tab. Recaps are cached for up to a day; old video previews are never reused. Hadzy is not needed.

Version 0.3.2 handles additional YouTube comment-client config formats. It still reads at most one native batch and never opens replies.

**Optional automatic backups:** Select **Enable free model backups / set OpenRouter key** once in the userscript menu. After a Gemini timeout, temporary error, or quota response, the script immediately tries Qwen, then Gemma if Qwen fails. All attempts reuse the same cleaned first batch; no more YouTube comments are loaded. Both backups are pinned to free variants with zero cost limits. Shared OpenRouter key, billing, or quota errors stop the chain; missing comments never start it. If you previously enabled Qwen, select the menu once to allow Gemma too; your saved key is reused.

Transcript copy, video-link copy, and the desktop progress-bar feature are unchanged.

Test the comment parser and request behavior without API credentials:

```sh
node --check youtube-ask-tldr.user.js
node test-comments.cjs
```
