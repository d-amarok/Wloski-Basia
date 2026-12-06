# Italian Coach AI (PWA)

Statyczna aplikacja webowa PWA (mobile-first, ciemny motyw) do nauki codziennego, mówionego języka włoskiego i rozumienia ze słuchu z korektą błędów AI (Gemini Interactions API) — gotowa do bezpośredniej publikacji na **GitHub Pages** (zero budowania).

## Funkcje

- **Profil Basia (start bez ekranu wyboru)**: aplikacja uruchamia się od razu w głównym widoku nauki z własnym zapisem w `localStorage` (`italianCoach_*`), wyborem poziomu **`A1` / `A2` / `B1` / `B2`** (domyślnie `B1`), statystykami, Bankiem Błędów oraz **Eksportem / Importem JSON** (scalanie lub nadpisanie).
- **Gemini Interactions API**: klucz API zapisywany wyłącznie lokalnie w `localStorage`, domyślny model `gemini-3.5-flash-lite` (z przełącznikiem na `gemini-3.8-flash`). Wszystkie żądania używają wyłącznie nagłówka `x-goog-api-key` (nigdy `?key=` w URL).
- **Włoskie Web Speech API (`it-IT`)**: rozpoznawanie mowy po włosku z ręcznym nagrywaniem (**Mów → Wyślij + Anuluj ✕**), wybór włoskiego głosu lektora i tempa (`0.8x`, `1.0x`, `1.2x`) oraz opcjonalna klawiatura.
- **Trening ucha (Najpierw słuchaj)**: domyślne rozmazanie (blur) odpowiedzi AI — najpierw słuchasz (normalnie lub `0.8x`), a tekst odkrywasz dotknięciem dopiero wtedy, gdy potrzebujesz.
- **Naturalny, codzienny włoski + korekty po polsku**: AI mówi jak rozmówca we Włoszech (bez sztucznego tonu podręcznikowego), a wyjaśnienia i pochwały są po polsku z kategoriami dopasowanymi do włoskiego (`rodzajniki`, `czas`, `przyimki`, `odmiana`, `słownictwo`, `szyk`, `styl`).
- **4 tryby nauki**:
  1. **Luźna rozmowa** (10 gotowych tematów + dowolny własny temat),
  2. **Scenki sytuacyjne** (14 włoskich scenariuszy, m.in. bar/kawiarnia, trattoria, dworzec Trenitalia, hotel, targ, lekarz, uczelnia + własna scenka),
  3. **Powtórka moich błędów** (dialog utrwalający zapisane konstrukcje z Banku Błędów),
  4. **Słuchanie ze zrozumieniem** (krótkie włoskie nagranie z ukrytym tekstem + 3 pytania sprawdzające ze słuchu).

## Publikacja na GitHub Pages

1. Utwórz repozytorium na GitHubie i wrzuć zawartość tego folderu na gałąź `main`.
2. W repozytorium wejdź w **Settings → Pages** → *Source* → **Deploy from a branch** → `main` / `/ (root)` → **Save**.
3. Otwórz adres `https://<twoj-login>.github.io/<nazwa-repo>/` na smartfonie i dodaj aplikację do ekranu głównego (*Dodaj do ekranu początkowego*).
4. Wejdź w **Opcje**, wklej klucz Gemini API i kliknij **Testuj połączenie**.
