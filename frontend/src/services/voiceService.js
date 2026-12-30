/**
 * BRIEFREADY — Voice Readiness & Speech Recognition Service
 *
 * Design principles:
 * - Enabled and prepared automatically by default (no global enable toggle required).
 * - Strictly separates *application voice readiness* from *browser microphone permission*.
 * - NEVER calls getUserMedia() or starts recording automatically on load.
 * - NEVER autoplays audio or bypasses browser permissions.
 * - Gracefully degrades on unsupported browsers or denied microphone access.
 */

const VOICE_ENABLED_KEY = 'briefready_voice_enabled';

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

class BriefReadyVoiceService {
  constructor() {
    this.RecognitionCtor = null;
    this.recognition = null;
    this.enabled = true; // Enabled by default per application policy
    this.initialized = false;
    this.supported = false;
    this.synthesisSupported = false;
    this.permission = 'unknown'; // 'granted' | 'prompt' | 'denied' | 'unsupported' | 'unknown'
    this.listening = false;
    this.error = null;
    this.listeners = new Set();
    this.permissionStatusObj = null;
  }

  _readStoredEnabled() {
    try {
      const saved = window.localStorage.getItem(VOICE_ENABLED_KEY);
      // Only disable if a user explicitly persisted '0'
      return saved === '0' ? false : true;
    } catch {
      return true;
    }
  }

  getState() {
    return {
      enabled: this.enabled,
      initialized: this.initialized,
      supported: this.supported,
      synthesisSupported: this.synthesisSupported,
      permission: this.permission,
      listening: this.listening,
      ready: this.initialized && this.enabled && this.supported && this.permission !== 'denied',
      error: this.error,
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  _emit() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  /**
   * Read-only microphone permission query via Permissions API.
   * Does NOT prompt the user and does NOT start microphone recording.
   */
  async queryMicrophonePermission() {
    if (typeof navigator === 'undefined' || !navigator.permissions || !navigator.permissions.query) {
      return this.supported ? 'prompt' : 'unsupported';
    }

    try {
      const status = await navigator.permissions.query({ name: 'microphone' });
      this.permission = status.state; // 'granted' | 'prompt' | 'denied'

      if (!this.permissionStatusObj) {
        this.permissionStatusObj = status;
        status.onchange = () => {
          this.permission = status.state;
          if (status.state === 'denied' && this.listening) {
            this.stop();
          }
          this._emit();
        };
      }

      return status.state;
    } catch {
      // Safari / older browsers may reject { name: 'microphone' }
      return this.supported ? 'prompt' : 'unsupported';
    }
  }

  /**
   * Prepares the voice engine automatically during the Genesis loading lifecycle.
   * Never records audio or triggers a permission prompt prematurely.
   */
  async prepare() {
    this.enabled = this._readStoredEnabled();
    this.RecognitionCtor = getRecognitionConstructor();
    this.supported = Boolean(this.RecognitionCtor);
    this.synthesisSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

    if (!this.supported) {
      this.permission = 'unsupported';
      this.initialized = true;
      this._emit();
      return this.getState();
    }

    // Create reusable recognition engine without starting it
    if (!this.recognition) {
      const rec = new this.RecognitionCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      this.recognition = rec;
    }

    this.permission = await this.queryMicrophonePermission();
    this.initialized = true;
    this.error = null;
    this._emit();
    return this.getState();
  }

  /**
   * Builds a concise honest diagnostic label for Genesis HUD.
   */
  getDiagnosticDetail() {
    if (!this.supported) return 'VOICE UNSUPPORTED · TEXT MODE';
    if (!this.enabled) return 'VOICE PAUSED BY USER';
    if (this.permission === 'denied') return 'MIC DENIED · TEXT MODE';
    if (this.permission === 'granted') return 'VOICE READY · MIC GRANTED';
    return 'VOICE READY · MIC ON CLICK';
  }

  /**
   * Parses lightweight BriefReady voice commands from a finalized phrase.
   */
  parseCommand(rawText) {
    const normalized = rawText.trim().toLowerCase().replace(/[.,!?]+$/g, '');
    if (normalized === 'analyze request' || normalized === 'analyze now' || normalized === 'run analysis') {
      return { type: 'analyze' };
    }
    if (normalized === 'clear input' || normalized === 'clear request' || normalized === 'clear message') {
      return { type: 'clear' };
    }
    if (normalized === 'stop listening' || normalized === 'stop voice') {
      return { type: 'stop' };
    }
    return { type: 'dictate', text: rawText.trim() };
  }

  /**
   * Explicitly starts microphone listening in response to a user gesture.
   * Allows the browser to show its native microphone permission prompt if needed.
   */
  start({ onTranscript, onInterim, onCommand, onError } = {}) {
    if (!this.supported || !this.recognition) {
      this.error = 'Speech recognition is not supported in this browser.';
      this._emit();
      if (onError) onError(this.error);
      return false;
    }

    if (this.permission === 'denied') {
      this.error = 'Microphone permission is denied. Enable it in browser site settings.';
      this._emit();
      if (onError) onError(this.error);
      return false;
    }

    if (this.listening) return true;

    // Ensure enabled flag stays active when user invokes voice
    this.enabled = true;
    this.error = null;

    const rec = this.recognition;

    rec.onstart = () => {
      this.listening = true;
      this.permission = 'granted';
      this.error = null;
      this._emit();
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          const parsed = this.parseCommand(transcript);
          if (parsed.type === 'dictate') {
            if (onTranscript) onTranscript(parsed.text);
          } else {
            if (onCommand) onCommand(parsed.type);
            if (parsed.type === 'stop') this.stop();
          }
        } else {
          interim += transcript;
        }
      }
      if (onInterim) onInterim(interim.trim());
    };

    rec.onerror = (event) => {
      const code = event?.error || 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        this.permission = 'denied';
        this.error = 'Microphone access denied. You can continue using text input.';
      } else if (code === 'no-speech') {
        // Harmless silence — keep quiet
        return;
      } else if (code === 'aborted') {
        this.listening = false;
        this._emit();
        return;
      } else {
        this.error = `Voice input error: ${code}`;
      }
      this.listening = false;
      this._emit();
      if (onError) onError(this.error);
    };

    rec.onend = () => {
      this.listening = false;
      if (onInterim) onInterim('');
      this._emit();
    };

    try {
      rec.start();
      return true;
    } catch (err) {
      this.listening = false;
      this.error = err?.message || 'Unable to start speech recognition.';
      this._emit();
      if (onError) onError(this.error);
      return false;
    }
  }

  stop() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      // Safe no-op if already stopped
    }
    this.listening = false;
    this._emit();
  }
}

export const voiceService = new BriefReadyVoiceService();
