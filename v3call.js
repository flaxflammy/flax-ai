/**
 * FLAX AI - V3 Call Engine (Standard /api/chat + Enhanced Web Speech API)
 * Inafanya kazi 100% kwenye Android Chrome / Mobile Browsers bila kuhitaji WebSocket mpya.
 */

class FlaxV3Call {
  constructor(config = {}) {
    // Tumia API route yako ya kawaida (inayofanya kazi kwenye chat)
    this.apiUrl = config.apiUrl || '/api/chat';

    // Callbacks za kuunganisha na UI yako
    this.onStateChange = config.onStateChange || (() => {}); // 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'ended'
    this.onTranscript = config.onTranscript || (() => {});   // (role, text) => kuhifadhi kwenye chat thread
    this.onVolumeLevel = config.onVolumeLevel || (() => {}); // (0.0 hadi 1.0) => kuendesha kiduara (Orb)
    this.onError = config.onError || (() => {});

    // State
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

    // 6 Rotational Bilingual Intros
    this.intros = [
      "Yo! Flax AI hapa, niko live. Tuambie tunaanzia wapi leo?",
      "Hey there! Karibu sana kwenye call. What's on your mind right now?",
      "Habari kiongozi! Sauti iko safi na niko tayari. Unasemaje?",
      "What's good! Niko hewani nakusikiliza. Talk to me, let's build!",
      "Mambo vipi! Flax AI iko moto muda huu. Tuongee nini leo?",
      "Hey! I'm locked in and ready to go. Unaweza kuanza tu kwa Kiswahili au Kiingereza."
    ];
    this.introIndex = parseInt(localStorage.getItem('flaxai_intro_idx') || '0', 10);

    // Kujaza sauti mapema (Android Chrome hupakia voices kwa kuchelewa)
    if (this.synth) {
      this._lockVoice();
      this.synth.onvoiceschanged = () => this._lockVoice();
    }
  }

  /**
   * 1. STRICT VOICE LOCK (Kiume au Kike kutoka Settings)
   */
  _lockVoice() {
    if (!this.synth) return null;
    const voices = this.synth.getVoices();
    if (!voices || voices.length === 0) return null;

    const pref = (localStorage.getItem('flaxai_voice') || 'male').toLowerCase();
    const wantsFemale = pref.includes('female') || pref.includes('kore') || pref.includes('kike');

    // Orodha ya majina ya sauti za kike na kiume kwenye Android / Chrome / Safari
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

    // Fallback ya mwisho ili isikose sauti kabisa
    this.selectedVoice = chosen || voices.find(v => v.lang.startsWith('sw')) || voices.find(v => v.lang.startsWith('en')) || voices[0];
    return this.selectedVoice;
  }

  _getNextIntro() {
    const intro = this.intros[this.introIndex % this.intros.length];
    this.introIndex = (this.introIndex + 1) % this.intros.length;
    localStorage.setItem('flaxai_intro_idx', String(this.introIndex));
    return intro;
  }

  /**
   * 2. START CALL
   */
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

    // Fungua sauti mara moja kwa sababu simu nyingi huzuia audio isiyoanzishwa na click
    if (this.synth) {
      this.synth.cancel();
      this._lockVoice();
    }

    this._initRecognition(SpeechRecognition);
    this._startOrbPulse();

    // Toa salamu ya mzunguko (Rotational Intro)
    const intro = this._getNextIntro();
    this.onTranscript('assistant', intro);
    this._speak(intro, () => {
      if (this.isActive && !this.isMuted) {
        this._startListening();
      }
    });
  }

  /**
   * 3. MICROPHONE RECOGNITION (Bilingual & Auto-Restart)
   */
  _initRecognition(SpeechRecognition) {
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false;       // Funga kila sentensi ili ijibu chap chap
    this.recognition.interimResults = false;
    this.recognition.lang = 'sw-TZ';           // Inaelewa Kiswahili na Kiingereza vizuri kwenye Android

    this.recognition.onstart = () => {
      if (this.isActive && !this.isAISpeaking && !this.isProcessing && !this.isMuted) {
        this.onStateChange('listening');
      }
    };

    this.recognition.onresult = (event) => {
      if (!this.isActive || this.isMuted) return;
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (!transcript) return;

      // Hifadhi kauli ya mtumiaji kwenye chat thread
      this.onTranscript('user', transcript);
      this._sendToAI(transcript);
    };

    this.recognition.onerror = (event) => {
      if (!this.isActive) return;
      // Usikate simu kwa makosa madogo kama 'no-speech' au 'aborted'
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
    } catch (_) {
      // Kama tayari iko wazi, puuza kosa
    }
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

  /**
   * 4. TUMA UJUMBE KWENYE API YA KAWAIDA (/api/chat)
   */
  async _sendToAI(userText) {
    this.isProcessing = true;
    this._stopListening();
    this.onStateChange('thinking');

    if (this.currentAbortController) {
      this.currentAbortController.abort();
    }
    this.currentAbortController = new AbortController();

    // Prompt inayolazimisha Bilingual Mirroring & Smart Short Answers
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

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      let reply = data.reply || data.text || data.response || data.message || '';

      // Safisha alama za markdown na links ili sauti isikike vizuri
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

  /**
   * 5. SAFI YA MAANDISHI (Ondoa **, #, URLs, n.k. kabla ya kusoma)
   */
  _cleanTextForSpeech(text) {
    return String(text)
      .replace(/https?:\/\/\S+/g, '')        // Ondoa links
      .replace(/[*_`#~>]/g, '')              // Ondoa alama za markdown
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')    // Ondoa markdown links
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 6. SAUTI IMARA (Volume 1.0 Max + Voice Lock)
   */
  _speak(text, onDone) {
    if (!this.synth) {
      if (onDone) onDone();
      return;
    }

    this.synth.cancel(); // Kata sauti yoyote ya zamani mara moja
    this.isAISpeaking = true;
    this._stopListening();
    this.onStateChange('speaking');

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = this.selectedVoice || this._lockVoice();
    if (voice) utterance.voice = voice;

    utterance.volume = 1.0; // Sauti ya mwisho / ya nguvu zaidi kwenye browser
    utterance.rate = 1.02;  // Spidi ya kawaida yenye uhai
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

    // Anti-Silence Watchdog: kama browser ikiganda bila kuita onend, irudishe uhai
    const maxWait = Math.min(Math.max(text.length * 110, 4000), 15000);
    setTimeout(finish, maxWait);

    this.synth.speak(utterance);
  }

  /**
   * 7. FLOATING ORB ANIMATION
   */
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

  /**
   * 8. CONTROLS: MUTE & END CALL
   */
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
    if (this.synth) {
      this.synth.cancel();
    }

    this.onVolumeLevel(0);
    this.onStateChange('ended');
  }
}

if (typeof window !== 'undefined') {
  window.FlaxV3Call = FlaxV3Call;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FlaxV3Call;
}
