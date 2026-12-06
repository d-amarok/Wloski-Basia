import {
  APP_CONFIG,
  PROFILE,
  FREE_TOPICS,
  ROLEPLAY_SCENARIOS,
  LISTENING_PRESETS
} from './config.js';
import {
  getGlobalSettings,
  saveGlobalSettings,
  loadProfileData,
  saveProfileData,
  addRecentCustomItem,
  addMistakeToProfile,
  toggleMistakeMastered,
  deleteMistakeFromProfile,
  exportProfileToJson,
  parseImportedProfileJson,
  applyImportedProfileData
} from './storage.js';
import {
  isRecognitionSupported,
  getItalianVoices,
  subscribeVoicesChanged,
  speakText,
  stopSpeaking,
  startListening,
  stopListening
} from './speech.js';
import {
  testGeminiConnection,
  generateSessionOpener,
  sendConversationTurn
} from './gemini.js';

/* ==========================================================================
   STATE
   ========================================================================== */
const state = {
  global: getGlobalSettings(),
  activeProfileId: PROFILE.id,
  profile: loadProfileData(PROFILE.id),
  activeTab: 'chat', // 'chat' | 'mistakes' | 'settings'
  launcherMode: 'free', // 'free' | 'roleplay' | 'mistakes' | 'listening'
  showingLauncher: true,
  mistakeFilter: 'active', // 'active' | 'mastered' | 'all'
  isSending: false,
  isRecording: false,
  isFinalizingRecording: false,
  keyboardOpen: !isRecognitionSupported(),
  pendingImport: null, // { parsed }
  toastTimer: null
};

/* ==========================================================================
   DOM REFERENCES
   ========================================================================== */
const $ = (id) => document.getElementById(id);

const els = {
  apiKeyBanner: $('api-key-banner'),
  btnBannerSettings: $('btn-banner-settings'),

  btnProfileSettings: $('btn-profile-settings'),
  topbarAvatar: $('topbar-avatar'),
  topbarName: $('topbar-name'),
  topbarLevel: $('topbar-level'),
  navMistakesBadge: $('nav-mistakes-badge'),

  tabChat: $('tab-chat'),
  tabMistakes: $('tab-mistakes'),
  tabSettings: $('tab-settings'),

  btnOpenLauncher: $('btn-open-launcher'),
  activeModeIcon: $('active-mode-icon'),
  activeModeTitle: $('active-mode-title'),
  btnEarToggle: $('btn-ear-toggle'),
  earToggleLabel: $('ear-toggle-label'),
  btnNewChat: $('btn-new-chat'),

  chatLauncher: $('chat-launcher'),
  launcherContent: $('launcher-content'),
  resumeSessionBar: $('resume-session-bar'),
  resumeTitle: $('resume-title'),
  resumeMeta: $('resume-meta'),
  btnResumeChat: $('btn-resume-chat'),

  chatArea: $('chat-area'),
  chatContextStrip: $('chat-context-strip'),
  chatMessages: $('chat-messages'),

  voiceDock: $('voice-dock'),
  interimBar: $('interim-bar'),
  interimText: $('interim-text'),
  btnCancelMic: $('btn-cancel-mic'),
  textInputRow: $('text-input-row'),
  chatTextInput: $('chat-text-input'),
  btnSendText: $('btn-send-text'),
  btnMic: $('btn-mic'),
  micIcon: $('mic-icon'),
  micLabel: $('mic-label'),
  btnKeyboardToggle: $('btn-keyboard-toggle'),

  statPracticed: $('stat-practiced'),
  statActiveMistakes: $('stat-active-mistakes'),
  statMastered: $('stat-mastered'),
  btnPracticeMistakesNow: $('btn-practice-mistakes-now'),
  mistakesList: $('mistakes-list'),

  settingsProfileName: $('settings-profile-name'),
  levelSelector: $('level-selector'),
  btnExportProfile: $('btn-export-profile'),
  btnImportProfile: $('btn-import-profile'),
  voiceSelect: $('voice-select'),
  btnTestVoice: $('btn-test-voice'),
  rateSelector: $('rate-selector'),
  toggleEarTraining: $('toggle-ear-training'),
  toggleAutoSpeak: $('toggle-auto-speak'),
  apiKeyInput: $('api-key-input'),
  btnToggleKeyVis: $('btn-toggle-key-vis'),
  modelSelect: $('model-select'),
  btnSaveApi: $('btn-save-api'),
  btnTestApi: $('btn-test-api'),
  apiTestStatus: $('api-test-status'),
  btnClearChatHistory: $('btn-clear-chat-history'),

  importFileInput: $('import-file-input'),
  importModal: $('import-modal'),
  importModalTitle: $('import-modal-title'),
  importModalDesc: $('import-modal-desc'),
  btnImportMerge: $('btn-import-merge'),
  btnImportOverwrite: $('btn-import-overwrite'),
  btnImportCancel: $('btn-import-cancel'),

  toast: $('toast')
};

/* ==========================================================================
   HELPERS
   ========================================================================== */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, duration = 2600) {
  clearTimeout(state.toastTimer);
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  state.toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, duration);
}

function persistProfile() {
  if (!state.profile) return;
  saveProfileData(state.activeProfileId, state.profile);
}

function getActiveMistakes() {
  if (!state.profile) return [];
  return state.profile.mistakes.filter((m) => !m.mastered);
}

function formatDateShort(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

function speakWithProfileVoice(text, overrideRate = null) {
  if (!state.profile || !text) return;
  const v = state.profile.voice;
  speakText(text, {
    voiceURI: v.voiceURI,
    lang: APP_CONFIG.speechLang,
    rate: overrideRate ?? v.rate
  });
}

function updateApiKeyBanner() {
  state.global = getGlobalSettings();
  const hasKey = Boolean(state.global.apiKey?.trim());
  els.apiKeyBanner.classList.toggle('hidden', hasKey);
}

function updateTopbar() {
  if (!state.profile) return;
  els.topbarAvatar.textContent = PROFILE.initial;
  els.topbarAvatar.style.background = PROFILE.gradient;
  els.topbarName.textContent = state.profile.name;
  els.topbarLevel.textContent = state.profile.level;

  const activeCount = getActiveMistakes().length;
  els.navMistakesBadge.textContent = String(activeCount);
  els.navMistakesBadge.classList.toggle('hidden', activeCount === 0);

  // Subbar ear toggle
  const earOn = Boolean(state.profile.voice.earTraining);
  els.btnEarToggle.classList.toggle('active', earOn);
  els.earToggleLabel.textContent = earOn ? 'Słuchaj ON' : 'Słuchaj';
}

/* ==========================================================================
   NAVIGATION TABS
   ========================================================================== */
function switchTab(tabName) {
  state.activeTab = tabName;
  stopListening({ submit: false });
  state.isRecording = false;
  state.isFinalizingRecording = false;
  updateMicButtonUI();

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  els.tabChat.classList.toggle('hidden', tabName !== 'chat');
  els.tabMistakes.classList.toggle('hidden', tabName !== 'mistakes');
  els.tabSettings.classList.toggle('hidden', tabName !== 'settings');

  if (tabName === 'mistakes') {
    renderMistakeBank();
  } else if (tabName === 'settings') {
    syncSettingsUI();
  } else if (tabName === 'chat') {
    renderChatView();
  }
}

/* ==========================================================================
   LAUNCHER (4 LEARNING MODES)
   ========================================================================== */
function renderChatView() {
  updateTopbar();
  updateApiKeyBanner();
  const session = state.profile?.activeSession;

  if (session && !state.showingLauncher) {
    const modeIcons = { free: '💬', roleplay: '🎭', mistakes: '🔁', listening: '🎧' };
    els.activeModeIcon.textContent = modeIcons[session.mode] || '🎯';
    els.activeModeTitle.textContent = session.title || 'Rozmowa';
    els.chatLauncher.classList.add('hidden');
    els.chatArea.classList.remove('hidden');
    els.voiceDock.classList.remove('hidden');
    renderChatMessages();
    updateDockUI();
  } else {
    els.activeModeIcon.textContent = '🎯';
    els.activeModeTitle.textContent = 'Wybierz tryb nauki';
    els.chatLauncher.classList.remove('hidden');
    els.chatArea.classList.add('hidden');
    els.voiceDock.classList.add('hidden');
    renderLauncher();
  }
}

function renderLauncher() {
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    const active = tab.dataset.mode === state.launcherMode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  const session = state.profile?.activeSession;
  if (session?.messages?.length) {
    els.resumeSessionBar.classList.remove('hidden');
    els.resumeTitle.textContent = `Ostatnia sesja: ${session.title}`;
    els.resumeMeta.textContent = `Wiadomości: ${session.messages.length} · poziom ${state.profile.level}`;
  } else {
    els.resumeSessionBar.classList.add('hidden');
  }

  if (state.launcherMode === 'free') {
    renderFreeLauncher();
  } else if (state.launcherMode === 'roleplay') {
    renderRoleplayLauncher();
  } else if (state.launcherMode === 'mistakes') {
    renderMistakesLauncher();
  } else {
    renderListeningLauncher();
  }
}

function renderFreeLauncher() {
  const recent = state.profile.recentCustomTopics || [];
  const recentHtml = recent.length
    ? `
      <div class="section-heading">Twoje ostatnie tematy</div>
      <div class="chips-grid">
        ${recent
          .map(
            (t) =>
              `<button type="button" class="topic-chip" data-start-free-custom="${escapeHtml(t)}">✨ ${escapeHtml(t)}</button>`
          )
          .join('')}
      </div>
    `
    : '';

  els.launcherContent.innerHTML = `
    <div class="launcher-intro">
      <h2>💬 Luźna rozmowa (${escapeHtml(state.profile.level)})</h2>
      <p>Rozmawiaj swobodnie po włosku na wybrany lub własny temat. Po każdym zdaniu otrzymasz dyskretną korektę po polsku.</p>
    </div>

    <form id="form-custom-topic" class="custom-prompt-box">
      <label for="input-custom-topic">Własny temat (wpisz dowolny pomysł po polsku lub włosku)</label>
      <div class="custom-input-row">
        <input
          type="text"
          id="input-custom-topic"
          class="text-input flex-1"
          placeholder="np. Wakacje w Toskanii, ulubiona kawa, film z wczoraj..."
          maxlength="140"
        />
        <button type="submit" class="btn btn-primary">Start</button>
      </div>
    </form>

    ${recentHtml}

    <div class="section-heading">Gotowe tematy</div>
    <div class="chips-grid">
      ${FREE_TOPICS.map(
        (t) =>
          `<button type="button" class="topic-chip" data-start-free="${t.id}"><span>${t.emoji}</span><span>${escapeHtml(t.label)}</span></button>`
      ).join('')}
    </div>
  `;
}

function renderRoleplayLauncher() {
  const recent = state.profile.recentCustomScenarios || [];
  const recentHtml = recent.length
    ? `
      <div class="section-heading">Twoje ostatnie scenki</div>
      <div class="chips-grid">
        ${recent
          .map(
            (s) =>
              `<button type="button" class="topic-chip" data-start-roleplay-custom="${escapeHtml(s)}">🎭 ${escapeHtml(s)}</button>`
          )
          .join('')}
      </div>
    `
    : '';

  els.launcherContent.innerHTML = `
    <div class="launcher-intro">
      <h2>🎭 Scenki sytuacyjne (${escapeHtml(state.profile.level)})</h2>
      <p>Wybierz jedną z ${ROLEPLAY_SCENARIOS.length} codziennych sytuacji z Włoch albo opisz własną.</p>
    </div>

    <form id="form-custom-scenario" class="custom-prompt-box">
      <label for="input-custom-scenario">Własna scenka sytuacyjna</label>
      <div class="custom-input-row">
        <input
          type="text"
          id="input-custom-scenario"
          class="text-input flex-1"
          placeholder="np. Zamawianie pizzy w Neapolu, zgubiony bilet na pociąg..."
          maxlength="140"
        />
        <button type="submit" class="btn btn-primary">Start</button>
      </div>
    </form>

    ${recentHtml}

    <div class="section-heading">Gotowe scenki (${ROLEPLAY_SCENARIOS.length})</div>
    <div class="scenario-grid">
      ${ROLEPLAY_SCENARIOS.map(
        (s) => `
        <button type="button" class="scenario-card" data-start-roleplay="${s.id}">
          <span class="scenario-emoji">${s.emoji}</span>
          <span class="scenario-title">${escapeHtml(s.title)}</span>
          <span class="scenario-goal">${escapeHtml(s.goalPl)}</span>
        </button>
      `
      ).join('')}
    </div>
  `;
}

function renderMistakesLauncher() {
  const active = getActiveMistakes();

  if (active.length === 0) {
    els.launcherContent.innerHTML = `
      <div class="launcher-intro">
        <h2>🔁 Powtórka moich błędów</h2>
        <p>AI pobiera zapisane błędy z profilu ${escapeHtml(state.profile.name)} i prowadzi rozmowę po włosku tak, aby naturalnie użyć poprawnych form w nowych zdaniach.</p>
      </div>
      <div class="empty-state">
        <div class="empty-icon">🌟</div>
        <h3>Brak aktywnych błędów do powtórki</h3>
        <p>Porozmawiaj chwilę w trybie <strong>Luźna</strong> lub <strong>Scenki</strong> — każdy wykryty błąd trafi tu automatycznie.</p>
      </div>
    `;
    return;
  }

  const preview = active.slice(0, 5);
  els.launcherContent.innerHTML = `
    <div class="launcher-intro">
      <h2>🔁 Powtórka moich błędów (${active.length})</h2>
      <p>AI naturalnie wplecie w rozmowę sytuacje, w których trzeba użyć poniższych konstrukcji. Bez podpowiadania — sprawdzisz, czy już je pamiętasz!</p>
    </div>

    <button type="button" id="btn-start-mistakes-mode" class="btn btn-primary btn-block">
      🚀 Rozpocznij dialog z moimi błędami (${Math.min(active.length, 6)})
    </button>

    <div class="section-heading">Najnowsze błędy do utrwalenia</div>
    <div class="mistakes-list">
      ${preview
        .map(
          (m) => `
        <div class="mistake-card">
          <div class="mistake-original">${escapeHtml(m.original)}</div>
          <div class="mistake-corrected">${escapeHtml(m.corrected)}</div>
          <p class="mistake-explain">${escapeHtml(m.explanationPl)}</p>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderListeningLauncher() {
  const recent = state.profile.recentCustomListening || [];
  const recentHtml = recent.length
    ? `
      <div class="section-heading">Ostatnie tematy ze słuchu</div>
      <div class="chips-grid">
        ${recent
          .map(
            (l) =>
              `<button type="button" class="topic-chip" data-start-listening-custom="${escapeHtml(l)}">🎧 ${escapeHtml(l)}</button>`
          )
          .join('')}
      </div>
    `
    : '';

  els.launcherContent.innerHTML = `
    <div class="launcher-intro">
      <h2>🎧 Słuchanie ze zrozumieniem (${escapeHtml(state.profile.level)})</h2>
      <p>AI przeczyta krótkie włoskie nagranie z ukrytym (rozmazanym) tekstem, a następnie zada 3 pytania sprawdzające, co udało Ci się zrozumieć.</p>
    </div>

    <form id="form-custom-listening" class="custom-prompt-box">
      <label for="input-custom-listening">Własny temat nagrania</label>
      <div class="custom-input-row">
        <input
          type="text"
          id="input-custom-listening"
          class="text-input flex-1"
          placeholder="np. Zapowiedź pogody w Rzymie, historia z Florencji..."
          maxlength="140"
        />
        <button type="submit" class="btn btn-primary">Start</button>
      </div>
    </form>

    ${recentHtml}

    <div class="section-heading">Gotowe typy nagrań</div>
    <div class="scenario-grid">
      ${LISTENING_PRESETS.map(
        (p) => `
        <button type="button" class="scenario-card" data-start-listening="${p.id}">
          <span class="scenario-emoji">${p.emoji}</span>
          <span class="scenario-title">${escapeHtml(p.title)}</span>
          <span class="scenario-goal">${escapeHtml(p.descPl)}</span>
        </button>
      `
      ).join('')}
    </div>
  `;
}

/* ==========================================================================
   START & RUN CONVERSATION SESSIONS
   ========================================================================== */
function ensureApiKeyOrPrompt() {
  state.global = getGlobalSettings();
  if (!state.global.apiKey?.trim()) {
    showToast('Najpierw wpisz klucz Gemini API w zakładce Opcje.');
    switchTab('settings');
    els.apiKeyInput.focus();
    return false;
  }
  return true;
}

async function startSession({ mode, title, subtitle, meta }) {
  if (!ensureApiKeyOrPrompt()) return;
  if (state.isSending) return;

  stopSpeaking();
  stopListening({ submit: false });
  state.isRecording = false;
  state.isFinalizingRecording = false;

  const activeMistakes = mode === 'mistakes' ? getActiveMistakes().slice(0, 6) : [];
  if (mode === 'mistakes' && activeMistakes.length === 0) {
    showToast('Brak aktywnych błędów do powtórki.');
    return;
  }

  state.profile.activeSession = {
    id: `sess_${Date.now()}`,
    mode,
    title,
    subtitle,
    meta,
    messages: [],
    listeningState: mode === 'listening' ? { passage: '', questionNumber: 1, completed: false } : null
  };
  state.showingLauncher = false;
  state.isSending = true;
  persistProfile();
  renderChatView();
  appendThinkingBubble();

  try {
    const opener = await generateSessionOpener({
      apiKey: state.global.apiKey,
      model: state.global.model,
      level: state.profile.level,
      mode,
      meta,
      activeMistakes
    });

    const earOn = Boolean(state.profile.voice.earTraining);
    const msgs = state.profile.activeSession.messages;

    if (mode === 'listening' && opener.listeningPassageIt) {
      state.profile.activeSession.listeningState = {
        passage: opener.listeningPassageIt,
        questionNumber: 1,
        completed: false
      };

      msgs.push({
        id: `msg_${Date.now()}_p`,
        role: 'ai',
        kind: 'passage',
        label: '🎧 Nagranie do wysłuchania',
        text: opener.listeningPassageIt,
        revealed: false // Always starts blurred in listening comprehension mode!
      });

      const qText = opener.questionIt || opener.replyIt;
      msgs.push({
        id: `msg_${Date.now()}_q1`,
        role: 'ai',
        kind: 'question',
        label: '❓ Pytanie 1 / 3',
        text: qText,
        revealed: !earOn
      });

      persistProfile();
      renderChatMessages();

      if (state.profile.voice.autoSpeak) {
        speakWithProfileVoice(`${opener.listeningPassageIt} ... Prima domanda: ${qText}`);
      }
    } else {
      const openingText = opener.replyIt || 'Ciao Basia! Pronta a fare due chiacchiere in italiano?';
      msgs.push({
        id: `msg_${Date.now()}_ai`,
        role: 'ai',
        kind: 'chat',
        text: openingText,
        revealed: !earOn
      });

      persistProfile();
      renderChatMessages();

      if (state.profile.voice.autoSpeak) {
        speakWithProfileVoice(openingText);
      }
    }
  } catch (err) {
    state.profile.activeSession.messages.push({
      id: `msg_${Date.now()}_err`,
      role: 'system-error',
      text: err?.message || 'Nie udało się połączyć z Gemini API.'
    });
    persistProfile();
    renderChatMessages();
  } finally {
    state.isSending = false;
    updateDockUI();
  }
}

async function handleSendUserMessage(rawText) {
  const text = String(rawText || '').trim();
  if (!text || state.isSending || !state.profile?.activeSession) return;
  if (!ensureApiKeyOrPrompt()) return;

  stopSpeaking();
  stopListening({ submit: false });
  state.isRecording = false;
  state.isFinalizingRecording = false;
  state.isSending = true;

  const session = state.profile.activeSession;
  const userMsgId = `msg_${Date.now()}_u`;
  const userMsg = {
    id: userMsgId,
    role: 'user',
    text,
    feedback: null
  };

  session.messages.push(userMsg);
  els.chatTextInput.value = '';
  persistProfile();
  renderChatMessages();
  appendThinkingBubble();
  updateDockUI();

  try {
    const activeMistakes = session.mode === 'mistakes' ? getActiveMistakes().slice(0, 6) : [];
    const historyForApi = session.messages
      .filter((m) => m.id !== userMsgId && (m.role === 'user' || m.role === 'ai'))
      .map((m) => ({ role: m.role, text: m.text }));

    const result = await sendConversationTurn({
      apiKey: state.global.apiKey,
      model: state.global.model,
      level: state.profile.level,
      mode: session.mode,
      meta: session.meta || {},
      history: historyForApi,
      userMessage: text,
      activeMistakes,
      listeningState: session.listeningState
    });

    // Update user stats
    state.profile.stats.practicedSentences = (state.profile.stats.practicedSentences || 0) + 1;

    // Save mistake automatically if needed
    let savedMistakeId = null;
    if (!result.isCorrect && result.correctedIt) {
      const saved = addMistakeToProfile(state.profile, {
        original: text,
        corrected: result.correctedIt,
        explanationPl: result.explanationPl,
        category: result.category
      });
      savedMistakeId = saved?.id || null;
    }

    // Check Mode 3 resolved mistake
    let resolvedMistake = null;
    if (session.mode === 'mistakes' && result.resolvedMistakeId) {
      resolvedMistake = state.profile.mistakes.find((m) => m.id === result.resolvedMistakeId) || null;
    }

    userMsg.feedback = {
      isCorrect: Boolean(result.isCorrect),
      praisePl: result.praisePl || 'Świetnie! Naturalne i poprawne zdanie po włosku.',
      correctedIt: result.correctedIt || '',
      explanationPl: result.explanationPl || '',
      category: result.category || 'odmiana',
      mistakeId: savedMistakeId,
      resolvedMistakeId: resolvedMistake?.id || null,
      resolvedMistakeText: resolvedMistake?.corrected || '',
      comprehensionOk: typeof result.comprehensionOk === 'boolean' ? result.comprehensionOk : null,
      comprehensionNotePl: result.comprehensionNotePl || ''
    };

    // Update Mode 4 listening progress
    let aiLabel = '';
    let aiKind = 'chat';
    if (session.mode === 'listening' && session.listeningState) {
      if (result.listeningCompleted || session.listeningState.questionNumber >= 3) {
        session.listeningState.completed = true;
        aiLabel = '🏆 Podsumowanie słuchania';
        aiKind = 'listening-done';
      } else {
        session.listeningState.questionNumber += 1;
        aiLabel = `❓ Pytanie ${session.listeningState.questionNumber} / 3`;
        aiKind = 'question';
      }
    }

    const earOn = Boolean(state.profile.voice.earTraining);
    const replyIt = result.replyIt || 'Ottimo, dimmi di più!';

    session.messages.push({
      id: `msg_${Date.now()}_ai`,
      role: 'ai',
      kind: aiKind,
      label: aiLabel,
      text: replyIt,
      revealed: !earOn
    });

    persistProfile();
    updateTopbar();
    renderChatMessages();

    if (state.profile.voice.autoSpeak) {
      speakWithProfileVoice(replyIt);
    }
  } catch (err) {
    session.messages.push({
      id: `msg_${Date.now()}_err`,
      role: 'system-error',
      text: err?.message || 'Błąd połączenia z Gemini API.'
    });
    persistProfile();
    renderChatMessages();
  } finally {
    state.isSending = false;
    updateDockUI();
  }
}

/* ==========================================================================
   RENDER CHAT MESSAGES
   ========================================================================== */
function renderChatMessages() {
  const session = state.profile?.activeSession;
  if (!session) return;

  // Context strip
  const earInfo = state.profile.voice.earTraining ? 'Tryb: Najpierw słuchaj (blur)' : 'Tekst widoczny';
  els.chatContextStrip.innerHTML = `
    <span class="mode-pill-title"><strong>${escapeHtml(session.title)}</strong>${session.subtitle ? ` · ${escapeHtml(session.subtitle)}` : ''}</span>
    <span>${escapeHtml(earInfo)}</span>
  `;

  els.chatMessages.innerHTML = session.messages
    .map((msg) => {
      if (msg.role === 'system-error') {
        return `
          <div class="api-status error">
            <strong>⚠️ Problem z odpowiedzią AI:</strong><br />
            ${escapeHtml(msg.text)}
          </div>
        `;
      }

      if (msg.role === 'ai') {
        const blurredClass = msg.revealed ? '' : 'blurred';
        const tagHtml = msg.label ? `<div class="ai-tag">${escapeHtml(msg.label)}</div>` : '';
        const nextClipBtn =
          msg.kind === 'listening-done'
            ? `<button type="button" class="mini-btn" data-new-listening-clip="1">🎧 Nowe nagranie</button>`
            : '';

        return `
          <div class="msg-group ai">
            <div class="bubble bubble-ai">
              ${tagHtml}
              <div class="blur-wrap ${blurredClass}" data-toggle-blur="${msg.id}" role="button" tabindex="0" aria-label="Dotknij, aby odkryć lub ukryć tekst">
                <div class="bubble-text">${escapeHtml(msg.text)}</div>
                <div class="blur-hint"><span>👂 Posłuchaj · dotknij, by odkryć</span></div>
              </div>
              <div class="bubble-audio-bar">
                <button type="button" class="mini-btn" data-speak-msg="${msg.id}" data-rate="default">🔊 Odsłuchaj</button>
                <button type="button" class="mini-btn" data-speak-msg="${msg.id}" data-rate="0.8">🐢 0.8x</button>
                <button type="button" class="mini-btn" data-toggle-blur="${msg.id}">${msg.revealed ? '🙈 Ukryj' : '👁️ Odkryj'}</button>
                ${nextClipBtn}
              </div>
            </div>
          </div>
        `;
      }

      // User message + feedback card
      let feedbackHtml = '';
      if (msg.feedback) {
        const fb = msg.feedback;
        const correctedText = fb.correctedIt || '';
        const comprehensionHtml =
          fb.comprehensionNotePl
            ? `<div class="feedback-comprehension">🎧 ${fb.comprehensionOk ? 'Dobrze zrozumiano:' : 'Sprawdź w nagraniu:'} ${escapeHtml(fb.comprehensionNotePl)}</div>`
            : '';

        let resolvedHtml = '';
        if (fb.resolvedMistakeId) {
          const targetItem = state.profile.mistakes.find((m) => m.id === fb.resolvedMistakeId);
          const alreadyMastered = Boolean(targetItem?.mastered);
          resolvedHtml = `
            <div class="resolved-banner">
              <span>🎉 Użyto poprawnie: „${escapeHtml(fb.resolvedMistakeText)}”</span>
              ${
                alreadyMastered
                  ? `<span>✓ Opanowany</span>`
                  : `<button type="button" class="btn btn-xs btn-success" data-mark-mastered="${fb.resolvedMistakeId}">Oznacz Opanowany</button>`
              }
            </div>
          `;
        }

        if (fb.isCorrect) {
          feedbackHtml = `
            <div class="feedback-card ok">
              ${comprehensionHtml}
              <div class="feedback-head">
                <span class="feedback-title">✅ Świetnie!</span>
              </div>
              <p class="feedback-explain">${escapeHtml(fb.praisePl)}</p>
              ${resolvedHtml}
            </div>
          `;
        } else {
          const mistakeRecord = fb.mistakeId
            ? state.profile.mistakes.find((m) => m.id === fb.mistakeId)
            : null;
          const isMastered = Boolean(mistakeRecord?.mastered);

          feedbackHtml = `
            <div class="feedback-card fix">
              ${comprehensionHtml}
              <div class="feedback-head">
                <span class="feedback-title">💡 Lepiej powiedzieć tak:</span>
                <span class="tag-pill">${escapeHtml(fb.category || 'poprawka')}</span>
              </div>
              <div class="feedback-corrected-row">
                <span class="feedback-corrected">${escapeHtml(correctedText)}</span>
                <button type="button" class="mini-btn" data-speak-raw="${escapeHtml(correctedText)}" title="Odsłuchaj poprawną wersję">🔊</button>
              </div>
              <p class="feedback-explain">${escapeHtml(fb.explanationPl)}</p>
              ${
                fb.mistakeId
                  ? `
                <div class="feedback-foot">
                  <span class="saved-pill">📌 Zapisano w Banku Błędów</span>
                  <button type="button" class="btn btn-xs ${isMastered ? 'btn-success' : 'btn-secondary'}" data-mark-mastered="${fb.mistakeId}">
                    ${isMastered ? '✓ Opanowany' : 'Oznacz jako Opanowany'}
                  </button>
                </div>
              `
                  : ''
              }
              ${resolvedHtml}
            </div>
          `;
        }
      }

      return `
        <div class="msg-group user">
          <div class="bubble bubble-user">${escapeHtml(msg.text)}</div>
          ${feedbackHtml}
        </div>
      `;
    })
    .join('');

  scrollChatToBottom();
}

function appendThinkingBubble() {
  const existing = els.chatMessages.querySelector('.thinking-wrap');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.className = 'msg-group ai thinking-wrap';
  div.innerHTML = `
    <div class="thinking-bubble">
      <div class="dots"><span></span><span></span><span></span></div>
      <span>AI analizuje i odpowiada...</span>
    </div>
  `;
  els.chatMessages.appendChild(div);
  scrollChatToBottom();
}

function scrollChatToBottom() {
  requestAnimationFrame(() => {
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  });
}

/* ==========================================================================
   VOICE DOCK UI
   ========================================================================== */
function updateDockUI() {
  els.textInputRow.classList.toggle('hidden', !state.keyboardOpen);
  els.btnKeyboardToggle.classList.toggle('active', state.keyboardOpen);
  els.chatTextInput.disabled = state.isSending;
  els.btnSendText.disabled = state.isSending;
  updateMicButtonUI();
}

function updateMicButtonUI() {
  els.btnMic.disabled = state.isSending || state.isFinalizingRecording;
  els.btnMic.classList.toggle('recording', state.isRecording);
  els.interimBar.classList.toggle('hidden', !state.isRecording);

  if (state.isRecording) {
    els.micIcon.textContent = '⏹️';
    els.micLabel.textContent = 'Wyślij';
  } else if (state.isSending || state.isFinalizingRecording) {
    els.micIcon.textContent = '⏳';
    els.micLabel.textContent = 'Czekaj...';
  } else {
    els.micIcon.textContent = '🎙️';
    els.micLabel.textContent = 'Mów';
  }
}

function toggleMicrophone() {
  if (state.isSending || state.isFinalizingRecording) return;

  if (state.isRecording) {
    state.isFinalizingRecording = true;
    state.isRecording = false;
    updateMicButtonUI();
    stopListening({ submit: true });
    return;
  }

  if (!isRecognitionSupported()) {
    state.keyboardOpen = true;
    updateDockUI();
    els.chatTextInput.focus();
    showToast('Twoja przeglądarka nie obsługuje SpeechRecognition — wpisz odpowiedź poniżej.');
    return;
  }

  state.isRecording = true;
  state.isFinalizingRecording = false;
  els.interimText.textContent = `Słucham (${APP_CONFIG.speechLang}) — kliknij „Wyślij”, gdy skończysz...`;
  updateMicButtonUI();

  const started = startListening({
    lang: APP_CONFIG.speechLang,
    onInterim: (preview) => {
      els.interimText.textContent = preview;
    },
    onFinal: (finalText) => {
      state.isRecording = false;
      state.isFinalizingRecording = false;
      updateMicButtonUI();
      handleSendUserMessage(finalText);
    },
    onEmpty: () => {
      state.isRecording = false;
      state.isFinalizingRecording = false;
      updateMicButtonUI();
      showToast('Nie wykryto wypowiedzi. Kliknij „Mów” i spróbuj ponownie.', 2800);
    },
    onError: (msg) => {
      state.isRecording = false;
      state.isFinalizingRecording = false;
      updateMicButtonUI();
      showToast(msg, 3400);
    },
    onEnd: () => {
      state.isRecording = false;
      state.isFinalizingRecording = false;
      updateMicButtonUI();
    }
  });

  if (!started) {
    state.isRecording = false;
    state.isFinalizingRecording = false;
    updateMicButtonUI();
  }
}

/* ==========================================================================
   MISTAKE BANK TAB
   ========================================================================== */
function renderMistakeBank() {
  if (!state.profile) return;

  const all = state.profile.mistakes;
  const active = all.filter((m) => !m.mastered);
  const mastered = all.filter((m) => m.mastered);

  els.statPracticed.textContent = String(state.profile.stats.practicedSentences || 0);
  els.statActiveMistakes.textContent = String(active.length);
  els.statMastered.textContent = String(mastered.length);

  els.btnPracticeMistakesNow.disabled = active.length === 0;

  document.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === state.mistakeFilter);
  });

  let filtered = all;
  if (state.mistakeFilter === 'active') filtered = active;
  else if (state.mistakeFilter === 'mastered') filtered = mastered;

  if (filtered.length === 0) {
    els.mistakesList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${state.mistakeFilter === 'mastered' ? '🏆' : '✨'}</div>
        <h3>${state.mistakeFilter === 'mastered' ? 'Brak opanowanych poprawek' : 'Czysto! Brak błędów na tej liście'}</h3>
        <p>${
          state.mistakeFilter === 'mastered'
            ? 'Gdy oznaczysz poprawkę jako „Opanowany”, pojawi się tutaj jako dowód Twojego postępu.'
            : 'Każda poprawka wykryta w rozmowach profilu ' + escapeHtml(state.profile.name) + ' pojawi się tutaj automatycznie.'
        }</p>
      </div>
    `;
    return;
  }

  els.mistakesList.innerHTML = filtered
    .map(
      (m) => `
      <article class="mistake-card ${m.mastered ? 'mastered' : ''}">
        <div class="mistake-top">
          <span class="tag-pill">${escapeHtml(m.category || 'poprawka')}</span>
          <span class="mistake-date">${formatDateShort(m.createdAt)}</span>
        </div>
        <div class="mistake-original">${escapeHtml(m.original)}</div>
        <div class="mistake-corrected-row">
          <span class="mistake-corrected">${escapeHtml(m.corrected)}</span>
          <button type="button" class="mini-btn" data-speak-raw="${escapeHtml(m.corrected)}" title="Odsłuchaj poprawną formę">🔊 Odsłuchaj</button>
        </div>
        <p class="mistake-explain">${escapeHtml(m.explanationPl)}</p>
        <div class="mistake-actions">
          <button type="button" class="btn btn-xs ${m.mastered ? 'btn-secondary' : 'btn-success'}" data-bank-toggle="${m.id}">
            ${m.mastered ? '↩️ Przywróć do powtórki' : '✓ Oznacz jako Opanowany'}
          </button>
          <button type="button" class="btn btn-xs btn-ghost" data-bank-delete="${m.id}" title="Usuń wpis">🗑️ Usuń</button>
        </div>
      </article>
    `
    )
    .join('');
}

/* ==========================================================================
   SETTINGS TAB
   ========================================================================== */
function populateVoiceSelect(voices = getItalianVoices()) {
  if (!els.voiceSelect) return;
  const savedUri = state.profile?.voice?.voiceURI || '';

  if (!voices.length) {
    els.voiceSelect.innerHTML = `<option value="">Domyślny głos przeglądarki (it-IT)</option>`;
    return;
  }

  els.voiceSelect.innerHTML = [
    `<option value="">Automatyczny (najlepszy głos it-IT)</option>`,
    ...voices.map(
      (v) =>
        `<option value="${escapeHtml(v.voiceURI)}" ${v.voiceURI === savedUri ? 'selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`
    )
  ].join('');
}

function syncSettingsUI() {
  if (!state.profile) return;
  state.global = getGlobalSettings();

  els.settingsProfileName.textContent = state.profile.name;

  els.levelSelector.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.level === state.profile.level);
  });

  els.rateSelector.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.rate) === Number(state.profile.voice.rate));
  });

  els.toggleEarTraining.checked = Boolean(state.profile.voice.earTraining);
  els.toggleAutoSpeak.checked = Boolean(state.profile.voice.autoSpeak);

  populateVoiceSelect();

  els.apiKeyInput.value = state.global.apiKey || '';
  els.modelSelect.value = state.global.model || APP_CONFIG.defaultModel;
}

/* ==========================================================================
   JSON IMPORT / EXPORT FLOW
   ========================================================================== */
function triggerImport() {
  els.importFileInput.value = '';
  els.importFileInput.click();
}

function openImportModal(parsed) {
  state.pendingImport = { parsed };
  const count = parsed.data.mistakes?.length || 0;
  els.importModalTitle.textContent = `Import do profilu: ${PROFILE.name}`;
  els.importModalDesc.textContent = `Plik z profilu „${parsed.sourceProfileName}” zawiera ${count} wpisów w Banku Błędów (poziom ${parsed.data.level || PROFILE.defaultLevel}). Wybierz sposób importu:`;
  els.importModal.classList.remove('hidden');
}

function closeImportModal() {
  state.pendingImport = null;
  els.importModal.classList.add('hidden');
}

/* ==========================================================================
   EVENT LISTENERS
   ========================================================================== */
function bindEvents() {
  // Missing API key banner CTA
  els.btnBannerSettings.addEventListener('click', () => {
    switchTab('settings');
    setTimeout(() => els.apiKeyInput.focus(), 100);
  });

  // Topbar profile pill opens Settings (level, voice, backup)
  els.btnProfileSettings.addEventListener('click', () => {
    switchTab('settings');
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Subbar actions
  els.btnOpenLauncher.addEventListener('click', () => {
    state.showingLauncher = !state.showingLauncher;
    if (!state.profile?.activeSession?.messages?.length) {
      state.showingLauncher = true;
    }
    renderChatView();
  });

  els.btnNewChat.addEventListener('click', () => {
    stopSpeaking();
    stopListening({ submit: false });
    state.isRecording = false;
    state.isFinalizingRecording = false;
    state.showingLauncher = true;
    renderChatView();
  });

  els.btnEarToggle.addEventListener('click', () => {
    if (!state.profile) return;
    state.profile.voice.earTraining = !state.profile.voice.earTraining;
    persistProfile();
    updateTopbar();
    syncSettingsUI();
    if (!state.showingLauncher) renderChatMessages();
    showToast(
      state.profile.voice.earTraining
        ? '👂 Trening ucha włączony: odpowiedzi AI będą rozmazane.'
        : '👁️ Trening ucha wyłączony: tekst AI widoczny od razu.'
    );
  });

  // Launcher mode tabs
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.launcherMode = tab.dataset.mode;
      renderLauncher();
    });
  });

  els.btnResumeChat.addEventListener('click', () => {
    state.showingLauncher = false;
    renderChatView();
  });

  // Launcher content delegated clicks & form submits
  els.launcherContent.addEventListener('click', (e) => {
    const freeBtn = e.target.closest('[data-start-free]');
    if (freeBtn) {
      const topic = FREE_TOPICS.find((t) => t.id === freeBtn.dataset.startFree);
      if (!topic) return;
      startSession({
        mode: 'free',
        title: `${topic.emoji} ${topic.label}`,
        subtitle: `Poziom ${state.profile.level}`,
        meta: { topicPrompt: topic.prompt }
      });
      return;
    }

    const freeCustomBtn = e.target.closest('[data-start-free-custom]');
    if (freeCustomBtn) {
      const text = freeCustomBtn.dataset.startFreeCustom;
      addRecentCustomItem(state.profile, 'recentCustomTopics', text);
      persistProfile();
      startSession({
        mode: 'free',
        title: text,
        subtitle: `Własny temat · ${state.profile.level}`,
        meta: { topicPrompt: text }
      });
      return;
    }

    const roleplayBtn = e.target.closest('[data-start-roleplay]');
    if (roleplayBtn) {
      const sc = ROLEPLAY_SCENARIOS.find((s) => s.id === roleplayBtn.dataset.startRoleplay);
      if (!sc) return;
      startSession({
        mode: 'roleplay',
        title: `${sc.emoji} ${sc.title}`,
        subtitle: sc.goalPl,
        meta: { aiRole: sc.aiRole, scenarioContext: sc.context }
      });
      return;
    }

    const roleplayCustomBtn = e.target.closest('[data-start-roleplay-custom]');
    if (roleplayCustomBtn) {
      const text = roleplayCustomBtn.dataset.startRoleplayCustom;
      addRecentCustomItem(state.profile, 'recentCustomScenarios', text);
      persistProfile();
      startSession({
        mode: 'roleplay',
        title: text,
        subtitle: `Własna scenka · ${state.profile.level}`,
        meta: {
          aiRole: `Natural Italian-speaking partner appropriate for the scenario: "${text}"`,
          scenarioContext: text
        }
      });
      return;
    }

    if (e.target.closest('#btn-start-mistakes-mode')) {
      startSession({
        mode: 'mistakes',
        title: '🔁 Powtórka moich błędów',
        subtitle: `${Math.min(getActiveMistakes().length, 6)} celów z Banku Błędów`,
        meta: {}
      });
      return;
    }

    const listenBtn = e.target.closest('[data-start-listening]');
    if (listenBtn) {
      const preset = LISTENING_PRESETS.find((p) => p.id === listenBtn.dataset.startListening);
      if (!preset) return;
      startSession({
        mode: 'listening',
        title: `${preset.emoji} ${preset.title}`,
        subtitle: `3 pytania ze słuchu · ${state.profile.level}`,
        meta: { listeningPrompt: preset.prompt }
      });
      return;
    }

    const listenCustomBtn = e.target.closest('[data-start-listening-custom]');
    if (listenCustomBtn) {
      const text = listenCustomBtn.dataset.startListeningCustom;
      addRecentCustomItem(state.profile, 'recentCustomListening', text);
      persistProfile();
      startSession({
        mode: 'listening',
        title: `🎧 ${text}`,
        subtitle: `Własne nagranie · ${state.profile.level}`,
        meta: { listeningPrompt: text }
      });
    }
  });

  els.launcherContent.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'form-custom-topic') {
      const val = $('input-custom-topic')?.value.trim();
      if (!val) return showToast('Wpisz temat rozmowy.');
      addRecentCustomItem(state.profile, 'recentCustomTopics', val);
      persistProfile();
      startSession({
        mode: 'free',
        title: val,
        subtitle: `Własny temat · ${state.profile.level}`,
        meta: { topicPrompt: val }
      });
    } else if (e.target.id === 'form-custom-scenario') {
      const val = $('input-custom-scenario')?.value.trim();
      if (!val) return showToast('Opisz scenkę sytuacyjną.');
      addRecentCustomItem(state.profile, 'recentCustomScenarios', val);
      persistProfile();
      startSession({
        mode: 'roleplay',
        title: val,
        subtitle: `Własna scenka · ${state.profile.level}`,
        meta: {
          aiRole: `Natural Italian-speaking partner in this scenario: "${val}"`,
          scenarioContext: val
        }
      });
    } else if (e.target.id === 'form-custom-listening') {
      const val = $('input-custom-listening')?.value.trim();
      if (!val) return showToast('Wpisz temat nagrania.');
      addRecentCustomItem(state.profile, 'recentCustomListening', val);
      persistProfile();
      startSession({
        mode: 'listening',
        title: `🎧 ${val}`,
        subtitle: `Własne nagranie · ${state.profile.level}`,
        meta: { listeningPrompt: val }
      });
    }
  });

  // Chat stream delegated clicks
  els.chatMessages.addEventListener('click', (e) => {
    const blurToggle = e.target.closest('[data-toggle-blur]');
    if (blurToggle && !e.target.closest('[data-speak-msg]')) {
      const id = blurToggle.dataset.toggleBlur;
      const msg = state.profile?.activeSession?.messages?.find((m) => m.id === id);
      if (msg) {
        msg.revealed = !msg.revealed;
        persistProfile();
        renderChatMessages();
      }
      return;
    }

    const speakMsgBtn = e.target.closest('[data-speak-msg]');
    if (speakMsgBtn) {
      const id = speakMsgBtn.dataset.speakMsg;
      const msg = state.profile?.activeSession?.messages?.find((m) => m.id === id);
      if (msg) {
        const rate = speakMsgBtn.dataset.rate === '0.8' ? 0.8 : null;
        speakWithProfileVoice(msg.text, rate);
      }
      return;
    }

    const speakRawBtn = e.target.closest('[data-speak-raw]');
    if (speakRawBtn) {
      speakWithProfileVoice(speakRawBtn.dataset.speakRaw);
      return;
    }

    const markBtn = e.target.closest('[data-mark-mastered]');
    if (markBtn) {
      const mId = markBtn.dataset.markMastered;
      const updated = toggleMistakeMastered(state.profile, mId);
      if (updated) {
        persistProfile();
        updateTopbar();
        renderChatMessages();
        renderMistakeBank();
        showToast(updated.mastered ? '✅ Oznaczono jako opanowany!' : '↩️ Przywrócono do powtórki.');
      }
      return;
    }

    const newListeningBtn = e.target.closest('[data-new-listening-clip]');
    if (newListeningBtn && state.profile?.activeSession) {
      const cur = state.profile.activeSession;
      startSession({
        mode: 'listening',
        title: cur.title,
        subtitle: cur.subtitle,
        meta: cur.meta || {}
      });
    }
  });

  // Voice dock controls
  els.btnMic.addEventListener('click', toggleMicrophone);

  els.btnCancelMic.addEventListener('click', () => {
    if (!state.isRecording && !state.isFinalizingRecording) return;
    stopListening({ submit: false });
    state.isRecording = false;
    state.isFinalizingRecording = false;
    updateMicButtonUI();
    showToast('Anulowano nagrywanie.');
  });

  els.btnKeyboardToggle.addEventListener('click', () => {
    state.keyboardOpen = !state.keyboardOpen;
    updateDockUI();
    if (state.keyboardOpen) {
      els.chatTextInput.focus();
    }
  });

  els.textInputRow.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendUserMessage(els.chatTextInput.value);
  });

  // Mistake Bank controls
  document.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mistakeFilter = btn.dataset.filter;
      renderMistakeBank();
    });
  });

  els.btnPracticeMistakesNow.addEventListener('click', () => {
    switchTab('chat');
    startSession({
      mode: 'mistakes',
      title: '🔁 Powtórka moich błędów',
      subtitle: `${Math.min(getActiveMistakes().length, 6)} celów z Banku Błędów`,
      meta: {}
    });
  });

  els.mistakesList.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-speak-raw]');
    if (speakBtn) {
      speakWithProfileVoice(speakBtn.dataset.speakRaw);
      return;
    }
    const toggleBtn = e.target.closest('[data-bank-toggle]');
    if (toggleBtn) {
      const updated = toggleMistakeMastered(state.profile, toggleBtn.dataset.bankToggle);
      if (updated) {
        persistProfile();
        updateTopbar();
        renderMistakeBank();
        showToast(updated.mastered ? '✅ Błąd oznaczony jako opanowany!' : '↩️ Przywrócono do powtórki.');
      }
      return;
    }
    const delBtn = e.target.closest('[data-bank-delete]');
    if (delBtn) {
      deleteMistakeFromProfile(state.profile, delBtn.dataset.bankDelete);
      persistProfile();
      updateTopbar();
      renderMistakeBank();
      showToast('Usunięto wpis z Banku Błędów.');
    }
  });

  // Settings controls
  els.levelSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-level]');
    if (!btn || !state.profile) return;
    state.profile.level = btn.dataset.level;
    persistProfile();
    updateTopbar();
    syncSettingsUI();
    showToast(`Poziom profilu ${state.profile.name}: ${state.profile.level}`);
  });

  els.rateSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rate]');
    if (!btn || !state.profile) return;
    state.profile.voice.rate = Number(btn.dataset.rate);
    persistProfile();
    syncSettingsUI();
  });

  els.voiceSelect.addEventListener('change', () => {
    if (!state.profile) return;
    state.profile.voice.voiceURI = els.voiceSelect.value;
    persistProfile();
  });

  els.btnTestVoice.addEventListener('click', () => {
    speakWithProfileVoice(
      `Ciao ${state.profile?.name || ''}! Oggi facciamo un po' di pratica di italiano parlato.`
    );
  });

  els.toggleEarTraining.addEventListener('change', () => {
    if (!state.profile) return;
    state.profile.voice.earTraining = els.toggleEarTraining.checked;
    persistProfile();
    updateTopbar();
  });

  els.toggleAutoSpeak.addEventListener('change', () => {
    if (!state.profile) return;
    state.profile.voice.autoSpeak = els.toggleAutoSpeak.checked;
    persistProfile();
  });

  els.btnExportProfile.addEventListener('click', () => {
    exportProfileToJson(state.activeProfileId);
    showToast(`Wyeksportowano profil ${state.profile.name} (JSON).`);
  });

  els.btnImportProfile.addEventListener('click', () => {
    triggerImport();
  });

  // API Key & Model settings
  els.btnToggleKeyVis.addEventListener('click', () => {
    els.apiKeyInput.type = els.apiKeyInput.type === 'password' ? 'text' : 'password';
  });

  els.btnSaveApi.addEventListener('click', () => {
    const apiKey = els.apiKeyInput.value.trim();
    const model = els.modelSelect.value;
    state.global = saveGlobalSettings({ apiKey, model });
    updateApiKeyBanner();
    showToast(`Zapisano ustawienia API (${model}).`);
  });

  els.btnTestApi.addEventListener('click', async () => {
    const apiKey = els.apiKeyInput.value.trim();
    const model = els.modelSelect.value;
    state.global = saveGlobalSettings({ apiKey, model });
    updateApiKeyBanner();

    els.apiTestStatus.className = 'api-status loading';
    els.apiTestStatus.textContent = `⏳ Testuję połączenie z ${model} (nagłówek x-goog-api-key)...`;
    els.apiTestStatus.classList.remove('hidden');
    els.btnTestApi.disabled = true;

    try {
      const res = await testGeminiConnection(apiKey, model);
      els.apiTestStatus.className = 'api-status ok';
      els.apiTestStatus.textContent = `✅ Połączono z ${res.model} (${res.latencyMs} ms). Odpowiedź: „${res.reply}”`;
    } catch (err) {
      els.apiTestStatus.className = 'api-status error';
      els.apiTestStatus.textContent = `❌ ${err?.message || 'Nieznany błąd połączenia.'}`;
    } finally {
      els.btnTestApi.disabled = false;
    }
  });

  els.btnClearChatHistory.addEventListener('click', () => {
    if (!state.profile) return;
    state.profile.activeSession = null;
    persistProfile();
    state.showingLauncher = true;
    showToast('Wyczyszczono bieżącą rozmowę (Bank Błędów zachowany).');
  });

  // File import handling
  els.importFileInput.addEventListener('change', async () => {
    const file = els.importFileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProfileJson(text);
      openImportModal(parsed);
    } catch (err) {
      showToast(err?.message || 'Nie udało się wczytać pliku JSON.', 3600);
    }
  });

  const finalizeImport = (strategy) => {
    if (!state.pendingImport) return;
    const { parsed } = state.pendingImport;
    const updated = applyImportedProfileData(state.activeProfileId, parsed.data, strategy);
    state.profile = updated;
    updateTopbar();
    syncSettingsUI();
    renderMistakeBank();
    renderChatView();
    closeImportModal();
    showToast(
      strategy === 'merge'
        ? `✅ Scalono postępy dla profilu ${updated.name}.`
        : `✅ Nadpisano profil ${updated.name} danymi z kopii.`
    );
  };

  els.btnImportMerge.addEventListener('click', () => finalizeImport('merge'));
  els.btnImportOverwrite.addEventListener('click', () => finalizeImport('overwrite'));
  els.btnImportCancel.addEventListener('click', closeImportModal);
}

/* ==========================================================================
   BOOT & PWA SERVICE WORKER
   ========================================================================== */
function registerServiceWorker() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration errors in restricted previews
    });
  }
}

function init() {
  bindEvents();
  subscribeVoicesChanged((voices) => populateVoiceSelect(voices));

  const hasSession = Boolean(state.profile?.activeSession?.messages?.length);
  state.showingLauncher = !hasSession;
  if (hasSession) {
    state.launcherMode = state.profile.activeSession.mode || 'free';
  }

  updateTopbar();
  updateApiKeyBanner();
  syncSettingsUI();
  renderMistakeBank();
  switchTab('chat');
  registerServiceWorker();
}

init();
