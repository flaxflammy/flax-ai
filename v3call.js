/**
 * FLAX AI - Professional Voice Call Module (v3call.js)
 * Features: Full Animated Orb UI, Strict Female Voice Lock (Max Volume),
 * 6 Rotating English Intros, Silent Auto-Reconnect, Barge-In / Interrupt Logic.
 */
(function () {
  'use strict';

  // --- 1. Configuration & 6 Agreed English Intros ---
  const INTROS = [
    "Hey there! Great to hear from you. What's on your mind right now?",
    "Yo! Ready whenever you are. Let's get into it!",
    "Hey! The line is clear and I'm all ears. Go ahead!",
    "Welcome back! I'm ready to help. Where should we start?",
    "Yo, I'm online and ready. What are we getting into this time?",
    "Hey, good to hear from you. Drop the topic and let's lock it in."
  ];

  let introIndex = 0;
  let isCallActive = false;
  let isMuted = false;
  let isAISpeaking = false;
  let recognition = null;
  let callTimerInterval = null;
  let callSeconds = 0;
  let silenceTimer = null;
  let finalTranscript = '';
  let cachedFemaleVoice = null;
  let synth = window.speechSynthesis || null;

  // --- 2. Inject Clean CSS for Full Floating Orb UI ---
  function injectStyles() {
    if (document.getElementById('flax-v3call-styles')) return;
    const style = document.createElement('style');
    style.id = 'flax-v3call-styles';
    style.textContent = `
      #flax-call-overlay {
        position: fixed;
        inset: 0;
        background: radial-gradient(circle at center, #141923 0%, #090b10 100%);
        z-index: 99999;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 48px 24px 40px;
        font-family: system-ui, -apple-system, sans-serif;
        color: #fff;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      #flax-call-header {
        text-align: center;
      }
      #flax-call-title {
        font-size: 20px;
        font-weight: 700;
        letter-spacing: 1.5px;
        color: #e2e8f0;
      }
      #flax-call-timer {
        font-size: 15px;
        color: #94a3b8;
        margin-top: 6px;
        font-variant-numeric: tabular-nums;
      }
      #flax-orb-container {
        position: relative;
        width: 190px;
        height: 190px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #flax-orb-glow {
        position: absolute;
        inset: -18px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(56, 189, 248, 0.35) 0%, rgba(56, 189, 248, 0) 70%);
        transition: transform 0.25s ease, opacity 0.25s ease;
      }
      #flax-orb {
        width: 164px;
        height: 164px;
        border-radius: 50%;
        background: linear-gradient(145deg, #0ea5e9, #1d4ed8);
        box-shadow: 0 0 40px rgba(14, 165, 233, 0.45), inset 0 0 24px rgba(255, 255, 255, 0.25);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 18px;
        transition: transform 0.2s ease;
        position: relative;
        z-index: 2;
      }
      .flax-eyes {
        display: flex;
        gap: 34px;
      }
      .flax-eye {
        width: 18px;
        height: 22px;
        background: #ffffff;
        border-radius: 50%;
        box-shadow: 0 0 12px rgba(255, 255, 255, 0.8);
        animation: flax-blink 4.5s infinite;
      }
      .flax-mouth {
        width: 44px;
        height: 10px;
        background: #ffffff;
        border-radius: 10px;
        transition: all 0.15s ease;
      }
      /* States */
      #flax-orb-container.listening #flax-orb {
        animation: flax-pulse-listen 1.8s infinite ease-in-out;
        background: linear-gradient(145deg, #10b981, #047857);
        box-shadow: 0 0 45px rgba(16, 185, 129, 0.55);
      }
      #flax-orb-container.listening #flax-orb-glow {
        background: radial-gradient(circle, rgba(16, 185, 129, 0.45) 0%, rgba(16, 185, 129, 0) 70%);
      }
      #flax-orb-container.speaking #flax-orb {
        animation: flax-pulse-speak 0.9s infinite ease-in-out;
      }
      #flax-orb-container.speaking .flax-mouth {
        animation: flax-talk 0.28s infinite alternate ease-in-out;
      }
      #flax-orb-container.thinking #flax-orb {
        animation: flax-pulse-listen 1s infinite ease-in-out;
        background: linear-gradient(145deg, #6366f1, #4338ca);
      }
      #flax-call-controls {
        display: flex;
        align-items: center;
        gap: 28px;
      }
      .flax-btn {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        border: none;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
        cursor: pointer;
        transition: transform 0.15s ease, background 0.2s ease;
        color: #fff;
        background: rgba(255, 255, 255, 0.12);
        backdrop-filter: blur(8px);
      }
      .flax-btn:active {
        transform: scale(0.92);
      }
      .flax-btn.muted {
        background: #f59e0b;
        color: #090b10;
      }
      .flax-btn.end-call {
        width: 72px;
        height: 72px;
        background: #ef4444;
        font-size: 28px;
        box-shadow: 0 0 24px rgba(239, 68, 68, 0.45);
      }
      @keyframes flax-blink {
        0%, 92%, 100% { transform: scaleY(1); }
        95% { transform: scaleY(0.1); }
      }
      @keyframes flax-pulse-listen {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.06); }
      }
      @keyframes flax-pulse-speak {
        0%, 100% { transform: scale(1.02); }
        50% { transform: scale(1.1); }
      }
      @keyframes flax-talk {
        0% { height: 8px; width: 40px; border-radius: 8px; }
        100% { height: 26px; width: 32px; border-radius: 50%; }
      }
    `;
    document.head.appendChild(style);
  }

  // --- 3. Build Overlay UI (No distracting status texts) ---
  function createOverlay() {
    injectStyles();
    const existing = document.getElementById('flax-call-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'flax-call-overlay';
    overlay.innerHTML = `
      <div id="flax-call-header">
        <div id="flax-call-title">FLAX AI</div>
        <div id="flax-call-timer">00:00</div>
      </div>

      <div id="flax-orb-container" class="listening">
        <div id="flax-orb-glow"></div>
        <div id="flax-orb">
          <div class="flax-eyes">
            <div class="flax-eye"></div>
            <div class="flax-eye"></div>
          </div>
          <div class="flax-mouth"></div>
        </div>
      </div>

      <div id="flax-call-controls">
        <button id="flax-btn-mute" class="flax-btn" title="Mute / Unmute">🎙️</button>
        <button id="flax-btn-end" class="flax-btn end-call" title="End Call">✖</button>
      </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById('flax-btn-mute').addEventListener('click', toggleMute);
    document.getElementById('flax-btn-end').addEventListener('click', endCall);
  }

  function setOrbState(state) {
    const container = document.getElementById('flax-orb-container');
    if (!container) return;
    container.className = state; // 'listening' | 'thinking' | 'speaking'
  }

  function startTimer() {
    callSeconds = 0;
    const timerEl = document.getElementById('flax-call-timer');
    if (callTimerInterval) clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
      callSeconds++;
      const m = String(Math.floor(callSeconds / 60)).padStart(2, '0');
      const s = String(callSeconds % 60).padStart(2, '0');
      if (timerEl) timerEl.textContent = `${m}:${s}`;
    }, 1000);
  }

  // --- 4. Strict Female Voice Lock (Max Volume 1.0) ---
  function getStrictFemaleVoice() {
    if (!synth) return null;
    const voices = synth.getVoices();
    if (!voices.length) return cachedFemaleVoice;

    const preferredNames = [
      'Google US English',
      'Samantha',
      'Microsoft Zira',
      'Karen',
      'Moira',
      'Tessa',
      'Victoria',
      'Aria',
      'Jenny',
      'Kore'
    ];

    for (const name of preferredNames) {
      const found = voices.find(v => v.name.toLowerCase().includes(name.toLowerCase()));
      if (found) {
        cachedFemaleVoice = found;
        return found;
      }
    }

    const femaleFallback = voices.find(v =>
      /female|woman|girl|zira|samantha|victoria|karen|aria/i.test(v.name) && v.lang.startsWith('en')
    );
    cachedFemaleVoice = femaleFallback || voices.find(v => v.lang.startsWith('en')) || voices[0];
    return cachedFemaleVoice;
  }

  if (synth && synth.onvoiceschanged !== undefined) {
    synth.onvoiceschanged = getStrictFemaleVoice;
  }

  function speakText(text, onDone) {
    if (!isCallActive || !synth || !text) {
      if (onDone) onDone();
      return;
    }

    try { synth.cancel(); } catch (e) {}

    // Pause recognition while starting TTS to prevent speaker echo loop
    stopRecognitionSafely();

    const cleanText = text.replace(/[*_#`~>]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voice = getStrictFemaleVoice();

    if (voice) utterance.voice = voice;
    utterance.volume = 1.0; // Maximum clear volume
    utterance.rate = 0.98;  // Clear natural speed
    utterance.pitch = 1.05; // Warm feminine pitch

    isAISpeaking = true;
    setOrbState('speaking');

    utterance.onend = () => {
      isAISpeaking = false;
      if (isCallActive && !isMuted) {
        setOrbState('listening');
        startRecognitionSafely();
      }
      if (onDone) onDone();
    };

    utterance.onerror = () => {
      isAISpeaking = false;
      if (isCallActive && !isMuted) {
        setOrbState('listening');
        startRecognitionSafely();
      }
      if (onDone) onDone();
    };

    try {
      synth.speak(utterance);
    } catch (e) {
      isAISpeaking = false;
      if (onDone) onDone();
    }
  }

  // --- 5. Silent Speech Recognition & Automatic 2s Silence Trigger ---
  function initRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onresult = (event) => {
      if (!isCallActive || isMuted) return;

      // Barge-In: If user speaks while AI is speaking, interrupt immediately
      if (isAISpeaking && synth) {
        synth.cancel();
        isAISpeaking = false;
        setOrbState('listening');
      }

      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interim += transcript;
        }
      }

      // Reset silence timer every time user speaks
      if (silenceTimer) clearTimeout(silenceTimer);
      const combined = (finalTranscript + interim).trim();

      if (combined.length > 0) {
        // Trigger AI response automatically after ~2 seconds of silence
        silenceTimer = setTimeout(() => {
          const textToSend = (finalTranscript + interim).trim();
          finalTranscript = '';
          if (textToSend.length > 0 && isCallActive) {
            handleUserSpeech(textToSend);
          }
        }, 2000);
      }
    };

    // Completely SILENT error handling — NO "mtandao unasumbua" notifications
    rec.onerror = () => {
      // Do nothing loud or visible; onend handles silent restart
    };

    rec.onend = () => {
      if (isCallActive && !isMuted && !isAISpeaking) {
        setTimeout(() => {
          startRecognitionSafely();
        }, 300);
      }
    };

    return rec;
  }

  function startRecognitionSafely() {
    if (!isCallActive || isMuted) return;
    if (!recognition) recognition = initRecognition();
    if (!recognition) return;
    try {
      recognition.start();
    } catch (e) {
      // Already started — safely ignore
    }
  }

  function stopRecognitionSafely() {
    if (silenceTimer) clearTimeout(silenceTimer);
    if (!recognition) return;
    try {
      recognition.stop();
    } catch (e) {
      // Already stopped — safely ignore
    }
  }

  // --- 6. AI Response Handler (Integrates with v3.html FX.P stream) ---
  async function handleUserSpeech(userText) {
    stopRecognitionSafely();
    setOrbState('thinking');

    try {
      let aiReply = '';

      // Connect to existing FLAX AI stream in v3.html if available
      if (window.FX && window.FX.P && typeof window.FX.cfg === 'object') {
        const provider = window.FX.P[window.FX.cfg.id];
        if (provider && typeof provider.stream === 'function') {
          await provider.stream(
            [{ role: 'user', content: userText }],
            (chunk) => {
              if (typeof chunk === 'string') aiReply += chunk;
            }
          );
        }
      } else if (typeof window.sendToAI === 'function') {
        aiReply = await window.sendToAI(userText);
      }

      if (!aiReply || !aiReply.trim()) {
        aiReply = "I'm listening, go ahead and say that again.";
      }

      speakText(aiReply.trim());
    } catch (err) {
      // Fail silently back to listening without scary error popups
      if (isCallActive && !isMuted) {
        setOrbState('listening');
        startRecognitionSafely();
      }
    }
  }

  // --- 7. Call Controls ---
  function toggleMute() {
    isMuted = !isMuted;
    const btn = document.getElementById('flax-btn-mute');
    if (btn) {
      btn.classList.toggle('muted', isMuted);
      btn.textContent = isMuted ? '🔇' : '🎙️';
    }
    if (isMuted) {
      stopRecognitionSafely();
      if (synth) synth.cancel();
      isAISpeaking = false;
    } else {
      setOrbState('listening');
      startRecognitionSafely();
    }
  }

  function startCall() {
    if (isCallActive) return;
    isCallActive = true;
    isMuted = false;
    finalTranscript = '';

    createOverlay();
    startTimer();

    // Rotate through the 6 English-only intro lines
    const intro = INTROS[introIndex % INTROS.length];
    introIndex++;

    speakText(intro);
  }

  function endCall() {
    isCallActive = false;
    isAISpeaking = false;
    finalTranscript = '';

    if (callTimerInterval) clearInterval(callTimerInterval);
    if (silenceTimer) clearTimeout(silenceTimer);
    stopRecognitionSafely();
    if (synth) {
      try { synth.cancel(); } catch (e) {}
    }

    const overlay = document.getElementById('flax-call-overlay');
    if (overlay) overlay.remove();
  }

  // Expose public API for v3.html buttons
  window.FLAXCall = {
    start: startCall,
    end: endCall,
    toggleMute: toggleMute
  };
  window.startVoiceCall = startCall;
  window.endVoiceCall = endCall;
})();

