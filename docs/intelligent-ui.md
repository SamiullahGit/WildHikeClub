# WILD Hike Club: Intelligent User Interface Features

Three intelligent-UI features were added to the public site. All three follow the same design principles from IUI research (Horvitz's mixed-initiative principles; Höök's "steps to take before IUIs become real"):

| Principle | How it's applied |
|---|---|
| **Transparency / explainability** | Every recommendation lists *why* it was chosen; every interpreted search filter is shown as a chip; every weather warning says what it means for the hiker. |
| **User control** | Recommendations are suggestions only. Search chips can be removed with one click, and the quiz can be restarted or every question answered "No preference". |
| **Predictability** | The interface never rearranges itself on its own. Intelligence only appears when the user asks (quiz, search) or when something matters (weather warnings). |
| **Graceful failure** | Unknown words are reported ("No trips mention 'xyz'") instead of silently returning nothing. If the weather service is down, the page still works and says so. |
| **Low cost of errors** | A wrong guess costs one click to undo (remove a chip, change an answer). |

All three run without any paid AI service: two run entirely in the browser, and the third uses a free weather API.

---

## 1. "Find my perfect hike": explainable recommender

**IUI technique:** explicit user modeling + content-based recommendation with explanations.
**Where:** "✨ Not sure where to go? Find my perfect hike" in the home-page hero, and the "Help me choose" button on the Hikes / Tours / Search pages.

**How it works** (`lib/recommend.ts`, `components/TripQuiz.tsx`):
1. Five questions build a simple user model: experience, available time, budget, preferred scenery, and when they're free. Each question offers "No preference".
2. Each trip gets a weighted score out of 100:

   | Factor | Weight | Rule |
   |---|---|---|
   | Experience vs. difficulty | 30 | Full marks for a match, partial for easier, little or none for harder |
   | Trip length | 25 | Day / 2–4 days / 5+ days |
   | Budget | 20 | Within budget = full; up to 25% over = half |
   | Scenery | 15 | Keyword match on the trip's description (lakes, peaks, forests) |
   | Timing | 10 | Departs within 2 weeks / a month |

3. The top 3 trips scoring at least 45% are shown with a **match %** bar and a list of reasons:
   - ✓ strengths, e.g. *"Within your budget (Rs 2,200)"*
   - ⚠ trade-offs, e.g. *"A step above your experience (Moderate)"*
   - ℹ useful facts, e.g. *"Only 3 spots left"*
4. If nothing scores 45% or more, the user is pointed to a custom trip rather than shown poor matches.

**Why rule-based and not machine learning:** the club has a small catalogue and no booking history yet. Explicit rules are fully explainable, which IUI guidelines favour when trust matters (people are spending money on a trip).

---

## 2. Smart natural-language search

**IUI technique:** natural-language input understanding + error-tolerant (fuzzy) matching.
**Where:** the hero search bar and the search box on the Hikes / Tours / Search pages.

**How it works** (`lib/smart-search.ts`):
- Free text is parsed into structured filters:

  | User types | Understood as |
  |---|---|
  | *easy, beginner, family, kids* | Difficulty: Easy |
  | *under 5000, below rs 3k, max $40, cheap* | Price limit (the currency is understood and converted to PKR) |
  | *this weekend, next week, tomorrow, in december* | Date window |
  | *day trip, 3-5 days, multi-day, a week* | Trip length |
  | *hike, walk, trek* / *tour, expedition* | Trip type |

- Remaining words are matched against trip names, regions and descriptions with **typo tolerance** (Damerau–Levenshtein distance ≤ 1–2, plus prefix matching):
  - *"fairy medow"* → Fairy Meadows, shown as *"Showing results for 'meadows' instead of 'medow'"*
  - *"skardo"* → Skardu
  - *"hunz"* → Hunza
- **Transparency:** what the system understood is shown as chips under the search box ("✨ Understood as: [Easy ✕] [Under Rs 5,000 ✕] [This weekend ✕]"). Removing a chip removes those words from the query.
- **Limitation:** the parser understands English phrasing. The UI around it is translated, and the placeholder shows an English example.

**Example tested** (with today = Fri 27 Nov 2026): *"easy hike this weekend under 5000"* → 4 filters → Margalla Trail 5 (Sat 28 Nov, Rs 2,200, Easy).

---

## 3. Context-aware weather and season advice

**IUI technique:** context awareness + proactive (but non-intrusive) assistance.
**Where:**
- **Trip details:** a day-by-day forecast for the trip's actual dates, followed by *"What this means for you"* advice and a season tip.
- **Trip cards:** a small warning badge (⚠ Storms / Rain likely / Freezing / Windy), shown **only when there's something to warn about**. Calm weather adds no clutter.
- **"Next weekend hike" card:** a one-line forecast (e.g. ☀ Clear · 20°/9°C).

**How it works** (`lib/weather.ts`, `components/Weather.tsx`, `app/api/weather/route.ts`):
1. The trip's destination is mapped to coordinates and a climate zone (north / hills / plains).
2. The forecast comes from Open-Meteo (free, no key) through the app's own server, cached for 30 minutes. Forecasts exist up to 16 days ahead; for later trips the site says when the forecast will appear.
3. Raw numbers are translated into plain-language advice:

   | Condition | Advice |
   |---|---|
   | Thunderstorm code | "Thunderstorms possible — our guides may change the route for safety." |
   | Min ≤ 0°C or snow | "Below freezing — bring thermal layers, gloves and a warm hat." |
   | Rain chance ≥ 60% | "High chance of rain — pack a waterproof jacket; trails may be slippery." |
   | Wind ≥ 40 km/h | "Strong winds expected on exposed ridges." |
   | Max ≥ 32°C | "Hot day — we start early; carry at least 2 litres of water." |

4. **Season tips** use the departure month and climate zone, e.g. December in Gilgit-Baltistan: *"nights can drop below −10°C and some high passes close for snow."*

**Verified with live data:** Margalla Trail 5 (Sat 28 Nov) → Clear, 20°/9°C → "Great hiking weather expected". Hunza (12 Dec) → snow showers, −7°C → freezing advice and a "Freezing" badge.

---

## 4. Voice assistant (Gemini): acts on the user's behalf

**IUI technique:** conversational agent + natural-language commands + tool use (the AI performs actions in the interface), designed for **elderly and blind / visually-impaired** visitors.
**Where:** "Voice assistant" button (bottom-left on every public page) or **Alt + A** from anywhere.

**How it works** (`components/VoiceAssistant.tsx`, `app/api/assistant/route.ts`, `lib/assistant.ts`):
1. The user **speaks** (browser speech recognition, in the site's current language) or types.
2. The server sends the conversation to **Google Gemini** with the list of published trips and a set of **tools**. The API key never reaches the browser.
3. Gemini replies with text, or asks to run tools. The tools run **in the browser**, so the user sees every action happen:

   | Tool | What happens on screen |
   |---|---|
   | navigate | Opens Home, Hikes, Tours, Gallery, Custom trip, About, Login or My account |
   | search_trips | Runs the smart search ("easy hike this weekend under 5000") and shows the results |
   | open_trip | Opens a trip's details popup; the assistant describes it |
   | read_page | Reads what's on screen (page + open popup), so a blind user can ask "what's on this page?" |
   | set_display | Text size, spacing, contrast themes, profiles, fonts, reading guide/mask, stop animations |
   | set_language / set_currency | Switches language or currency |
   | start_booking | Opens the booking form and fills in what the user said (seats, name, phone, email, payment method) |
   | confirm_booking | Submits the form, **only after** the assistant has read everything back and the user said yes |
   | close_popup, open_trip_quiz | Closes dialogs / opens the recommender quiz |

4. The reply is **shown and spoken aloud** (speech synthesis). If the user spoke, it **listens again automatically** afterwards, so the conversation is hands-free.

**HCI / IUI principles applied:**
- **H1 Visibility of system status:** a status line (Ready / Listening… / Thinking… / Speaking…) with a pulsing dot, a live transcript while speaking, and a ✔ note in the chat for every action taken ("Opened the Tours page", "Filled in the booking form").
- **H3 User control & H5 Error prevention:** the assistant **never submits a booking on its own**. It must read the details back and get an explicit "yes" (enforced in its instructions and by a separate confirm tool). It never asks for card numbers or passwords. "Stop speaking", "Stop listening", a read-aloud on/off toggle, "New conversation" and Esc to close are always available.
- **H7 Flexibility:** voice, typing, clickable example phrases, or the keyboard shortcut.
- **Mixed initiative:** the user leads; the assistant asks one short question when something is missing (e.g. phone number) and suggests next steps.
- **Accessibility:** large 60px microphone button, labels in words (not icon-only), replies announced to screen readers (`role="log"`, `aria-live`), speech in the site's language, works with the high-contrast themes.
- **Graceful failure:** unsupported browsers (voice input works in Chrome and Edge) are told to type instead; a blocked microphone gets a plain explanation; without an API key the assistant says it isn't available; unknown model names fall back automatically.

## Mapping to Nielsen's heuristics

| Heuristic | Contribution |
|---|---|
| H1 Visibility of system status | Interpreted-filter chips, match %, quiz progress bar, live forecast |
| H2 Match with the real world | Plain-language queries; weather turned into practical packing advice |
| H3 User control & freedom | Removable chips, "No preference", restartable quiz |
| H5 Error prevention | Weather/freezing warnings before booking; difficulty trade-offs flagged |
| H6 Recognition rather than recall | Quiz offers choices instead of asking users to know trip names |
| H7 Flexibility & efficiency | Experts type "3-5 days in december under 30k"; novices take the quiz |
| H9 Error recovery | Typo correction with an explanation; unknown words reported |
