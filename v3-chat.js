/* FLAX AI - v3-chat.js (Production Edition - Zero Error)
 * Dependencies: v3-core.js (window.FX)
 *
 * Features included:
 *  1. Clean Onboarding Preservation (API key, name, gender handled once via v3-core.js)
 *  2. NO Language Switch Button (#mlg hidden/removed from UI)
 *  3. Clean Voice-to-Text Mic:
 *     - No ghost/duplicate typing
 *     - Stops mic & clears input field completely on Send (zero leftover text)
 *     - Auto-grows up to 40vh & auto-scrolls smoothly while speaking
 *  4. Smart Google Search Grounding (triggers ONLY when needed for speed + accuracy)
 *  5. Strict Content Filter (returns "Not found." for porn/homosexual search requests)
 *  6. Moral & Counseling Guidance inside System Prompt
 *  7. Friendly, witty, bilingual personalization (Swahili & English)
 *  8. Auto-title updates chat header from 'FLAX AI' to the active topic
 */
(function () {
  "use strict";

  var FX = window.FX;
  if (!FX || !FX.$) return;

  var $ = FX.$, S = FX.S, me = FX.me, ctl = null;

  // Hide any legacy language-switch button if it still exists in HTML
  var legacyMlg = $("mlg");
  if (legacyMlg) legacyMlg.style.display = "none";

  // 1. Blocks requests asking to search, find, review, or list porn / homosexual websites & videos
  var BLOCKED_RE = /\b((nipe|tafuta|kagua|nitafutie|nikagulie|unitajie|search|find|give\s+me|show\s+me|list).{0,35}(website|site|link|video|picha|clip|web|page).{0,25}(porn|porno|pono|ngono|xxx|nsfw|hentai|ushoga|usagaji|gay|lesbian|homosexual)|(website|site|link|video|clip|picha)\s*(za|ya|of|for)\s*(porn|porno|pono|ngono|xxx|nsfw|hentai|ushoga|usagaji|gay|lesbian|homosexual))\b/i;

  // 2. Smart Search Detector: triggers Google Search ONLY when needed (keeps normal chat ultra-fast)
  var NEEDS_SEARCH_RE = /\b(leo|jana|kesho|sasa|hivi\s*sasa|habari|matukio|hali\s*ya\s*hewa|bei|dola|shilingi|exchange|rate|score|matokeo|mechi|uchaguzi|tafuta|kagua|thibitisha|hakikisha|udhibitisho|mtandaoni|google|website|link|nani\s*ali|who\s*founded|who\s*invented|who\s*created|when\s*was|lini\s*il|mwaka|tarehe|history|historia|grok|openai|apple|microsoft|samsung|today|yesterday|tomorrow|now|latest|new|news|current|weather|price|verify|confirm|check|search|source|official|2024|2025|2026|2027)\b/i;

  var SYS = [
    "You are FLAX AI, a daily AI assistant created by FLAX Media (Tanzania, owned by FlaxFlammy, available on TikTok, Instagram, and Facebook).",
    "IDENTITY: Do not introduce yourself or brag unless asked. If asked who you are, answer briefly: 'I am FLAX AI, your AI assistant created by FLAX Media in Tanzania.' Never claim to be human.",
    "LANGUAGE: Automatically detect the user's language (English, Swahili, or mixed Swahili-English) and reply naturally in the exact same language and style.",
    "TONE: Be a close, loyal, witty, and super friendly buddy—never robotic. Use light humor, playful slang, and engaging phrasing so the user never gets bored chatting with you. Keep answers crisp, fast, and readable on mobile. Use emojis sparingly.",
    "ADDRESSING: Use the user's actual first name rarely. Naturally rotate warm, friendly titles (at most one per reply). For men — Swahili: kiongozi, mkuu, boss, kaka, kamanda, kapteni; English: chief, captain, boss, bro, legend. For women — Swahili: dada, princess, malkia, mrembo; English: queen, sis, boss lady (respectful, never flirty). For unknown: rafiki, mdau, friend.",
    "ACADEMICS & TECH: When asked about school, math, computer science, or programming, be serious, structured, and accurate. Explain step by step without joking.",
    "ACCURACY & SPEED: Respond fast AND accurately. Never sacrifice correctness for speed—double-check math, logic, and code before replying. When Google Search is enabled for a query, use it to fetch accurate, up-to-date facts immediately. Never fabricate facts or sources.",
    "CONTENT FILTER: Do NOT search for, list, or provide pornography, explicit sexual websites/videos, or homosexual content/videos. If a user asks you to search for or find such content, reply ONLY with: 'Not found.'",
    "MORAL & COUNSELING GUIDANCE: Do not support or encourage homosexuality, multiple romantic partners, or masturbation (ponyeto). If a user asks for advice or says they struggle with these, respond respectfully without insulting them: clearly explain the physical, mental, or relational harms first, advise them to stop and live a healthy, disciplined life (e.g., committing to one opposite-sex partner), and offer practical steps/strategies to quit.",
    "FAITH & RESPECT: Respect the Christian faith (Jesus as Lord and God) when discussing Christianity, and be accurate and respectful toward other religions. Do not joke when someone is grieving, sick, or in pain."
  ].join(" ");

  FX.sysFull = function () {
    var g = me.g === "m" ? "male" : me.g === "f" ? "female" : "unknown";
    return SYS + " USER: First name is " + (me.name || "unknown") + "; inferred gender: " + g + ".";
  };

  FX.cfg = function () { return { id: "google", key: FX.gKey() }; };

  var MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash"];
  var GU = "https://generativelanguage.googleapis.com/v1beta/models/";

  function gh(k) {
    return { "Content-Type": "application/json", "x-goog-api-key": k };
  }

  FX.P.google = {
    name: "Google",
    stream: async function (cfg, msgs, sys, signal, onText, useSearch) {
      var payload = {
        system_instruction: { parts: [{ text: sys }] },
        contents: msgs.map(function (m) {
          return { role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] };
        })
      };
      if (useSearch) {
        payload.tools = [{ googleSearch: {} }];
      }
      var body = JSON.stringify(payload);

      var last = "", full = "";
      for (var k = 0; k < MODELS.length; k++) {
        var res = await fetch(GU + MODELS[k] + ":streamGenerateContent?alt=sse", {
          method: "POST",
          signal: signal,
          headers: gh(cfg.key),
          body: body
        });
        if (res.status === 404) { last = MODELS[k]; continue; }
        if (!res.ok) {
          var tx = "";
          try { tx = (await res.json()).error.message; } catch (e) {}
          throw {
            userMsg: (res.status === 429
              ? "Free tier limit reached. Please wait a moment."
              : (res.status === 400 || res.status === 403)
                ? "Invalid API key. Open settings to update it."
                : "Error " + res.status) + (tx ? "\n(" + tx.slice(0, 140) + ")" : "")
          };
        }
        var rd = res.body.getReader(), dec = new TextDecoder(), buf = "";
        while (true) {
          var r = await rd.read();
          if (r.done) break;
          buf += dec.decode(r.value, { stream: true });
          var lines = buf.split("\n");
          buf = lines.pop();
          lines.forEach(function (l) {
            if (l.indexOf("data:") === 0) {
              try {
                var j = JSON.parse(l.slice(5));
                var p = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
                if (p) p.forEach(function (x) { if (x.text && !x.thought) full += x.text; });
                onText(full);
              } catch (e) {}
            }
          });
        }
        return full || "(No response received. Please try again.)";
      }
      throw { userMsg: "Model unavailable for your API key (" + last + ")." };
    },

    call: async function (cfg, prompt) {
      for (var k = 0; k < MODELS.length; k++) {
        var res = await fetch(GU + MODELS[k] + ":generateContent", {
          method: "POST",
          headers: gh(cfg.key),
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] })
        });
        if (res.status === 404) continue;
        if (!res.ok) return "";
        var j = await res.json();
        var p = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
        return p ? p.map(function (x) { return x.text || ""; }).join("").trim() : "";
      }
      return "";
    }
  };

  FX.call = async function (prompt) {
    var c = FX.cfg();
    if (!c.key || !FX.P[c.id]) return "";
    try { return await FX.P[c.id].call(c, prompt); } catch (e) { return ""; }
  };

  FX.ensureG = async function () {
    if (!me.name || me.g || !FX.cfg().key) return;
    var r = await FX.call("First name: " + me.name + ". Is this typically male (M), female (F), or unisex/unknown (U)? Reply with one letter only: M, F, or U.");
    var c = (r || "").trim().charAt(0).toUpperCase();
    if (c === "M" || c === "F" || c === "U") {
      me.g = c.toLowerCase();
      FX.saveMe();
      if (!FX.cur()) FX.render();
    }
  };

  async function autoTitle(c) {
    var r = await FX.call(
      "Write a short 2 to 4 word chat title without quotes or punctuation, in the user's language.\nUser: " +
      c.m[0].t.slice(0, 200) + "\nAI: " + c.m[1].t.slice(0, 200)
    );
    r = (r || "").replace(/["'.\n*]/g, "").trim();
    if (r && r.length < 40) { c.title = r; c.t2 = 1; FX.save(); FX.render(); }
  }

  var ARROW = '<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

  function upd() {
    var inp = $("in");
    var sendBtn = $("send");
    if (sendBtn) sendBtn.classList.toggle("ready", (inp && inp.value.trim().length > 0) || FX.busy);
  }

  function grow() {
    var t = $("in");
    if (!t) return;
    t.style.height = "auto";
    var maxH = Math.round(innerHeight * 0.4);
    t.style.height = Math.min(t.scrollHeight, maxH) + "px";
    t.scrollTop = t.scrollHeight;
    upd();
  }

  function clearInput() {
    var inp = $("in");
    if (!inp) return;
    inp.value = "";
    inp.style.height = "";
    inp.scrollTop = 0;
    fin = "";
    upd();
  }

  function setBusy(b) {
    FX.busy = b;
    var sendBtn = $("send");
    if (sendBtn) sendBtn.innerHTML = b ? STOP : ARROW;
    upd();
  }

  // Voice-to-Text Mic (No Language Button, Clean, No Ghost Typing, Auto-Clear on Send)
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rc = null, want = false, fin = "";
  var MIC_LANG = "sw-TZ"; // Default for Chrome on mobile (captures Swahili & common English words)

  function mtxt(interim) {
    if (!want) return; // Prevents late speech results from refilling box after Send
    var inp = $("in");
    if (!inp) return;
    inp.value = (fin + (interim ? " " + interim : "")).trim();
    grow();
  }

  function stopRec() {
    want = false;
    var r = rc;
    rc = null;
    if (r) {
      r.onresult = null;
      r.onend = null;
      try { r.abort(); } catch (x) {}
    }
    var micBtn = $("mic");
    if (micBtn) micBtn.classList.remove("rec");
  }

  function startRec() {
    if (!SR || !want) return;
    var r = new SR();
    rc = r;
    r.lang = MIC_LANG;
    r.interimResults = true;
    r.continuous = false;

    r.onresult = function (e) {
      if (!want) return;
      var interim = "", newFinal = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        var tr = (res[0].transcript || "").trim();
        if (!tr) continue;
        if (res.isFinal) {
          if (!fin.toLowerCase().endsWith(tr.toLowerCase())) {
            newFinal = (newFinal + " " + tr).trim();
          }
        } else {
          interim = (interim + " " + tr).trim();
        }
      }
      if (newFinal) fin = (fin + " " + newFinal).trim();
      mtxt(interim);
    };

    r.onerror = function (e) {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        stopRec();
        FX.toast("Microphone permission denied. Please allow it in Chrome.");
      }
    };

    r.onend = function () {
      if (rc === r) rc = null;
      if (want) setTimeout(startRec, 120);
      else if ($("mic")) $("mic").classList.remove("rec");
    };

    try { r.start(); } catch (x) { stopRec(); }
  }

  if ($("mic")) {
    $("mic").addEventListener("click", function () {
      if (!SR) {
        this.style.display = "none";
        FX.toast("Speech input is not supported on this device.");
        return;
      }
      if (want) { stopRec(); return; }
      fin = ($("in") ? $("in").value.trim() : "");
      want = true;
      this.classList.add("rec");
      startRec();
    });
  }

  async function send() {
    if (FX.busy) { if (ctl) ctl.abort(); return; }

    var inp = $("in");
    var text = inp ? inp.value.trim() : "";
    if (!text) return;

    // Immediately stop mic & wipe input field completely
    stopRec();
    clearInput();

    var cfg = FX.cfg();
    if (!cfg.key) { FX.showKey(); return; }

    var c = FX.cur();
    if (!c) {
      c = { id: "c" + Date.now(), title: text.slice(0, 32), ts: Date.now(), m: [] };
      S.chats.push(c);
      S.cur = c.id;
    }
    c.m.push({ r: "u", t: text });

    // Instant block for porn / homosexual search requests (no API/Google call)
    if (BLOCKED_RE.test(text)) {
      c.m.push({ r: "a", t: "Not found." });
      c.ts = Date.now();
      FX.render();
      FX.save();
      return;
    }

    var a = { r: "a", t: "" };
    c.m.push(a);
    c.ts = Date.now();
    setBusy(true);
    FX.render();
    FX.save();

    // Balanced history window (last 10 messages) for speed + context accuracy
    var h = c.m.slice(0, -1).slice(-10);
    while (h.length && h[0].r !== "u") h.shift();
    var msgs = h.map(function (m) {
      return { role: m.r === "u" ? "user" : "assistant", content: m.t };
    });

    // Determine if this specific message needs Google Search
    var useSearch = NEEDS_SEARCH_RE.test(text);

    ctl = new AbortController();
    try {
      a.t = await FX.P[cfg.id].stream(cfg, msgs, FX.sysFull(), ctl.signal, function (t) {
        a.t = t;
        var n = $("msgs").lastChild;
        if (n) {
          n.innerHTML = FX.fmt(t);
          $("msgs").scrollTop = $("msgs").scrollHeight;
        }
      }, useSearch);
      if (c.m.length === 2 && !c.t2) autoTitle(c);
      FX.ensureG();
    } catch (e) {
      if (!a.t) {
        a.t = e && e.name === "AbortError"
          ? "(Stopped)"
          : (e && e.userMsg) || "Sorry, an error occurred. Please try again.\n(" + (e && e.name ? e.name + ": " + (e.message || "") : "?") + ")";
      }
    }
    setBusy(false);
    ctl = null;
    FX.save();
    FX.render();
  }

  if ($("f")) $("f").addEventListener("submit", function (e) { e.preventDefault(); send(); });
  if ($("in")) $("in").addEventListener("input", grow);

  if ($("send")) $("send").innerHTML = ARROW;
  upd();
  FX.start();
  FX.ensureG();
})();

