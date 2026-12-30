import { useEffect, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { voiceService } from '../../services/voiceService';
import './voice.css';

/**
 * Compact, default-enabled Voice Interaction button for BriefReady analyzer.
 * Automatically binds to the voiceService instance prepared during Genesis loading.
 * Requests microphone permission via the browser's native prompt ONLY when clicked.
 */
export default function VoiceButton({ onTranscript, onCommand }) {
  const [voice, setVoice] = useState(() => voiceService.getState());
  const [interim, setInterim] = useState('');

  useEffect(() => {
    const unsubscribe = voiceService.subscribe(setVoice);
    // Ensure initialized even if loader was skipped or component mounted standalone
    if (!voiceService.getState().initialized) {
      voiceService.prepare();
    }
    return () => {
      unsubscribe();
      voiceService.stop();
    };
  }, []);

  const handleToggleListening = () => {
    if (voice.listening) {
      voiceService.stop();
      setInterim('');
      return;
    }

    voiceService.start({
      onTranscript: (text) => {
        if (onTranscript) onTranscript(text);
      },
      onInterim: (text) => setInterim(text),
      onCommand: (cmd) => {
        if (onCommand) onCommand(cmd);
      },
    });
  };

  const disabled = !voice.supported || voice.permission === 'denied';

  let statusLabel = 'VOICE READY';
  if (!voice.supported) statusLabel = 'VOICE UNAVAILABLE';
  else if (voice.permission === 'denied') statusLabel = 'MIC DENIED';
  else if (voice.listening) statusLabel = 'LISTENING…';

  return (
    <div className="br-voice-wrap">
      <button
        type="button"
        className={`br-voice-btn ${voice.listening ? 'is-listening' : ''} ${disabled ? 'is-unavailable' : ''}`}
        onClick={handleToggleListening}
        disabled={disabled}
        aria-pressed={voice.listening}
        title={
          !voice.supported
            ? 'Speech recognition is not supported in this browser'
            : voice.permission === 'denied'
              ? 'Microphone access is denied in browser settings'
              : voice.listening
                ? 'Stop voice input (say "stop listening", "analyze request", or "clear input")'
                : 'Start voice dictation (voice engine ready by default)'
        }
      >
        {voice.listening ? <Mic size={15} /> : disabled ? <MicOff size={15} /> : <Mic size={15} />}
        <span>{statusLabel}</span>
        {voice.listening && <span className="br-voice-dot" aria-hidden="true" />}
      </button>

      {interim && (
        <span className="br-voice-interim" aria-live="polite">
          “{interim}”
        </span>
      )}
    </div>
  );
}
