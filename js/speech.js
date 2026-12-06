const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const IS_ANDROID = /Android/i.test(navigator.userAgent || '');
const DEFAULT_LANG = 'it-IT';

let activeSession = null;
let sessionSeq = 0;
let cachedVoices = [];

export function isRecognitionSupported() {
  return Boolean(SpeechRecognitionCtor);
}

export function isSynthesisSupported() {
  return 'speechSynthesis' in window;
}

export function getItalianVoices() {
  if (!isSynthesisSupported()) return [];
  const all = window.speechSynthesis.getVoices() || [];
  if (all.length) cachedVoices = all;
  const source = all.length ? all : cachedVoices;

  const italian = source.filter((v) => /^it(-|_|$)/i.test(v.lang));
  italian.sort((a, b) => {
    const score = (v) => {
      let s = 0;
      if (/^it-IT/i.test(v.lang)) s += 4;
      else if (/^it/i.test(v.lang)) s += 2;
      if (/Google|Natural|Enhanced|Alice|Federica|Luca|Paola|Elsa|Diego|Isabella|Cosimo|Silvia|Siri/i.test(v.name)) {
        s += 5;
      }
      if (v.localService) s += 1;
      return s;
    };
    return score(b) - score(a);
  });
  return italian;
}

export function subscribeVoicesChanged(callback) {
  if (!isSynthesisSupported()) return;
  const handler = () => callback(getItalianVoices());
  window.speechSynthesis.addEventListener?.('voiceschanged', handler);
  if ('onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = handler;
  }
  // Immediate invoke + short retry for mobile browsers
  handler();
  setTimeout(handler, 400);
}

export function stopSpeaking() {
  if (isSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function speakText(text, { voiceURI = '', lang = DEFAULT_LANG, rate = 1.0, onStart, onEnd } = {}) {
  if (!isSynthesisSupported() || !text || !text.trim()) {
    onEnd?.();
    return false;
  }

  stopSpeaking();

  const targetLang = lang || DEFAULT_LANG;
  const utterance = new SpeechSynthesisUtterance(text.trim());
  utterance.rate = Number(rate) || 1.0;
  utterance.lang = targetLang;

  const voices = getItalianVoices();
  let chosen = null;
  if (voiceURI) {
    chosen = voices.find((v) => v.voiceURI === voiceURI);
  }
  if (!chosen) {
    chosen =
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
      voices[0] ||
      null;
  }
  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  try {
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

function joinChunks(...parts) {
  return parts
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clearSessionTimers(session) {
  if (!session) return;
  if (session.restartTimer) {
    clearTimeout(session.restartTimer);
    session.restartTimer = null;
  }
  if (session.stopFallbackTimer) {
    clearTimeout(session.stopFallbackTimer);
    session.stopFallbackTimer = null;
  }
}

function finalizeSession(session, shouldSubmit) {
  if (!session || session.finished) return;
  session.finished = true;
  clearSessionTimers(session);

  if (activeSession === session) {
    activeSession = null;
  }
  session.recognition = null;

  const text = joinChunks(session.committedText, session.segFinal, session.segInterim);
  session.onEnd?.();

  if (shouldSubmit) {
    if (text) {
      session.onFinal?.(text);
    } else {
      session.onEmpty?.();
    }
  }
}

function launchSegment(session) {
  if (!session || session.finished || session.cancelled || session.manualStop || activeSession !== session) {
    return false;
  }

  const recognition = new SpeechRecognitionCtor();
  session.recognition = recognition;
  session.lastStartTs = Date.now();
  recognition.lang = session.lang;
  recognition.interimResults = true;
  // Android Chrome duplicates words with continuous=true; use auto-restart loop there instead
  recognition.continuous = !IS_ANDROID;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    if (session.finished || session.cancelled || session.recognition !== recognition) return;

    let segFinal = '';
    let segInterim = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const res = event.results[i];
      const piece = (res?.[0]?.transcript || '').trim();
      if (!piece) continue;
      if (res.isFinal) {
        segFinal = segFinal ? `${segFinal} ${piece}` : piece;
      } else {
        segInterim = segInterim ? `${segInterim} ${piece}` : piece;
      }
    }

    session.segFinal = segFinal;
    session.segInterim = segInterim;
    session.rapidEmptyRestarts = 0;

    const preview = joinChunks(session.committedText, session.segFinal, session.segInterim);
    if (preview) {
      session.onInterim?.(preview);
    }
  };

  recognition.onerror = (event) => {
    if (session.finished || session.cancelled || session.recognition !== recognition) return;
    const code = event?.error || 'unknown';

    // Ignore harmless silence/abort events so pauses for breath never cut off the user
    if (code === 'aborted' || code === 'no-speech') {
      return;
    }

    let msg = 'Nie udało się rozpoznać mowy. Spróbuj ponownie.';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      msg = 'Brak dostępu do mikrofonu. Zezwól przeglądarce na użycie mikrofonu.';
    } else if (code === 'network') {
      msg = 'Błąd sieciowy rozpoznawania mowy. Sprawdź połączenie z internetem.';
    } else if (code === 'audio-capture') {
      msg = 'Nie wykryto mikrofonu w urządzeniu.';
    }

    session.cancelled = true;
    clearSessionTimers(session);
    try {
      recognition.abort();
    } catch {
      // ignore
    }
    finalizeSession(session, false);
    session.onError?.(msg);
  };

  recognition.onend = () => {
    if (session.finished || session.recognition !== recognition) return;
    session.recognition = null;

    // Commit everything captured in this segment before stopping or seamlessly restarting
    const segText = joinChunks(session.segFinal, session.segInterim);
    if (segText) {
      session.committedText = joinChunks(session.committedText, segText);
      session.rapidEmptyRestarts = 0;
    }
    session.segFinal = '';
    session.segInterim = '';

    if (session.cancelled) {
      finalizeSession(session, false);
      return;
    }

    if (session.manualStop) {
      finalizeSession(session, true);
      return;
    }

    // Browser auto-ended during a pause/silence — restart seamlessly until user clicks Stop/Wyślij
    const elapsedMs = Date.now() - session.lastStartTs;
    if (!segText && elapsedMs < 400) {
      session.rapidEmptyRestarts += 1;
      if (session.rapidEmptyRestarts >= 5) {
        finalizeSession(session, Boolean(session.committedText));
        if (!session.committedText) {
          session.onError?.('Mikrofon przerwał nagrywanie. Spróbuj kliknąć „Mów” jeszcze raz.');
        }
        return;
      }
    }

    session.restartTimer = setTimeout(() => {
      session.restartTimer = null;
      launchSegment(session);
    }, 120);
  };

  try {
    recognition.start();
    return true;
  } catch (err) {
    session.recognition = null;
    const hasCommitted = Boolean(session.committedText);
    finalizeSession(session, hasCommitted);
    if (!hasCommitted) {
      session.onError?.(err?.message || 'Nie udało się uruchomić mikrofonu.');
    }
    return false;
  }
}

export function stopListening({ submit = false } = {}) {
  const session = activeSession;
  if (!session || session.finished) return;

  clearSessionTimers(session);

  if (!submit) {
    session.cancelled = true;
    const rec = session.recognition;
    session.recognition = null;
    if (rec) {
      try {
        rec.abort();
      } catch {
        // ignore
      }
    }
    finalizeSession(session, false);
    return;
  }

  // Manual finish: flush the final words from the active segment, then submit
  session.manualStop = true;
  if (session.recognition) {
    try {
      session.recognition.stop();
    } catch {
      finalizeSession(session, true);
      return;
    }
    // Safety fallback in case a mobile browser fails to emit onend after stop()
    session.stopFallbackTimer = setTimeout(() => {
      finalizeSession(session, true);
    }, 700);
  } else {
    finalizeSession(session, true);
  }
}

export function startListening({ lang = DEFAULT_LANG, onInterim, onFinal, onEmpty, onEnd, onError } = {}) {
  if (!SpeechRecognitionCtor) {
    onError?.('Twoja przeglądarka nie obsługuje rozpoznawania mowy. Użyj przycisku klawiatury ⌨️.');
    return false;
  }

  stopSpeaking();
  stopListening({ submit: false });

  const session = {
    id: ++sessionSeq,
    lang: lang || DEFAULT_LANG,
    recognition: null,
    committedText: '',
    segFinal: '',
    segInterim: '',
    manualStop: false,
    cancelled: false,
    finished: false,
    restartTimer: null,
    stopFallbackTimer: null,
    lastStartTs: 0,
    rapidEmptyRestarts: 0,
    onInterim,
    onFinal,
    onEmpty,
    onEnd,
    onError
  };

  activeSession = session;
  return launchSegment(session);
}
