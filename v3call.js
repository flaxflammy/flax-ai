/* FLAX AI - v3call.js (Gemini Live Native Audio WebSocket Edition)
 * NO Browser SpeechRecognition. NO Browser speechSynthesis (TTS).
 * Direct bidirectional PCM audio streaming via Gemini Live WebSocket.
 *  - Input:  16-bit PCM, 16kHz (Microphone -> WebSocket)
 *  - Output: 16-bit PCM, 24kHz (WebSocket -> AudioContext speakers)
 *  - Voices: Real Gemini AI voices ("Puck" male / "Kore" female)
 *  - Native barge-in interruptions, 1-hour limit, Draggable Floating Ball
 */
(function () {
  "use strict";

  var FX = window.FX, $ = FX.$;
  var WS_BASE = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";
  var LIVE_MODEL = "models/gemini-live-1";

  var SYSTEM_PERSONA = [
    "CORE IDENTITY: You are FLAX AI, a sharp, authentic, and helpful assistant with a Christian worldview (believing Jesus is Lord and God).",
    "When asked about faith, explain thoughtfully with biblical context and respect.",
    "SAFETY: Politely refuse crime, theft, fraud, or deception, and guide toward constructive alternatives.",
    "When asked about marriage or sexual ethics, respectfully articulate the Christian view of marriage between a man and a woman without demeaning, insulting, or judging anyone; show compassion if someone is in distress.",
    "VOICE CALL RULES: Strictly reply in the exact language the user just spoke (English -> English, Swahili -> Swahili). Speak in 1 to 3 natural, concise sentences. Never read markdown or symbols."
  ].join(" ");

  var ICON_MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4"/><path d="M8 22h8"/></svg>';
  var ICON_MIC_OFF = '<svg viewBox="0 0 24 24"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/></svg>';
  var ICON_PHONE = '<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';

  // Floating Ball CSS
  var style = document.createElement("style");
  style.textContent = [
    "@keyframes fxBallSway{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.03)}}",
    "#fxFloat{position:fixed;bottom:92px;right:16px;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#38bdf8,#1d4ed8);box-shadow:0 6px 20px rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;z-index:99999;cursor:grab;user-select:none;touch-action:none;animation:fxBallSway 2.4s ease-in-out infinite;border:2px solid rgba(255,255,255,.35)}",
    "#fxFloat.on{display:flex}",
    "#fxFloat.speaking{background:radial-gradient(circle at 30% 30%,#34d399,#059669)}",
    "#cmin{background:rgba(255,255,255,.15);color:#fff;font-size:16px}"
  ].join("");
  document.head.appendChild(style);

  // Call Overlay UI
  var overlay = document.createElement("div");
  overlay.id = "cv";
  overlay.innerHTML =
    '<div id="cvt">00:00</div>' +
    '<div class="orbw"><div id="orb" data-s="idle"><div class="ring"></div><div class="ring" style="animation-delay:1.2s"></div><div class="core"><span class="eye"></span><span class="eye"></span><span class="mouth"></span></div></div></div>' +
    '<div id="cvs"></div>' +
    '<div class="cvbar">' +
    '<button class="cb" id="cmute" aria-label="Toggle mute">' + ICON_MIC + '</button>' +
    '<button class="cb" id="cend" aria-label="End call">' + ICON_PHONE + '</button>' +
    '<button class="cb" id="cmin" aria-label="Minimize call">—</button>' +
    '</div>';
  document.body.appendChild(overlay);

  var floatBall = document.createElement("div");
  floatBall.id = "fxFloat";
  floatBall.textContent = "LIVE";
  document.body.appendChild(floatBall);

  var orb = $("orb");
  var isActive = false, isMuted = false, state = "idle", didWarn = false, isClosing = false;
  var ws = null, micCtx = null, playCtx = null, micStream = null, micProc = null;
  var nextPlayTime = 0, activeSources = [], wakeLock = null;
  var startTime = 0, timerId = null, mouthInterval = null;
  var sessionMessages = [], activeChat = null;

  var MAX_SECONDS = 3600, WARN_SECONDS = 3540;

  function getVoiceName() {
    try {
      var pref = localStorage.getItem("flaxai_voice") || "male";
      return pref === "female" ? "Kore" : "Puck";
    } catch (e) { return "Puck"; }
  }

  function setState(s) {
    state = s;
    orb.setAttribute("data-s", s);
    floatBall.classList.toggle("speaking", s === "speaking");
    if (isMuted) $("cvs").textContent = "Muted";
    else if (s === "connecting") $("cvs").textContent = "Connecting Live Audio...";
    else if (s === "listening") $("cvs").textContent = "Listening...";
    else if (s === "speaking") $("cvs").textContent = "Speaking...";
    else $("cvs").textContent = "";

    clearInterval(mouthInterval); mouthInterval = null;
    orb.style.setProperty("--mo", 0);
    if (s === "speaking") {
      mouthInterval = setInterval(function () {
        orb.style.setProperty("--mo", (Math.random() * 0.9 + 0.1).toFixed(2));
      }, 110);
    }
  }

  function syncMute() {
    $("cmute").innerHTML = isMuted ? ICON_MIC_OFF : ICON_MIC;
    $("cmute").classList.toggle("off", isMuted);
    setState(state);
  }

  async function requestWakeLock() {
    try { if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); } catch (e) {}
  }
  function releaseWakeLock() {
    if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
  }

  // Draggable Floating Ball
  var drag = false, moved = false, sx = 0, sy = 0, ol = 0, ot = 0;
  floatBall.addEventListener("pointerdown", function (e) {
    drag = true; moved = false;
    var r = floatBall.getBoundingClientRect();
    ol = r.left; ot = r.top; sx = e.clientX; sy = e.clientY;
    floatBall.setPointerCapture(e.pointerId);
  });
  floatBall.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    floatBall.style.left = Math.max(8, Math.min(window.innerWidth - 62, ol + dx)) + "px";
    floatBall.style.top = Math.max(8, Math.min(window.innerHeight - 62, ot + dy)) + "px";
    floatBall.style.right = "auto"; floatBall.style.bottom = "auto";
  });
  floatBall.addEventListener("pointerup", function () {
    if (!drag) return; drag = false;
    if (!moved) { floatBall.classList.remove("on"); overlay.classList.add("on"); document.body.classList.add("incall"); }
  });

  function stopPlayback() {
    activeSources.forEach(function (src) { try { src.stop(); } catch (e) {} });
    activeSources = [];
    if (playCtx) nextPlayTime = playCtx.currentTime;
  }

  function playPcm24k(base64) {
    if (!playCtx) return;
    var bin = atob(base64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    var pcm16 = new Int16Array(bytes.buffer);
    var float32 = new Float32Array(pcm16.length);
    for (var j = 0; j < pcm16.length; j++) float32[j] = pcm16[j] / 32768;

    var buf = playCtx.createBuffer(1, float32.length, 24000);
    buf.getChannelData(0).set(float32);
    var src = playCtx.createBufferSource();
    src.buffer = buf;
    src.connect(playCtx.destination);

    var now = playCtx.currentTime;
    if (nextPlayTime < now) nextPlayTime = now;
    src.start(nextPlayTime);
    nextPlayTime += buf.duration;
    activeSources.push(src);
    setState("speaking");

    src.onended = function () {
      activeSources = activeSources.filter(function (s) { return s !== src; });
      if (!activeSources.length && isActive && state === "speaking") setState("listening");
    };
  }

  function floatTo16BitBase64(float32) {
    var pcm = new Int16Array(float32.length);
    for (var i = 0; i < float32.length; i++) {
      var s = Math.max(-1, Math.min(1, float32[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    var bytes = new Uint8Array(pcm.buffer), bin = "";
    for (var j = 0; j < bytes.length; j++) bin += String.fromCharCode(bytes[j]);
    return btoa(bin);
  }

  async function startMicStreaming() {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    micCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    var source = micCtx.createMediaStreamSource(micStream);
    micProc = micCtx.createScriptProcessor(2048, 1, 1);
    micProc.onaudioprocess = function (e) {
      if (!isActive || isMuted || !ws || ws.readyState !== WebSocket.OPEN) return;
      var input = e.inputBuffer.getChannelData(0);
      ws.send(JSON.stringify({
        realtimeInput: {
          audio: { data: floatTo16BitBase64(input), mimeType: "audio/pcm;rate=16000" }
        }
      }));
    };
    source.connect(micProc);
    micProc.connect(micCtx.destination);
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function updateTimer() {
    var s = Math.floor((Date.now() - startTime) / 1000);
    $("cvt").textContent = pad(Math.floor(s / 60)) + ":" + pad(s % 60);
    if (s >= WARN_SECONDS && !didWarn) { didWarn = true; FX.toast("1 minute left in this call."); }
    if (s >= MAX_SECONDS && !isClosing) { isClosing = true; endCall(); }
  }

  function resolveActiveChat() {
    if (typeof FX.cur === "function") return FX.cur();
    return FX.S.chats.length ? FX.S.chats[FX.S.chats.length - 1] : null;
  }

  function persistCall() {
    if (!sessionMessages.length) return;
    if (activeChat && Array.isArray(activeChat.m)) {
      sessionMessages.forEach(function (m) { activeChat.m.push(m); });
      activeChat.ts = Date.now();
    } else {
      var d = new Date();
      FX.S.chats.push({ id: "c" + Date.now(), title: "Live call " + pad(d.getHours()) + ":" + pad(d.getMinutes()), ts: Date.now(), m: sessionMessages.slice() });
    }
    FX.save(); FX.render();
  }

  async function startCall() {
    if (isActive) return;
    var key = (FX.cfg && FX.cfg().key) || (FX.gKey && FX.gKey());
    if (!key) { FX.showKey(); return; }
    FX.closeD();

    activeChat = resolveActiveChat();
    sessionMessages = [];
    isActive = true; isMuted = false; didWarn = false; isClosing = false;
    await requestWakeLock();

    overlay.classList.add("on");
    floatBall.classList.remove("on");
    document.body.classList.add("incall");
    syncMute();
    setState("connecting");

    playCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    nextPlayTime = playCtx.currentTime;

    ws = new WebSocket(WS_BASE + "?key=" + encodeURIComponent(key));
    ws.onopen = function () {
      var sysText = (FX.sysFull ? FX.sysFull() : "") + " " + SYSTEM_PERSONA;
      ws.send(JSON.stringify({
        setup: {
          model: LIVE_MODEL,
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: getVoiceName() } } }
          },
          systemInstruction: { parts: [{ text: sysText }] },
          tools: [{ googleSearch: {} }]
        }
      }));
      startTime = Date.now();
      clearInterval(timerId);
      timerId = setInterval(updateTimer, 1000);
      updateTimer();
      startMicStreaming().then(function () {
        setState("listening");
      }).catch(function () {
        FX.toast("Microphone permission denied.");
        endCall();
      });
    };

    ws.onmessage = function (ev) {
      var data;
      try { data = JSON.parse(typeof ev.data === "string" ? ev.data : ""); } catch (e) { return; }
      var sc = data.serverContent;
      if (!sc) return;
      if (sc.interrupted) { stopPlayback(); setState("listening"); return; }
      if (sc.modelTurn && sc.modelTurn.parts) {
        sc.modelTurn.parts.forEach(function (part) {
          if (part.inlineData && part.inlineData.data && /^audio\/pcm/i.test(part.inlineData.mimeType || "")) {
            playPcm24k(part.inlineData.data);
          }
          if (part.text) sessionMessages.push({ r: "a", t: part.text });
        });
      }
      if (sc.turnComplete && !activeSources.length && isActive) setState("listening");
    };

    ws.onerror = function () { FX.toast("Live API WebSocket error."); endCall(); };
    ws.onclose = function () { if (isActive) endCall(); };
  }

  function endCall() {
    if (!isActive) return;
    isActive = false; isClosing = false;
    stopPlayback(); releaseWakeLock();
    clearInterval(timerId); clearInterval(mouthInterval);
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    if (micProc) { try { micProc.disconnect(); } catch (e) {} micProc = null; }
    if (micStream) { micStream.getTracks().forEach(function (t) { t.stop(); }); micStream = null; }
    if (micCtx) { try { micCtx.close(); } catch (e) {} micCtx = null; }
    if (playCtx) { try { playCtx.close(); } catch (e) {} playCtx = null; }
    overlay.classList.remove("on");
    floatBall.classList.remove("on");
    document.body.classList.remove("incall");
    persistCall();
    sessionMessages = []; activeChat = null;
    setState("idle");
  }

  $("call").onclick = function () { if (isActive) endCall(); else startCall(); };
  $("cend").onclick = endCall;
  $("cmin").onclick = function () {
    if (!isActive) return;
    overlay.classList.remove("on");
    document.body.classList.remove("incall");
    floatBall.classList.add("on");
  };
  $("cmute").onclick = function () { isMuted = !isMuted; syncMute(); };
  orb.onclick = function () { if (state === "speaking") { stopPlayback(); setState("listening"); } };
  document.addEventListener("visibilitychange", function () { if (!document.hidden && isActive) requestWakeLock(); });
  syncMute();
})();
