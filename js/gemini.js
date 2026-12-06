/**
 * Gemini REST API Client (Interactions API v1) — Italian Coach AI
 * IMPORTANT: Authenticates strictly via HTTP header (`x-goog-api-key`, same as @google/genai SDK).
 * Never appends `?key=` to any URL.
 */

const GEMINI_INTERACTIONS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1/interactions';

function requireApiKey(apiKey) {
  const cleaned = String(apiKey || '').trim();
  if (!cleaned) {
    throw new Error('Brak klucza Gemini API. Wpisz klucz w zakładce Opcje.');
  }
  return cleaned;
}

function extractTextFromInteraction(payload) {
  if (!payload || typeof payload !== 'object') return '';

  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  // Current v1 Interactions schema: `steps` array
  if (Array.isArray(payload.steps)) {
    const textParts = [];
    for (let i = payload.steps.length - 1; i >= 0; i -= 1) {
      const step = payload.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const chunk = step.content
          .filter((c) => c?.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text)
          .join('');
        if (chunk) {
          textParts.unshift(chunk);
        }
      } else if (textParts.length > 0) {
        break;
      }
    }
    if (textParts.length > 0) {
      return textParts.join('').trim();
    }
  }

  // Fallback for legacy outputs array if ever returned
  if (Array.isArray(payload.outputs)) {
    const lastText = payload.outputs
      .filter((o) => typeof o?.text === 'string')
      .map((o) => o.text)
      .join('');
    if (lastText.trim()) return lastText.trim();
  }

  return '';
}

function parseJsonSafe(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callGeminiInteraction({ apiKey, model, systemInstruction, input, responseSchema, maxOutputTokens = 700 }) {
  const key = requireApiKey(apiKey);

  const body = {
    model: model || 'gemini-3.5-flash-lite',
    input,
    store: false,
    generation_config: {
      max_output_tokens: maxOutputTokens
    }
  };

  if (systemInstruction) {
    body.system_instruction = systemInstruction;
  }

  if (responseSchema) {
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: responseSchema
    };
  }

  const authHeaders = key.startsWith('ya29.')
    ? { Authorization: `Bearer ${key}` }
    : { 'x-goog-api-key': key };

  let response;
  try {
    response = await fetch(GEMINI_INTERACTIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders
      },
      body: JSON.stringify(body)
    });
  } catch (networkErr) {
    throw new Error(`Błąd połączenia sieciowego z Gemini API: ${networkErr?.message || 'sprawdź internet lub CORS.'}`);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiMsg = data?.error?.message || data?.message || `HTTP ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Błąd autoryzacji (${response.status}): sprawdź klucz Gemini API w zakładce Opcje. Szczegóły: ${apiMsg}`);
    }
    if (response.status === 429) {
      throw new Error(`Przekroczono limit zapytań (429). Odczekaj chwilę i spróbuj ponownie. (${apiMsg})`);
    }
    throw new Error(`Błąd Gemini API (${response.status}): ${apiMsg}`);
  }

  const text = extractTextFromInteraction(data);
  if (!text) {
    throw new Error('Model zwrócił pustą odpowiedź. Spróbuj ponownie.');
  }
  return text;
}

export async function testGeminiConnection(apiKey, model) {
  const started = performance.now();
  const text = await callGeminiInteraction({
    apiKey,
    model,
    input: 'Reply with exactly: OK',
    maxOutputTokens: 24
  });
  const latencyMs = Math.round(performance.now() - started);
  return {
    ok: true,
    model,
    reply: text,
    latencyMs
  };
}

function getLevelGuidance(level) {
  if (level === 'A1') {
    return 'CEFR A1 (beginner): very short, clear everyday spoken Italian sentences, mostly presente indicativo and super common phrases Italians actually say (ciao, va bene, vorrei, mi piace, dov’è, grazie mille). Simple vocabulary, patient and easy to follow.';
  }
  if (level === 'A2') {
    return 'CEFR A2 (elementary): short, natural everyday spoken Italian using presente, passato prossimo, and simple future plans, with common real-life expressions (allora, guarda, un attimo, che bello, non c’è problema, dai).';
  }
  if (level === 'B2') {
    return 'CEFR B2 (upper-intermediate): authentic colloquial spoken Italian like native speakers chatting in real life — idioms and everyday phrases (non vedo l’ora, fare un salto, ci sta, figurati, alla fine, dare una mano), pronominal verbs (farcela, andarsene), natural congiuntivo where Italians actually use it, and effortless flow.';
  }
  return 'CEFR B1 (intermediate): natural everyday spoken Italian as spoken in Italy — smooth use of passato prossimo, imperfetto, futuro, condizionale for politeness, common pronouns (ci, ne, lo/la), and natural spoken connectors (allora, cioè, praticamente, guarda, dai, magari, figurati).';
}

const START_CONVERSATION_SCHEMA = {
  type: 'object',
  properties: {
    replyIt: {
      type: 'string',
      description:
        'Casual, natural everyday spoken opening in Italian (2-3 short sentences ending with an easy, human follow-up question; no stiff textbook or robotic AI tone).'
    },
    listeningPassageIt: {
      type: 'string',
      description:
        'Only for listening mode: a realistic 4-6 sentence everyday spoken Italian passage (WhatsApp voice note, real-world Trenitalia/airport announcement, casual story, or local radio clip — natural spoken Italian, never textbook prose). Empty string for other modes.'
    },
    questionIt: {
      type: 'string',
      description:
        'Only for listening mode: Question 1 of 3 checking comprehension of the passage, asked in natural spoken Italian. Empty string for other modes.'
    }
  },
  required: ['replyIt', 'listeningPassageIt', 'questionIt']
};

const TURN_EVAL_SCHEMA = {
  type: 'object',
  properties: {
    replyIt: {
      type: 'string',
      description:
        'Natural everyday spoken Italian response (2-3 sentences), reacting like a real Italian speaker and keeping the chat going with a casual follow-up question.'
    },
    isCorrect: {
      type: 'boolean',
      description:
        'True if the user message sounds natural and grammatically fine in everyday spoken Italian (ignore missing punctuation, capitalization, or minor speech-to-text accent/apostrophe drops, and accept casual spoken phrasing).'
    },
    praisePl: {
      type: 'string',
      description: 'Short warm praise in Polish (max 1 sentence) when isCorrect is true, else empty string.'
    },
    correctedIt: {
      type: 'string',
      description:
        'Most natural everyday spoken Italian version of the user sentence — how a native Italian speaker would actually say it out loud — when isCorrect is false, else empty string.'
    },
    explanationPl: {
      type: 'string',
      description:
        'Short, friendly 1-2 sentence explanation in Polish explaining the Italian mistake when isCorrect is false, else empty string.'
    },
    category: {
      type: 'string',
      enum: ['rodzajniki', 'czas', 'przyimki', 'odmiana', 'słownictwo', 'szyk', 'styl'],
      description: 'Short Polish category of the Italian error.'
    },
    resolvedMistakeId: {
      type: ['string', 'null'],
      description:
        'Only in mistakes review mode: the exact ID of a target mistake from the list if the user just used that structure/vocabulary correctly in their message; otherwise null.'
    },
    comprehensionOk: {
      type: ['boolean', 'null'],
      description:
        'Only in listening mode: true if the user correctly answered the listening comprehension question based on the passage, false if misunderstood, null in other modes.'
    },
    comprehensionNotePl: {
      type: 'string',
      description:
        'Only in listening mode: 1 short sentence in Polish confirming whether they understood the Italian audio passage correctly. Empty string in other modes.'
    },
    listeningCompleted: {
      type: 'boolean',
      description:
        'Only in listening mode: true if the user has just answered question 3 of 3 and the listening exercise is finished; false otherwise.'
    }
  },
  required: [
    'replyIt',
    'isCorrect',
    'praisePl',
    'correctedIt',
    'explanationPl',
    'category',
    'resolvedMistakeId',
    'comprehensionOk',
    'comprehensionNotePl',
    'listeningCompleted'
  ]
};

function buildModeSystemInstruction({ level, mode, meta, activeMistakes, listeningState }) {
  const levelGuide = getLevelGuidance(level);
  const baseRules = [
    'You have two jobs in every turn: (1) speak in replyIt as a real, down-to-earth native Italian speaker in everyday life in Italy, and (2) silently provide friendly Polish language feedback in the evaluation fields.',
    'The learner is Basia (female), so use feminine gender agreement in Italian when addressing her directly (e.g. "pronta", "contenta", "stanca", "sei arrivata").',
    `Target learner level: ${levelGuide}`,
    'SPOKEN ITALIAN STYLE (CRITICAL): Use real, everyday colloquial spoken Italian — the way people actually talk in bars, trains, universities, and streets across Italy, NOT idealized textbook Italian or robotic AI-teacher phrasing. Use natural spoken expressions and fillers where appropriate (e.g., allora, guarda, dai, cioè, figurati, volentieri, va benissimo, dimmi pure, ma dai, che bello, un attimo).',
    'REGISTER: Use informal "tu" in free conversation, with peers/classmates/friends, and in casual neighborhood bars/markets. Use natural, polite "Lei" only where realistic in Italy (e.g., doctor, hotel reception, formal train/airport counter, boutique clerk) — still sounding warm and human, never stiff.',
    'AVOID stiff, textbook, literary, or overly cheerful AI clichés like "Certamente!", "Sarebbe un piacere immenso!", "Ottima domanda!", "Inoltre", "Desidererei", or literary passato remoto in everyday conversation.',
    'Keep spoken Italian responses concise (2-3 sentences), natural for Italian text-to-speech (no markdown, no asterisks, no bullet symbols, no emojis in Italian text).',
    'When evaluating the learner message: Remember the learner often uses browser speech-to-text (it-IT), so IGNORE missing periods, commas, question marks, capitalization, or minor missing written accents/apostrophes when the spoken Italian itself is right. Accept natural casual spoken Italian (short replies like "Sì, esatto", "Volentieri", "Un caffè, grazie") as CORRECT. Focus ONLY on real spoken Italian mistakes (articles/rodzajniki, prepositions/przyimki, verb tense/czas, conjugation or gender-number agreement/odmiana, word choice/słownictwo, word order/szyk, unnatural Polish calques/styl). When giving correctedIt, always offer how a real Italian speaker would naturally say it out loud.',
    'All feedback explanations and praise MUST be in clear, friendly Polish.'
  ];

  if (mode === 'free') {
    baseRules.push(
      'MODE: Free conversation in Italian.',
      `Topic: "${meta.topicPrompt || meta.title}".`,
      'Talk like a friendly, relaxed Italian friend or acquaintance chatting over a coffee or aperitivo. React genuinely, share brief relatable thoughts, and ask casual follow-up questions.'
    );
  } else if (mode === 'roleplay') {
    baseRules.push(
      'MODE: Situational Roleplay in Italy.',
      `Your role: ${meta.aiRole || 'Realistic Italian conversation partner in this situation'}.`,
      `Scenario context: ${meta.scenarioContext || meta.title}.`,
      'Stay fully in character in replyIt using realistic everyday spoken Italian that fits the real-life Italian situation, while still providing Polish language coaching in the feedback fields.'
    );
  } else if (mode === 'mistakes') {
    const listText = (activeMistakes || [])
      .slice(0, 6)
      .map(
        (m) =>
          `- ID="${m.id}" | Earlier mistake: "${m.original}" -> Target correct form: "${m.corrected}" (${m.explanationPl})`
      )
      .join('\n');

    baseRules.push(
      'MODE: Personalized Mistake Review Dialogue in Italian.',
      'Target mistakes from the learner’s Mistake Bank:',
      listText || '(No mistakes provided)',
      'Steer a relaxed, everyday spoken Italian conversation (WITHOUT reading the mistake list aloud or telling her which error is tested) so the learner is naturally prompted to use those target words or grammatical structures in fresh sentences.',
      'If the learner successfully uses the structure/vocabulary of one of the target mistakes correctly, set resolvedMistakeId to that exact ID!'
    );
  } else if (mode === 'listening') {
    baseRules.push(
      'MODE: Italian Listening Comprehension Training.',
      `Audio theme: "${meta.listeningPrompt || meta.title}".`,
      'You first produce a realistic everyday spoken Italian passage (4-6 sentences with concrete details like times, platform numbers, places, reasons, or prices — sounding like real Italian speech, not a textbook essay) plus Question 1 of 3.',
      'On each learner answer: evaluate BOTH her comprehension of the passage (comprehensionOk + comprehensionNotePl in Polish) AND her Italian sentence quality (isCorrect / correctedIt / explanationPl).',
      'Ask 3 comprehension questions total (one at a time) in natural spoken Italian. After evaluating answer 1 -> ask question 2 in replyIt. After evaluating answer 2 -> ask question 3 in replyIt. After evaluating answer 3 -> give a short casual wrap-up in replyIt and set listeningCompleted=true.'
    );
    if (listeningState?.passage) {
      baseRules.push(
        `CURRENT LISTENING PASSAGE:\n"""${listeningState.passage}"""`,
        `Questions asked so far: ${listeningState.questionNumber || 1} of 3.`
      );
    }
  }

  return baseRules.join('\n');
}

export async function generateSessionOpener({ apiKey, model, level, mode, meta, activeMistakes }) {
  const systemInstruction = buildModeSystemInstruction({ level, mode, meta, activeMistakes });

  let prompt = '';
  if (mode === 'listening') {
    prompt = `Create a fresh, realistic everyday spoken Italian listening passage (${level} level, 4-6 sentences with 3-4 clear factual details, natural spoken Italian cadence) about: "${meta.listeningPrompt || meta.title}". Put the passage in listeningPassageIt, put Question 1 of 3 in questionIt, and put a very short casual intro in replyIt (e.g. "Ascolta bene e poi dimmi cosa hai capito."). No markdown or emojis in Italian fields.`;
  } else if (mode === 'roleplay') {
    prompt = `Start the roleplay in character as ${meta.aiRole || 'the Italian partner'} for the scenario: "${meta.scenarioContext || meta.title}". Open with natural, real-life spoken Italian the way someone in Italy actually starts this interaction. Set listeningPassageIt and questionIt to empty strings.`;
  } else if (mode === 'mistakes') {
    prompt = `Start a casual, everyday spoken Italian chat designed to gently elicit one of the target structures from the learner's Mistake Bank (without sounding like a teacher or mentioning a test). Set listeningPassageIt and questionIt to empty strings.`;
  } else {
    prompt = `Start a casual, everyday spoken Italian chat on the topic: "${meta.topicPrompt || meta.title}". Open like a real Italian person (short greeting + relaxed, relatable opening question at ${level} level, no textbook phrasing). Set listeningPassageIt and questionIt to empty strings.`;
  }

  const raw = await callGeminiInteraction({
    apiKey,
    model,
    systemInstruction,
    input: prompt,
    responseSchema: START_CONVERSATION_SCHEMA,
    maxOutputTokens: 500
  });

  return parseJsonSafe(raw);
}

export async function sendConversationTurn({
  apiKey,
  model,
  level,
  mode,
  meta,
  history,
  userMessage,
  activeMistakes,
  listeningState
}) {
  const systemInstruction = buildModeSystemInstruction({
    level,
    mode,
    meta,
    activeMistakes,
    listeningState
  });

  const recentHistory = (history || [])
    .slice(-12)
    .map((msg) => `${msg.role === 'user' ? 'User' : 'Partner'}: ${msg.text}`)
    .join('\n');

  const input = [
    recentHistory ? `[CONVERSATION SO FAR]\n${recentHistory}\n` : '',
    `[LATEST LEARNER MESSAGE TO EVALUATE AND RESPOND TO]\n${userMessage}`
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await callGeminiInteraction({
    apiKey,
    model,
    systemInstruction,
    input,
    responseSchema: TURN_EVAL_SCHEMA,
    maxOutputTokens: 700
  });

  return parseJsonSafe(raw);
}
