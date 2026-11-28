// ==UserScript==
// @name         YouTube Ask TL;DR
// @namespace    local.youtube-ask-tldr
// @version      0.2.18
// @homepageURL  https://github.com/mongkokman91/youtube-ask-tldr
// @updateURL    https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.meta.js
// @downloadURL  https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js
// @description  Show a short Gemini video preview directly under YouTube feed cards.
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @noframes
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      generativelanguage.googleapis.com
// ==/UserScript==
