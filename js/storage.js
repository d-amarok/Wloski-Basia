import { APP_CONFIG, PROFILE } from './config.js';

const GLOBAL_KEY = 'italianCoach_global_v1';
const PROFILE_PREFIX = 'italianCoach_profile_';
const PROFILE_SUFFIX = '_v1';

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function getGlobalSettings() {
  const defaults = {
    apiKey: '',
    model: APP_CONFIG.defaultModel
  };
  const saved = safeParse(localStorage.getItem(GLOBAL_KEY), null);
  return {
    ...defaults,
    ...(saved && typeof saved === 'object' ? saved : {}),
    model: APP_CONFIG.models.some((m) => m.id === saved?.model)
      ? saved.model
      : APP_CONFIG.defaultModel
  };
}

export function saveGlobalSettings(partial) {
  const current = getGlobalSettings();
  const next = { ...current, ...partial };
  localStorage.setItem(GLOBAL_KEY, JSON.stringify(next));
  return next;
}

export function createDefaultProfileData() {
  return {
    id: PROFILE.id,
    name: PROFILE.name,
    level: PROFILE.defaultLevel,
    voice: {
      voiceURI: '',
      rate: 1.0,
      earTraining: true,
      autoSpeak: true
    },
    stats: {
      practicedSentences: 0,
      masteredCorrections: 0
    },
    mistakes: [],
    recentCustomTopics: [],
    recentCustomScenarios: [],
    recentCustomListening: [],
    activeSession: null
  };
}

function getProfileKey(profileId = PROFILE.id) {
  return `${PROFILE_PREFIX}${profileId}${PROFILE_SUFFIX}`;
}

export function loadProfileData(profileId = PROFILE.id) {
  const defaults = createDefaultProfileData();
  const raw = safeParse(localStorage.getItem(getProfileKey(profileId)), null);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    ...defaults,
    ...raw,
    id: defaults.id,
    name: defaults.name,
    level: APP_CONFIG.levels.includes(raw.level) ? raw.level : defaults.level,
    voice: {
      ...defaults.voice,
      ...(raw.voice && typeof raw.voice === 'object'
        ? {
            voiceURI: raw.voice.voiceURI ?? defaults.voice.voiceURI,
            rate: APP_CONFIG.rates.includes(Number(raw.voice.rate))
              ? Number(raw.voice.rate)
              : defaults.voice.rate,
            earTraining:
              typeof raw.voice.earTraining === 'boolean'
                ? raw.voice.earTraining
                : defaults.voice.earTraining,
            autoSpeak:
              typeof raw.voice.autoSpeak === 'boolean'
                ? raw.voice.autoSpeak
                : defaults.voice.autoSpeak
          }
        : {})
    },
    stats: {
      ...defaults.stats,
      ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {})
    },
    mistakes: Array.isArray(raw.mistakes) ? raw.mistakes : [],
    recentCustomTopics: Array.isArray(raw.recentCustomTopics) ? raw.recentCustomTopics.slice(0, 6) : [],
    recentCustomScenarios: Array.isArray(raw.recentCustomScenarios) ? raw.recentCustomScenarios.slice(0, 6) : [],
    recentCustomListening: Array.isArray(raw.recentCustomListening) ? raw.recentCustomListening.slice(0, 6) : [],
    activeSession: raw.activeSession && typeof raw.activeSession === 'object' ? raw.activeSession : null
  };
}

export function saveProfileData(profileId, data) {
  const clean = {
    ...data,
    id: profileId || PROFILE.id,
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(getProfileKey(clean.id), JSON.stringify(clean));
  return clean;
}

export function addRecentCustomItem(profileData, listKey, text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const list = Array.isArray(profileData[listKey]) ? profileData[listKey] : [];
  const filtered = list.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
  profileData[listKey] = [trimmed, ...filtered].slice(0, 6);
}

export function addMistakeToProfile(profileData, { original, corrected, explanationPl, category }) {
  const normOrig = (original || '').trim().toLowerCase();
  const normCorr = (corrected || '').trim().toLowerCase();
  if (!normCorr) return null;

  const existing = profileData.mistakes.find(
    (m) =>
      (m.original || '').trim().toLowerCase() === normOrig &&
      (m.corrected || '').trim().toLowerCase() === normCorr
  );

  if (existing) {
    existing.mastered = false;
    existing.explanationPl = explanationPl || existing.explanationPl;
    existing.updatedAt = new Date().toISOString();
    return existing;
  }

  const item = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    original: (original || '').trim(),
    corrected: (corrected || '').trim(),
    explanationPl: (explanationPl || '').trim(),
    category: (category || 'odmiana').trim(),
    createdAt: new Date().toISOString(),
    mastered: false
  };

  profileData.mistakes.unshift(item);
  return item;
}

export function toggleMistakeMastered(profileData, mistakeId, forceValue = null) {
  const item = profileData.mistakes.find((m) => m.id === mistakeId);
  if (!item) return null;
  const wasMastered = Boolean(item.mastered);
  const nextMastered = forceValue === null ? !wasMastered : Boolean(forceValue);
  item.mastered = nextMastered;
  if (nextMastered && !wasMastered) {
    item.masteredAt = new Date().toISOString();
    profileData.stats.masteredCorrections = (profileData.stats.masteredCorrections || 0) + 1;
  } else if (!nextMastered && wasMastered) {
    profileData.stats.masteredCorrections = Math.max(0, (profileData.stats.masteredCorrections || 0) - 1);
  }
  return item;
}

export function deleteMistakeFromProfile(profileData, mistakeId) {
  profileData.mistakes = profileData.mistakes.filter((m) => m.id !== mistakeId);
}

export function exportProfileToJson(profileId = PROFILE.id) {
  const data = loadProfileData(profileId);
  const payload = {
    app: 'ItalianCoachAI',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profileId: data.id,
    profileName: data.name,
    data
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.id}-italian-coach-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedProfileJson(text) {
  const parsed = JSON.parse(text);
  const candidate = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.mistakes)) {
    throw new Error('Nieprawidłowy format pliku JSON. Wybierz plik wyeksportowany z Italian Coach AI.');
  }
  return {
    sourceProfileName: parsed?.profileName || candidate.name || PROFILE.name,
    exportedAt: parsed?.exportedAt || null,
    data: candidate
  };
}

export function applyImportedProfileData(targetProfileId, importedData, strategy = 'merge') {
  const profileId = targetProfileId || PROFILE.id;
  const current = loadProfileData(profileId);
  const defaults = createDefaultProfileData();

  if (strategy === 'overwrite') {
    const next = {
      ...defaults,
      ...importedData,
      id: defaults.id,
      name: defaults.name,
      level: APP_CONFIG.levels.includes(importedData.level) ? importedData.level : defaults.level,
      voice: {
        ...defaults.voice,
        ...(importedData.voice
          ? {
              voiceURI: importedData.voice.voiceURI ?? defaults.voice.voiceURI,
              rate: APP_CONFIG.rates.includes(Number(importedData.voice.rate))
                ? Number(importedData.voice.rate)
                : defaults.voice.rate,
              earTraining:
                typeof importedData.voice.earTraining === 'boolean'
                  ? importedData.voice.earTraining
                  : defaults.voice.earTraining,
              autoSpeak:
                typeof importedData.voice.autoSpeak === 'boolean'
                  ? importedData.voice.autoSpeak
                  : defaults.voice.autoSpeak
            }
          : {})
      },
      stats: { ...defaults.stats, ...(importedData.stats || {}) },
      mistakes: Array.isArray(importedData.mistakes) ? importedData.mistakes : [],
      recentCustomTopics: Array.isArray(importedData.recentCustomTopics) ? importedData.recentCustomTopics.slice(0, 6) : [],
      recentCustomScenarios: Array.isArray(importedData.recentCustomScenarios) ? importedData.recentCustomScenarios.slice(0, 6) : [],
      recentCustomListening: Array.isArray(importedData.recentCustomListening) ? importedData.recentCustomListening.slice(0, 6) : []
    };
    return saveProfileData(profileId, next);
  }

  // Merge strategy: preserve current progress + add new mistakes & custom items
  const existingKeys = new Set(
    current.mistakes.map(
      (m) => `${(m.original || '').trim().toLowerCase()}||${(m.corrected || '').trim().toLowerCase()}`
    )
  );

  const mergedMistakes = [...current.mistakes];
  for (const inc of importedData.mistakes || []) {
    const key = `${(inc.original || '').trim().toLowerCase()}||${(inc.corrected || '').trim().toLowerCase()}`;
    if (!existingKeys.has(key)) {
      mergedMistakes.push({
        ...inc,
        id: inc.id || `m_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      });
      existingKeys.add(key);
    }
  }

  const mergeUnique = (a = [], b = []) => {
    const seen = new Set();
    const out = [];
    for (const item of [...a, ...b]) {
      const k = String(item || '').trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(String(item).trim());
      }
    }
    return out.slice(0, 6);
  };

  const merged = {
    ...current,
    level: APP_CONFIG.levels.includes(importedData.level) ? importedData.level : current.level,
    stats: {
      practicedSentences: Math.max(
        current.stats.practicedSentences || 0,
        importedData.stats?.practicedSentences || 0
      ),
      masteredCorrections: Math.max(
        current.stats.masteredCorrections || 0,
        mergedMistakes.filter((m) => m.mastered).length
      )
    },
    mistakes: mergedMistakes,
    recentCustomTopics: mergeUnique(current.recentCustomTopics, importedData.recentCustomTopics),
    recentCustomScenarios: mergeUnique(current.recentCustomScenarios, importedData.recentCustomScenarios),
    recentCustomListening: mergeUnique(current.recentCustomListening, importedData.recentCustomListening)
  };

  return saveProfileData(profileId, merged);
}
