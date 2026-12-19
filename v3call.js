
/* FLAX AI - v3call.js
 * Dedicated Voice Call Module
 * Dependencies:
 * v3-core.js, v3-chat.js, v3x.js
 *
 * Uses existing Gemini streaming provider.
 * Voice input/output: Browser SpeechRecognition + SpeechSynthesis.
 * No floating ball. No background call.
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
  var speechQueue = [];
  var speaking = false;
  var streamFinished = false;
  var speechBuffer = "";
  var lastStreamLength = 0;
  var currentReply = "";
  var SR = window.SpeechRecognition ||
           window.webkitSpeechRecognition;
  var synth = window.speechSynthesis;

  var voices = [];

  function loadVoices() {
    voices = synth ? synth.getVoices() : [];
  }

  if (synth) {
    loadVoices();
    synth.onvoiceschanged = loadVoices;
  }

  /* ---------------------------------
     LANGUAGE SELECTION
  ---------------------------------- */

  function detectChatLanguage() {
    var text = "";

    if (callChat && callChat.m) {
      text = callChat.m
        .slice(-8)
        .map(function (m) {
          return m.t || "";
        }).join(" ");
    }

    var swWords =
      /\b(naomba|habari|kwanini|nini|nani|vipi|sasa|ndiyo|hapana|asante|tafadhali|mimi|wewe|yangu|yako|hii|hiyo|hapa|pale|kwenye|lakini|kwa|sana|je|ni|ya|za|na)\b/gi;

    var enWords =
      /\b(the|what|why|how|where|when|please|hello|thanks|this|that|with|from|your|you|are|can|could|would|should|is|was|have|has)\b/gi;

    var sw = (text.match(swWords) || []).length;
    var en = (text.match(enWords) || []).length;

    if (sw > en) return "sw-TZ";
    if (en > sw) return "en-US";

    return navigator.language &&
      navigator.language.toLowerCase().indexOf("en") === 0
      ? "en-US"
      : "sw-TZ";
  }

  function detectTextLanguage(text) {
    var swWords =
      /\b(naomba|habari|kwanini|nini|nani|vipi|sasa|ndiyo|hapana|asante|tafadhali|mimi|wewe|yangu|yako|hii|hiyo|hapa|pale|kwenye|lakini|kwa|sana|je|ni|ya|za|na)\b/gi;

    var enWords =
      /\b(the|what|why|how|where|when|please|hello|thanks|this|that|with|from|your|you|are|can|could|would|should|is|was|have|has)\b/gi;

    var sw = (text.match(swWords) || []).length;
    var en = (text.match(enWords) || []).length;

    return sw > en ? "sw-TZ" : "en-US";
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
  }

  #flax-call-overlay .fc-orb {
    width:190px;
    height:190px;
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
  }

  #flax-call-overlay .fc-orb img {
    width:78px;
    height:78px;
    object-fit:contain;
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
    margin-top:35px;
    font-size:24px;
    font-weight:600;
    letter-spacing:2px;
    font-variant-numeric:tabular-nums;
  }

  #flax-call-overlay .fc-hint {
    margin-top:12px;
    color:#9db6df;
    font-size:13px;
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
      <div class="fc-orb" id="fc-orb">
        <img src="${FX.logo}" alt="FLAX AI">
      </div>
      <div class="fc-time" id="fc-time">00:00</div>
      <div class="fc-hint" id="fc-hint">
        Your conversation starts here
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
    var el = $("fc-orb");
    el.className = "fc-orb " + state;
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
    hint("Speaking");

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

    var parts = speechBuffer.match(
      /^[\s\S]*?[.!?。！？](?:\s|$)/g
    );

    if (!parts || !parts.length) return;

    var completed = parts.join("");
    speechBuffer = speechBuffer.slice(completed.length);

    completed.split(/(?<=[.!?。！？])\s+/)
      .forEach(function (part) {
        if (part.trim()) speechQueue.push(part.trim());
      });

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
      try { r.abort(); } catch (e) {}
    }
  }

  function startRecognition() {
    if (!active || muted || processing ||
        speaking || !SR || recognition) return;

    wantRecognition = true;

    var r = new SR();
    recognition = r;

    r.lang = detectChatLanguage();
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;

    sessionFinal = "";

    r.onresult = function (e) {
      if (!active || muted) return;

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

      hint((sessionFinal + " " + interim).trim() ||
           "Listening...");

      clearTimeout(silenceTimer);

      if (sessionFinal) {
        silenceTimer = setTimeout(function () {
          var spoken = sessionFinal.trim();
          sessionFinal = "";

          if (spoken) processUserSpeech(spoken);
        }, 900);
      }
    };

    r.onerror = function (e) {
      if (e.error === "not-allowed" ||
          e.error === "service-not-allowed") {
        wantRecognition = false;
        error("Microphone permission denied. Allow microphone access in Chrome.");
      } else if (e.error === "network") {
        error("Speech recognition network error.");
      }
    };

    r.onend = function () {
      if (recognition === r) recognition = null;

      if (!active || muted || processing || speaking) return;

      if (sessionFinal.trim()) {
        var spoken = sessionFinal.trim();
        sessionFinal = "";
        processUserSpeech(spoken);
        return;
      }

      if (wantRecognition) {
        setTimeout(startRecognition, 250);
      }
    };

    try {
      r.start();
      status("Listening...");
      orb("listening");
    } catch (e) {
      recognition = null;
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
    streamFinished = false;
    speechBuffer = "";
    speechQueue = [];
    lastStreamLength = 0;
    currentReply = "";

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
          if (!active) return;

          if (typeof fullText !== "string") return;

          currentReply = fullText;

          var delta = fullText.slice(lastStreamLength);
          lastStreamLength = fullText.length;

          if (delta) addSpeechText(delta);
        },
        false
      );

      if (!active) return;

      currentReply = result || currentReply;

      if (currentReply) {
        callMessages.push({
          role: "assistant",
          content: currentReply
        });
      }

      finishSpeech();

    } catch (e) {
      if (e && e.name === "AbortError") {
        currentReply = currentReply || "";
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

    processing = false;
    controller = null;

    if (active && !speechQueue.length && !speaking &&
        streamFinished) {
      startRecognition();
    }
  }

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

  /* ---------------------------------
     START / END CALL
  ---------------------------------- */

  function startCall() {
    if (active) return;

    if (!SR) {
      FX.toast("Voice recognition is not supported by this browser.");
      return;
    }

    if (!synth) {
      FX.toast("Voice output is not supported by this browser.");
      return;
    }

    active = true;
    muted = false;
    processing = false;
    callMessages = [];

    callChat = FX.cur();
    callChatId = callChat ? callChat.id : null;

    overlay.classList.add("show");
    $("fc-mute").classList.remove("muted");
    $("fc-mute").textContent = "🎙";
    error("");

    startTimer();

    status("Starting microphone...");
    orb("listening");
    hint("Speak when you are ready");

    startRecognition();
  }

  function endCall() {
    if (!active) return;

    active = false;
    muted = false;

    clearTimeout(silenceTimer);
    stopTimer();
    stopRecognition();

    if (controller) {
      try { controller.abort(); } catch (e) {}
      controller = null;
    }

    if (synth) synth.cancel();

    speechQueue = [];
    speechBuffer = "";
    speaking = false;
    processing = false;

    saveCallConversation();

    overlay.classList.remove("show");
    $("fc-mute").classList.remove("muted");
    status("Call ended");
  }

  function toggleMute() {
    if (!active) return;

    muted = !muted;

    var b = $("fc-mute");

    if (muted) {
      stopRecognition();

      if (synth) synth.cancel();

      speechQueue = [];
      speechBuffer = "";
      speaking = false;

      b.classList.add("muted");
      b.textContent = "🔇";

      status("Microphone muted");
      orb("");
      hint("Microphone is muted");

    } else {
      b.classList.remove("muted");
      b.textContent = "🎙";

      if (!processing) {
        status("Listening...");
        startRecognition();
      }
    }
  }

  /* ---------------------------------
     BUTTON CONNECTIONS
  ---------------------------------- */

  $("fc-mute").onclick = toggleMute;
  $("fc-end").onclick = endCall;

  var callButton = $("call");

  if (callButton) {
    callButton.onclick = function (e) {
      if (e) e.preventDefault();

      var old = $("co");
      if (old) old.style.display = "none";

      startCall();
    };
  }

  var closeOldModal = $("cc");

  if (closeOldModal) {
    closeOldModal.onclick = function () {
      var old = $("co");
      if (old) old.style.display = "none";
    };
  }

  window.FLAXCall = {
    start: startCall,
    end: endCall,
    toggleMute: toggleMute,
    isActive: function () {
      return active;
    }
  };

})();
