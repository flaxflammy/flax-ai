
/* FLAX AI - v3call.js
 * Voice Call Module - Improved Edition
 * Dependencies:
 * v3-core.js, v3-chat.js, v3x.js
 *
 * Features:
 * - Existing Gemini streaming provider
 * - English / Swahili language preference detection
 * - Live recognized-text display
 * - 1.5 second silence delay
 * - Tap AI orb to interrupt (barge-in)
 * - Resume microphone after interruption
 * - Speech output in detected language where available
 * - Existing chat history integration
 *
 * Voice engine:
 * Browser SpeechRecognition + SpeechSynthesis
 */

(function () {
  "use strict";

  var FX = window.FX;
  if (!FX || !FX.$ || !FX.P) return;

  var $ = FX.$;

  var active = false;
  var muted = false;
  var processing = false;
  var recognition = null;
  var wantRecognition = false;
  var controller = null;

  var callMessages = [];
  var callChat = null;
  var callChatId = null;

  var seconds = 0;
  var timer = null;
  var silenceTimer = null;

  var sessionFinal = "";
  var sessionInterim = "";

  var speechQueue = [];
  var speaking = false;
  var streamFinished = false;
  var speechBuffer = "";

  var lastStreamLength = 0;
  var currentReply = "";

  var turnId = 0;
  var preferredLang = "sw-TZ";

  var SR = window.SpeechRecognition ||
           window.webkitSpeechRecognition;

  var synth = window.speechSynthesis;
  var voices = [];

  var SILENCE_DELAY = 1500;

  /* ---------------------------------
     VOICES
  ---------------------------------- */

  function loadVoices() {
    voices = synth ? synth.getVoices() : [];
  }

  if (synth) {
    loadVoices();
    synth.onvoiceschanged = loadVoices;
  }

  /* ---------------------------------
     LANGUAGE DETECTION
  ---------------------------------- */

  var swWords = [
    "habari", "kwanini", "kwa nini", "nini", "nani",
    "vipi", "sasa", "ndiyo", "hapana", "asante",
    "tafadhali", "mimi", "wewe", "yangu", "yako",
    "hii", "hiyo", "hapa", "pale", "kwenye",
    "lakini", "kwa", "sana", "je", "ni", "ya",
    "za", "na", "nina", "unataka", "nataka",
    "unaweza", "naweza", "imekuwa", "kwamba",
    "kwako", "kwangu", "tunataka", "ninahitaji",
    "unafikiri", "unasemaje", "ninamaanisha",
    "leo", "kesho", "jana", "mtu", "watu",
    "mambo", "vizuri", "mbaya", "pole", "basi",
    "ndugu", "rafiki", "jambo", "karibu"
  ];

  var enWords = [
    "the", "what", "why", "how", "where", "when",
    "please", "hello", "thanks", "this", "that",
    "with", "from", "your", "you", "are", "can",
    "could", "would", "should", "is", "was",
    "have", "has", "will", "want", "need",
    "because", "which", "who", "there", "their",
    "they", "them", "about", "into", "hello",
    "good", "morning", "evening", "today",
    "tomorrow", "yesterday", "help", "explain",
    "tell", "show", "think", "know", "understand",
    "make", "does", "did", "not", "but", "and"
  ];

  function countWords(text, words) {
    var total = 0;
    var lower = " " + String(text || "").toLowerCase()
      .replace(/[.,!?;:()[\]{}]/g, " ") + " ";

    words.forEach(function (word) {
      var escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      var re = new RegExp("(^|\\s)" + escaped + "(?=\\s|$)", "g");
      var matches = lower.match(re);
      total += matches ? matches.length : 0;
    });

    return total;
  }

  function detectTextLanguage(text) {
    var sw = countWords(text, swWords);
    var en = countWords(text, enWords);

    if (sw > en) return "sw-TZ";
    if (en > sw) return "en-US";

    return preferredLang;
  }

  function detectChatLanguage() {
    var text = "";

    if (callChat && callChat.m) {
      text = callChat.m
        .filter(function (m) {
          return m.r === "u";
        })
        .slice(-8)
        .map(function (m) {
          return m.t || "";
        })
        .join(" ");
    }

    var sw = countWords(text, swWords);
    var en = countWords(text, enWords);

    if (sw > en) return "sw-TZ";
    if (en > sw) return "en-US";

    return navigator.language &&
      navigator.language.toLowerCase().indexOf("en") === 0
      ? "en-US"
      : "sw-TZ";
  }

  /* ---------------------------------
     CALL SCREEN
  ---------------------------------- */

  var css = document.createElement("style");

  css.textContent = `
  #flax-call-overlay {
    position:fixed;
    inset:0;
    z-index:99999;
    display:none;
    flex-direction:column;
    align-items:center;
    justify-content:space-between;
    padding:calc(25px + env(safe-area-inset-top))
            22px
            calc(28px + env(safe-area-inset-bottom));
    background:radial-gradient(
      circle at 50% 42%,
      #152c58 0%,
      #09152e 42%,
      #050914 100%
    );
    color:#fff;
    font-family:inherit;
  }

  #flax-call-overlay.show {
    display:flex;
  }

  #flax-call-overlay .fc-head {
    width:100%;
    text-align:center;
  }

  #flax-call-overlay .fc-brand {
    font-size:19px;
    font-weight:800;
    letter-spacing:2px;
  }

  #flax-call-overlay .fc-status {
    color:#a9c3ef;
    font-size:14px;
    margin-top:10px;
    min-height:22px;
  }

  #flax-call-overlay .fc-center {
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    flex:1;
    width:100%;
    min-height:0;
  }

  #flax-call-overlay .fc-orb {
    width:190px;
    height:190px;
    flex-shrink:0;
    border-radius:50%;
    display:flex;
    align-items:center;
    justify-content:center;
    background:radial-gradient(
      circle at 35% 30%,
      #5c9cff,
      #174caa 45%,
      #071b4c 80%
    );
    box-shadow:
      0 0 35px #2778ff66,
      0 0 90px #1d5bce55,
      inset 0 0 25px #ffffff22;
    transition:transform .25s, box-shadow .25s;
    cursor:pointer;
    -webkit-tap-highlight-color:transparent;
    touch-action:manipulation;
    user-select:none;
  }

  #flax-call-overlay .fc-orb img {
    width:78px;
    height:78px;
    object-fit:contain;
    pointer-events:none;
  }

  #flax-call-overlay .fc-orb.listening {
    animation:flaxListen 1.5s infinite ease-in-out;
  }

  #flax-call-overlay .fc-orb.thinking {
    animation:flaxThink 1s infinite alternate ease-in-out;
  }

  #flax-call-overlay .fc-orb.speaking {
    animation:flaxSpeak .65s infinite alternate ease-in-out;
  }

  #flax-call-overlay .fc-orb.interrupt {
    box-shadow:0 0 60px #55b4ff,
               0 0 120px #276be799;
  }

  @keyframes flaxListen {
    50% {
      box-shadow:0 0 55px #3c91ff,
                 0 0 110px #276be777;
    }
  }

  @keyframes flaxThink {
    to { transform:scale(1.07) rotate(5deg); }
  }

  @keyframes flaxSpeak {
    to { transform:scale(1.09); }
  }

  #flax-call-overlay .fc-time {
    margin-top:25px;
    font-size:24px;
    font-weight:600;
    letter-spacing:2px;
    font-variant-numeric:tabular-nums;
  }

  #flax-call-overlay .fc-hint {
    margin-top:12px;
    color:#b6c9e8;
    font-size:13px;
    text-align:center;
    width:100%;
    max-width:340px;
    max-height:100px;
    overflow-y:auto;
    overflow-wrap:anywhere;
    line-height:1.5;
  }

  #flax-call-overlay .fc-tip {
    margin-top:9px;
    color:#718bad;
    font-size:11px;
    text-align:center;
  }

  #flax-call-overlay .fc-controls {
    width:100%;
    display:flex;
    align-items:center;
    justify-content:center;
    gap:55px;
  }

  #flax-call-overlay .fc-control {
    width:64px;
    height:64px;
    border:0;
    border-radius:50%;
    color:white;
    font-size:24px;
    display:flex;
    align-items:center;
    justify-content:center;
    background:#263b60;
    cursor:pointer;
  }

  #flax-call-overlay .fc-control.muted {
    background:#d28b24;
  }

  #flax-call-overlay .fc-control.end {
    background:#e52f45;
    width:72px;
    height:72px;
    font-size:28px;
  }

  #flax-call-overlay .fc-control:active {
    transform:scale(.94);
  }

  #flax-call-overlay .fc-error {
    color:#ff9da7;
    font-size:12px;
    text-align:center;
    margin-top:12px;
  }
  `;

  document.head.appendChild(css);

  var overlay = document.createElement("div");
  overlay.id = "flax-call-overlay";

  overlay.innerHTML = `
    <div class="fc-head">
      <div class="fc-brand">FLAX AI</div>
      <div class="fc-status" id="fc-status">
        Connecting...
      </div>
    </div>

    <div class="fc-center">
      <div class="fc-orb" id="fc-orb"
           role="button"
           tabindex="0"
           aria-label="Tap to interrupt FLAX AI">
        <img src="${FX.logo}" alt="FLAX AI">
      </div>

      <div class="fc-time" id="fc-time">00:00</div>

      <div class="fc-hint" id="fc-hint">
        Speak when you are ready
      </div>

      <div class="fc-tip">
        Tap the blue orb to interrupt FLAX AI
      </div>

      <div class="fc-error" id="fc-error"></div>
    </div>

    <div class="fc-controls">
      <button class="fc-control" id="fc-mute"
        aria-label="Mute microphone">🎙</button>

      <button class="fc-control end" id="fc-end"
        aria-label="End call">📞</button>
    </div>
  `;

  document.body.appendChild(overlay);

  function status(text) {
    $("fc-status").textContent = text;
  }

  function hint(text) {
    $("fc-hint").textContent = text;
  }

  function error(text) {
    $("fc-error").textContent = text || "";
  }

  function orb(state) {
    $("fc-orb").className = "fc-orb " + state;
  }

  function formatTime(n) {
    var m = Math.floor(n / 60);
    var s = n % 60;

    return String(m).padStart(2, "0") + ":" +
           String(s).padStart(2, "0");
  }

  function startTimer() {
    seconds = 0;
    $("fc-time").textContent = "00:00";

    timer = setInterval(function () {
      seconds++;
      $("fc-time").textContent = formatTime(seconds);
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }

  /* ---------------------------------
     SPEECH OUTPUT
  ---------------------------------- */

  function chooseVoice(text) {
    var lang = detectTextLanguage(text);
    var prefix = lang === "sw-TZ" ? "sw" : "en";

    var matching = voices.filter(function (v) {
      return v.lang &&
        v.lang.toLowerCase().indexOf(prefix) === 0;
    });

    return matching[0] || voices[0] || null;
  }

  function speakNext() {
    if (!active || muted || speaking) return;

    if (!speechQueue.length) {
      if (streamFinished && !processing) {
        status("Listening...");
        orb("listening");
        hint("Speak now");
        startRecognition();
      }
      return;
    }

    var text = speechQueue.shift();

    if (!text.trim()) {
      speakNext();
      return;
    }

    if (!synth) {
      speaking = false;
      return;
    }

    speaking = true;
    status("FLAX AI is speaking...");
    orb("speaking");
    hint(text);

    var u = new SpeechSynthesisUtterance(text);
    var voice = chooseVoice(text);

    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else {
      u.lang = detectTextLanguage(text);
    }

    u.volume = 1.0;
    u.rate = 1.03;
    u.pitch = 1.0;

    u.onend = function () {
      speaking = false;
      speakNext();
    };

    u.onerror = function () {
      speaking = false;
      speakNext();
    };

    synth.speak(u);
  }

  function addSpeechText(delta) {
    speechBuffer += delta;

    var match;

    while ((match = speechBuffer.match(
      /^[\s\S]*?[.!?。！？](?:\s|$)/
    ))) {
      var completed = match[0];
      speechBuffer = speechBuffer.slice(completed.length);

      var part = completed.trim();

      if (part) speechQueue.push(part);
    }

    speakNext();
  }

  function finishSpeech() {
    if (speechBuffer.trim()) {
      speechQueue.push(speechBuffer.trim());
      speechBuffer = "";
    }

    streamFinished = true;
    speakNext();
  }

  /* ---------------------------------
     SPEECH INPUT
  ---------------------------------- */

  function stopRecognition() {
    wantRecognition = false;

    var r = recognition;
    recognition = null;

    if (r) {
      r.onresult = null;
      r.onend = null;
      r.onerror = null;

      try {
        r.abort();
      } catch (e) {}
    }
  }

  function scheduleSpeechProcessing() {
    clearTimeout(silenceTimer);

    silenceTimer = setTimeout(function () {
      var spoken = sessionFinal.trim();
      sessionFinal = "";
      sessionInterim = "";

      if (spoken && active && !muted && !processing) {
        processUserSpeech(spoken);
      }
    }, SILENCE_DELAY);
  }

  function startRecognition() {
    if (!active || muted || processing ||
        speaking || !SR || recognition) return;

    wantRecognition = true;

    var r = new SR();
    recognition = r;

    r.lang = preferredLang;
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;

    sessionFinal = "";
    sessionInterim = "";

    r.onresult = function (e) {
      if (!active || muted || recognition !== r) return;

      var interim = "";

      for (var i = e.resultIndex; i < e.results.length; i++) {
        var item = e.results[i];
        var phrase = (item[0].transcript || "").trim();

        if (!phrase) continue;

        if (item.isFinal) {
          sessionFinal = (sessionFinal + " " + phrase).trim();
        } else {
          interim += " " + phrase;
        }
      }

      sessionInterim = interim.trim();

      var visibleText = (sessionFinal + " " + sessionInterim).trim();

      if (visibleText) {
        hint(visibleText);
      } else {
        hint("Listening...");
      }

      if (sessionFinal.trim()) {
        scheduleSpeechProcessing();
      }
    };

    r.onerror = function (e) {
      if (!active || recognition !== r) return;

      if (e.error === "not-allowed" ||
          e.error === "service-not-allowed") {
        wantRecognition = false;
        error("Microphone permission denied. Allow microphone access in Chrome.");
      } else if (e.error === "network") {
        error("Speech recognition network error. Check your internet connection.");
      } else if (e.error === "no-speech") {
        // No speech detected. The end handler can restart listening.
      }
    };

    r.onend = function () {
      if (recognition === r) recognition = null;

      if (!active || muted || processing || speaking) return;

      if (sessionFinal.trim()) {
        // Do not answer immediately on recognition end.
        // Wait for the full 1.5-second silence period.
        scheduleSpeechProcessing();
        return;
      }

      if (wantRecognition) {
        setTimeout(function () {
          startRecognition();
        }, 250);
      }
    };

    try {
      r.start();
      status("Listening (" + preferredLang + ")...");
      orb("listening");
    } catch (e) {
      recognition = null;

      setTimeout(function () {
        if (active && !muted && !processing && !speaking) {
          startRecognition();
        }
      }, 500);

      error("Unable to start microphone. Please try again.");
    }
  }

  /* ---------------------------------
     GEMINI STREAMING
  ---------------------------------- */

  function getHistory() {
    var history = [];

    if (callChat && callChat.m) {
      history = callChat.m.slice(-10).map(function (m) {
        return {
          role: m.r === "u" ? "user" : "assistant",
          content: m.t || ""
        };
      });
    }

    return history.concat(callMessages).slice(-16);
  }

  async function processUserSpeech(text) {
    if (!active || processing || muted) return;

    stopRecognition();
    clearTimeout(silenceTimer);

    processing = true;

    var thisTurn = ++turnId;

    streamFinished = false;
    speechBuffer = "";
    speechQueue = [];
    lastStreamLength = 0;
    currentReply = "";

    // Use recognized words to choose the next listening language.
    preferredLang = detectTextLanguage(text);

    status("Thinking...");
    orb("thinking");
    hint(text);

    callMessages.push({
      role: "user",
      content: text
    });

    var cfg = FX.cfg();

    if (!cfg || !cfg.key || !FX.P[cfg.id]) {
      processing = false;
      error("Gemini API key is missing. Add your API key in settings.");
      callMessages.pop();
      endCall();
      return;
    }

    controller = new AbortController();

    try {
      var provider = FX.P[cfg.id];

      var result = await provider.stream(
        cfg,
        getHistory(),
        FX.sysFull(),
        controller.signal,
        function (fullText) {
          if (!active || thisTurn !== turnId) return;

          if (typeof fullText !== "string") return;

          currentReply = fullText;

          var delta = fullText.slice(lastStreamLength);
          lastStreamLength = fullText.length;

          if (delta) addSpeechText(delta);
        },
        false
      );

      if (!active || thisTurn !== turnId) return;

      currentReply = result || currentReply;

      if (currentReply) {
        callMessages.push({
          role: "assistant",
          content: currentReply
        });
      }

      finishSpeech();

    } catch (e) {
      if (!active || thisTurn !== turnId) return;

      if (e && e.name === "AbortError") {
        // The request was cancelled.
      } else {
        var message = e && e.userMsg
          ? e.userMsg
          : "Sorry, something went wrong. Please try again.";

        error(message);

        if (currentReply) {
          callMessages.push({
            role: "assistant",
            content: currentReply
          });
        }
      }

      finishSpeech();
    }

    if (thisTurn !== turnId) return;

    processing = false;
    controller = null;

    if (active && !speechQueue.length && !speaking &&
        streamFinished) {
      startRecognition();
    }
  }

  /* ---------------------------------
     INTERRUPT / BARGE-IN
  ---------------------------------- */

  function interruptAI() {
    if (!active || muted) return;

    if (!speaking && !processing) {
      // Already listening. Nothing needs interrupting.
      return;
    }

    // Invalidate the previous response immediately.
    turnId++;

    clearTimeout(silenceTimer);

    if (controller) {
      try {
        controller.abort();
      } catch (e) {}

      controller = null;
    }

    if (synth) {
      synth.cancel();
    }

    stopRecognition();

    processing = false;
    speaking = false;
    streamFinished = false;

    speechQueue = [];
    speechBuffer = "";
    currentReply = "";
    lastStreamLength = 0;

    sessionFinal = "";
    sessionInterim = "";

    orb("interrupt");
    status("Interrupted. Listening...");
    hint("Go ahead. I'm listening.");

    // Allow the speech engine to stop before reopening the mic.
    setTimeout(function () {
      if (!active || muted) return;

      orb("listening");
      status("Listening...");
      startRecognition();
    }, 300);
  }

  $("fc-orb").addEventListener("click", interruptAI);

  $("fc-orb").addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      interruptAI();
    }
  });

  /* ---------------------------------
     SAVE TO EXISTING CHAT
  ---------------------------------- */

  function saveCallConversation() {
    if (!callMessages.length) return;

    var c = callChat;

    if (!c) {
      c = {
        id: "c" + Date.now(),
        title: "Voice Call",
        ts: Date.now(),
        m: []
      };

      FX.S.chats.push(c);
      FX.S.cur = c.id;

    } else if (callChatId) {
      FX.S.cur = callChatId;
    }

    callMessages.forEach(function (m) {
      c.m.push({
        r: m.role === "user" ? "u" : "a",
        t: m.content
      });
    });

    if (c.m.length >= 2 &&
        (!c.title || c.title === "Voice Call" ||
         c.title === "FLAX AI")) {
      var first = c.m.find(function (m) {
        return m.r === "u" && m.t;
      });

      if (first) {
        c.title = first.t.slice(0, 32);
      }
    }

    c.ts = Date.now();

    FX.save();
    FX.render();

    if (FX.drawer) FX.drawer();
  }

  /* ---------------------------
