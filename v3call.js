/**
 * FLAX AI - V3 Call Engine (Standard /api/chat + Enhanced Web Speech API)
 * Inaanza hapo hapo ukigusa kitufe cha #call na kusalimia kwa misemo 6 inayozunguka.
 */

class FlaxV3Call {
  constructor(config = {}) {
    this.apiUrl = config.apiUrl || '/api/chat';

    this.onStateChange = config.onStateChange || (() => {});
    this.onTranscript = config.onTranscript || (() => {});
    this.onVolumeLevel = config.onVolumeLevel || (() => {});
    this.onError = config.onError || (() => {});

    this.isActive = false;
    this.isMuted = false;
    this.isAISpeaking = false;
    this.isProcessing = false;
    this.selectedVoice = null;
    this.recognition = null;
    this.synth = window.speechSynthesis || null;
    this.currentAbortController = null;
    this.orbTimer = null;
    this.restartTimeout = null;

    // Misemo 6 inayozunguka kila call ikianza
    this.intros = [
      "Yo! Flax AI hapa, niko live. Tuambie tunaanzia wapi leo?",
      "Hey there! Karibu sana kwenye call. What's on your mind right now?",
      "Habari kiongozi! Sauti iko safi na niko tayari. Unasemaje?",
      "What's good! Niko hewani nakusikiliza. Talk to me, let's build!",
      "Mambo vipi! Flax AI iko moto muda huu. Tuongee nini leo?",
      "Hey! I'm locked in and ready to go. Unaweza kuanza tu kwa Kiswahili au Kiingereza."
    ];
    this.introIndex = parseInt(localStorage.getItem('flaxai_intro_idx') || '0', 10);

    if (this.synth) {
      this._lockVoice();
      this.synth.onvoiceschanged = () => this._lockVoice();
    }
  }

  _lockVoice() {
    if (!this.synth) return null;
    const voices = this.synth.getVoices();
    if (!voices || voices.length === 0) return null;

    const pref = (localStorage.getItem('flaxai_voice') || 'male').toLowerCase();
    const wantsFemale = pref.includes('female') || pref.includes('kore') || pref.includes('kike');

    const femaleKeywords = ['female', 'zira', 'samantha', 'karen', 'moira', 'tessa', 'fiona', 'google us english', 'heera'];
    const maleKeywords = ['male', 'david', 'daniel', 'alex', 'fred', 'george', 'rishi', 'thomas', 'mark'];

    let chosen = null;
    if (wantsFemale) {
      chosen = voices.find(v => femaleKeywords.some(k => v.name.toLowerCase().includes(k))) ||
               voices.find(v => v.lang.startsWith('en') && !maleKeywords.some(k => v.name.toLowerCase().includes(k)));
    } else {
      chosen = voices.find(v => maleKeywords.some(k => v.name.toLowerCase().includes(k))) ||
               voices.find(v => v.lang.startsWith('en') && !femaleKeywords.some(k => v.name.toLowerCase().includes(k)));
    }

    this.selectedVoice = chosen || voices.find(v => v.lang.startsWith('sw')) || voices.find(v => v.lang.startsWith('en')) || voices[0];
    return this.selectedVoice;
  }

  _getNextIntro() {
    const intro = this.intros[this.introIndex % this.intros.length];
    this.introIndex = (this.introIndex + 1) % this.intros.length;
    localStorage.setItem('flaxai_intro_idx', String(this.introIndex));
    return intro;
  }

  start() {
    if (this.isActive) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.onError('Browser yako haisapoti sauti. Tafadhali tumia Google Chrome.');
      return;
    }

    this.isActive = true;
    this.isMuted = false;
    this.isProcessing = false;
    this.onStateChange('connecting');

    if (this.synth) {
      this.synth.cancel();
      this._lockVoice();
    }

    this._initRecognition(SpeechRecognition);
    this._startOrbPulse();

    // Anza hapo hapo na mmoja wa misemo 6
    const intro = this._getNextIntro();
    this.onTranscript('assistant', intro);
    this._speak(intro, () => {
      if (this.isActive && !this.isMuted) {
        this._startListening();
      }
    });
  }

  _initRecognition(SpeechRecognition) {
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false;
    this.recognition.interimResults = false;
    this.recognition.lang = 'sw-TZ';

    this.recognition.onstart = () => {
      if (this.isActive && !this.isAISpeaking && !this.isProcessing && !this.isMuted) {
        this.onStateChange('listening');
      }
    };

    this.recognition.onresult = (event) => {
      if (!this.isActive || this.isMuted) return;
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (!transcript) return;

      this.onTranscript('user', transcript);
      this._sendToAI(transcript);
    };

    this.recognition.onerror = (event) => {
      if (!this.isActive) return;
      if (event.error === 'no-speech' || event.error === 'aborted') {
        this._scheduleRestart(300);
        return;
      }
      if (event.error === 'not-allowed') {
        this.onError('Ruhusu Microphone kwenye settings za browser yako.');
        this.end();
        return;
      }
      this._scheduleRestart(800);
    };

    this.recognition.onend = () => {
      if (this.isActive && !this.isAISpeaking && !this.isProcessing && !this.isMuted) {
        this._scheduleRestart(250);
      }
    };
  }

  _startListening() {
    if (!this.isActive || this.isMuted || this.isAISpeaking || !this.recognition) return;
    try {
      this.recognition.start();
    } catch (_) {}
  }

  _stopListening() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch (_) {}
  }

  _scheduleRestart(delay = 300) {
    clearTimeout(this.restartTimeout);
    this.restartTimeout = setTimeout(() => {
      if (this.isActive && !this.isMuted && !this.isAISpeaking && !this.isProcessing) {
        this._startListening();
      }
    }, delay);
  }

  async _sendToAI(userText) {
    this.isProcessing = true;
    this._stopListening();
    this.onStateChange('thinking');

    if (this.currentAbortController) {
      this.currentAbortController.abort();
    }
    this.currentAbortController = new AbortController();

    const callInstruction = `[VOICE CALL MODE - Reply in the exact language the user spoke (Swahili for Swahili, English for English). Keep it SHORT, 1 to 2 natural spoken sentences only. No bullet points, no markdown, no links or URLs.]\nUser: ${userText}`;

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: this.currentAbortController.signal,
        body: JSON.stringify({
          message: callInstruction,
          voiceCall: true
        })
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      let reply = data.reply || data.text || data.response || data.message || '';
      reply = this._cleanTextForSpeech(reply);

      if (!reply) {
        reply = 'Samahani, sijapata jibu hapo. Hebu rudia tena kiongozi.';
      }

      this.isProcessing = false;
      this.onTranscript('assistant', reply);

      this._speak(reply, () => {
        if (this.isActive && !this.isMuted) {
          this._scheduleRestart(200);
        }
      });
    } catch (err) {
      this.isProcessing = false;
      if (err.name === 'AbortError') return;

      console.error('[V3Call] API Error:', err);
      const fallback = 'Mtandao umecheza kidogo, rudia tena nakusikiliza.';
      this._speak(fallback, () => {
        if (this.isActive && !this.isMuted) {
          this._scheduleRestart(400);
        }
      });
    }
  }

  _cleanTextForSpeech(text) {
    return String(text)
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[*_`#~>]/g, '')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  _speak(text, onDone) {
    if (!this.synth) {
      if (onDone) onDone();
      return;
    }

    this.synth.cancel();
    this.isAISpeaking = true;
    this._stopListening();
    this.onStateChange('speaking');

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = this.selectedVoice || this._lockVoice();
    if (voice) utterance.voice = voice;

    utterance.volume = 1.0;
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.isAISpeaking = false;
      this.onVolumeLevel(0);
      if (onDone) onDone();
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    // Watchdog ya kuzuia kimya kirefu
    const maxWait = Math.min(Math.max(text.length * 110, 4000), 15000);
    setTimeout(finish, maxWait);

    this.synth.speak(utterance);
  }

  _startOrbPulse() {
    clearInterval(this.orbTimer);
    this.orbTimer = setInterval(() => {
      if (!this.isActive) return;
      if (this.isAISpeaking) {
        this.onVolumeLevel(0.45 + Math.random() * 0.55);
      } else {
        this.onVolumeLevel(0);
      }
    }, 120);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this._stopListening();
      this.onStateChange('muted');
    } else {
      if (!this.isAISpeaking && !this.isProcessing) {
        this._startListening();
      }
      this.onStateChange(this.isAISpeaking ? 'speaking' : 'listening');
    }
    return this.isMuted;
  }

  end() {
    this.isActive = false;
    this.isAISpeaking = false;
    this.isProcessing = false;
    clearTimeout(this.restartTimeout);
    clearInterval(this.orbTimer);

    if (this.currentAbortController) {
      this.currentAbortController.abort();
      this.currentAbortController = null;
    }

    this._stopListening();
    if (this.synth) this.synth.cancel();

    this.onVolumeLevel(0);
    this.onStateChange('ended');
  }
}

window.FlaxV3Call = FlaxV3Call;

// === AUTO-CONNECTOR: INAPIGA SIMU HAPO HAPO UKIGUSA KITUFE CHA #call ===
(function () {
  function initCallButton() {
    var callBtn = document.getElementById('call');
    if (!callBtn) return;

    // Ondoa listener ya zamani iliyokuwa inafungua modal ya "Inakuja Sehemu ya 4"
    var freshBtn = callBtn.cloneNode(true);
    callBtn.parentNode.replaceChild(freshBtn, callBtn);

    var oldModal = document.getElementById('co');
    if (oldModal) oldModal.style.display = 'none';

    var v3Call = new FlaxV3Call({
      apiUrl: '/api/chat',
      onStateChange: function (state) {
        if (state === 'ended') {
          freshBtn.style.color = '';
          freshBtn.classList.remove('active', 'calling');
        } else {
          freshBtn.style.color = '#00e676';
          freshBtn.classList.add('active', 'calling');
        }
        if (window.FX && FX.toast) {
          if (state === 'connecting') FX.toast('Inaunganisha simu...');
          if (state === 'listening') FX.toast('Nakusikiliza...');
          if (state === 'thinking') FX.toast('Inafikiri...');
          if (state === 'speaking') FX.toast('FLAX AI inaongea...');
          if (state === 'ended') FX.toast('Simu imekatika.');
        }
      },
      onTranscript: function (role, text) {
        console.log('[V3Call ' + role + ']:', text);
      },
      onError: function (msg) {
        if (window.FX && FX.toast) FX.toast(msg);
        else alert(msg);
      }
    });

    window.v3CallInstance = v3Call;

    freshBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (v3Call.isActive) {
        v3Call.end();
      } else {
        v3Call.start();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCallButton);
  } else {
    initCallButton();
  }
})();
