# YouTube Ask TL;DR

[Install or update in Violentmonkey](https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js), then reload YouTube in that browser. This runs on desktop and mobile YouTube websites, not in the native app.

Version 0.3 replaces video previews with a short **Comment recap** under supported feed cards. It uses only the first batch of YouTube's Top comments, up to 20 actual top-level comments. It does not scroll, load any further comment batches, expand replies, open watch tabs, or fall back to summarizing video/audio. Top is YouTube's order, not a separate sort by like count. If comments are disabled or can't be read, the card says so instead of inventing a recap. The label shows the number of comments used and the recap starts with the most useful specific takeaway from the comments. It uses one compact paragraph without a fixed word limit.

Your existing Gemini key stays saved. Choose **Enable comment recaps** once because the inputs changed. After enabling, the script sends sampled public comment text, without author metadata, to your existing Gemini project. Nothing enables billing. Use a Free tier key to avoid charges. The script limits itself to three concurrent jobs and eight ordinary starts per 61 seconds per tab. Recaps are cached for up to a day; old video previews are never reused. Hadzy is not needed.

Version 0.3.2 handles additional YouTube comment-client config formats. It still reads at most one native batch and never opens replies.

**Optional Qwen backup:** In the userscript menu select **Enable Qwen free backup / set OpenRouter key**. This is off by default and requires its own key and consent. It receives the same cleaned public comment sample only after Gemini's daily cap or a second temporary failure. Minute limits still wait; missing comments and Gemini key or billing errors do not trigger it. The backup is pinned to Qwen's free model with zero price limits and no model substitution. A backup result is labeled; its key can be removed from the menu.

Transcript copy, video-link copy, and the desktop progress-bar feature are unchanged.

Test the comment parser and request behavior without API credentials:

```sh
node --check youtube-ask-tldr.user.js
node test-comments.cjs
```
