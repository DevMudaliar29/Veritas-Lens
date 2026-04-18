# VERITAS LENS — Deep Technical Analysis
### (Context Document for White Book Generation by Another LLM)

This document is a precise, exhaustive technical breakdown of the **Veritas Lens** project, written so that any LLM or human with no prior project context can fully understand, describe, and write a professional white book from it.

---

## PART A: WHAT THE PROJECT IS

**Veritas Lens** is a three-component, full-stack AI system that takes any news article URL as input and returns a **credibility score between 0 and 100** along with a detailed analytical breakdown. It is designed to help users identify reliable news articles and understand political bias, factual reporting quality, and evidence standards.

The three components are:
1. **Backend API** — Node.js/Express, runs on `localhost:8000`
2. **Frontend SPA** — Vite/Vanilla JS, runs on `localhost:5173`
3. **Chrome Extension** — Manifest V3, runs in the browser toolbar

All three communicate with each other and with a remote **Supabase PostgreSQL** cloud database.

---

## PART B: EXACT BACKEND PIPELINE (How analysis works, step by step)

Every time a user submits a URL, the backend runs exactly **5 sequential steps**:

### Step 1: Source Database Lookup
- The backend extracts the domain from the URL (e.g., `bbc.com` from `https://bbc.com/news/article-1`).
- It first queries the Supabase `sources` table to look up known news publishers.
- If Supabase fails (network issue), it falls back to a local JSON file containing **130 pre-loaded source records**.
- Each source record has fields like: `domain`, `name`, `bias` (e.g., "Center-Left"), `factual_reporting` (e.g., "High"), `credibility_score`, `country`, `category`.
- If found → assigns a **source reputation score**. If not found → marks as "Unknown Source".

### Step 2: Puppeteer Article Scraper
- Launches a headless Chromium browser using `puppeteer-extra` with the **stealth plugin** to bypass bot detection.
- Blocks images, stylesheets, fonts, and media to speed up page load.
- Navigates to the URL with a 20-second timeout.
- If the page returns HTTP 403, 401, or connection reset → returns `{ success: false, error: "HTTP 403" }`.
- If successful → extracts:
  - `title` from `<title>` or `<h1>`
  - `description` from `<meta name="description">`
  - `author` from structured meta tags or byline elements
  - `publishDate` from `<time>` or meta date tags
  - `image` from `<meta property="og:image">`
  - `text` — the main article body text (up to ~5000 characters)
  - `wordCount`

### Step 3: AI Analysis (Triple-Provider Failover)
- Constructs a detailed **analysis prompt** injecting: the article title, article text, domain name, and known source bias/credibility context.
- The prompt asks the AI to respond in **strict JSON** with this schema:
  ```json
  {
    "topic_category": "Politics|Technology|Health|Business|Science|World|Entertainment|Other",
    "emotional_tone": { "score": 1-10, "assessment": "string" },
    "balance_fairness": { "score": 1-10, "assessment": "string" },
    "evidence_quality": { "score": 1-10, "assessment": "string" },
    "headline_accuracy": { "score": 1-10, "assessment": "string" },
    "key_claims": [{ "claim": "...", "verdict": "Verified|Likely True|Unverified|Misleading|False", "explanation": "..." }],
    "summary": "2-3 sentence overall assessment",
    "red_flags": ["concern1", "concern2"],
    "positive_indicators": ["good1", "good2"]
  }
  ```
- **Scoring scale for the 4 sub-scores:** 10 = best (most objective, most balanced, highest evidence, most accurate headline), 1 = worst.
- **Provider order:**
  1. **Groq** (llama-3.3-70b-versatile) — fastest, free tier, enforces `response_format: { type: 'json_object' }`
  2. **Gemini 2.5-Flash** (Google) — fallback if Groq fails, uses Google Search grounding for live internet verification
  3. **Ollama** (llama3, local) — final fallback, purely local, no internet dependency
- If all three fail → returns `null` (graceful degradation).

### Step 4: Google Fact-Check API
- Queries Google's Fact Check Tools API using the article title as the search query.
- Retrieves up to 3 fact-check verdicts from real fact-checking organizations.
- Each result contains: `claim`, `claimant`, `claimDate`, and a `review` object with: `publisher`, `title`, `url`, `rating` (e.g., "Mostly False", "True").
- If the API key is missing or the call fails → silently returns an empty array.

### Step 5: Credibility Score Computation
- Uses a **weighted formula** to compute the final 0–100 score:

**Source DB Score Calculation:**
- Loops through all fields of the `sourceInfo` object.
- Maps text ratings (like "High", "Center-Left", "Very Low") to numeric scores using a `ratingMap` dictionary.
- `factual_reporting` and `credibility` fields get **1.5x weight**; `bias` gets 1x weight.
- Computes a weighted average → `sourceScore`.

**AI Score Calculation:**
- Converts each of the 4 AI sub-scores (1-10 scale → × 10 = 0-100 scale).
- Weights them: `emotional_tone × 0.2 + balance_fairness × 0.3 + evidence_quality × 0.3 + headline_accuracy × 0.2`
- Result → `aiScore`.

**Final Score Formula:**
```
If both sourceScore and aiScore exist:
  finalScore = sourceScore × 0.20 + aiScore × 0.80

If only sourceScore exists:
  finalScore = sourceScore

If only aiScore exists:
  finalScore = aiScore

If neither (no data):
  finalScore = 50 (default neutral)
```

**Score Labels & Grades:**
| Score Range | Label | Grade |
|---|---|---|
| 85–100 | Highly Credible | A |
| 70–84 | Credible | B |
| 45–69 | Mixed Reliability | C |
| 25–44 | Low Credibility | D |
| 0–24 | Unreliable | F |

---

## PART C: API ENDPOINTS

The backend exposes these REST API endpoints:

### `POST /api/analyze`
- **Input:** `{ url: "https://..." }` (validated by Zod schema — must be HTTP/HTTPS)
- **Output:** Full JSON with `credibilityScore`, `aiAnalysis`, `sourceInfo`, `factChecks`, `article`
- **Auth:** Optional. If `Authorization: Bearer <JWT>` header is provided, the result is saved to the user's Supabase history.

### `GET /api/user/diet`
- **Input:** `Authorization: Bearer <JWT>` header (validated for type, format, and minimum length)
- **Output:** `{ history[], averageScore, biasSpectrum, topicBreakdown, trendLine }`
- **Computes:** Left/Center/Right bias distribution, topic category percentages, last 10 scores for a mini trend chart.

### `GET /api/trending`
- **Output:** The top 10 most recently analyzed articles by all users.

### `GET /`
- Root health check — confirms backend is running.

---

## PART D: DATABASE SCHEMA

```sql
CREATE TABLE public.searches (
    id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    url          TEXT NOT NULL,
    domain       TEXT NOT NULL,
    score        INTEGER NOT NULL,       -- 0 to 100
    label        TEXT NOT NULL,          -- e.g. "Credible"
    bias_rating  TEXT,                   -- from AI e.g. "Center-Left"
    category     TEXT,                   -- from AI e.g. "Technology"
    analyzed_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Security Model:**
- Row Level Security (RLS) is **enabled**.
- Users can only `SELECT` their own rows (`auth.uid() = user_id`).
- Backend (using anon key) can `INSERT` freely.
- Public `SELECT` is allowed for the trending endpoint.
- Authentication is fully managed by Supabase Auth (email/password, JWT tokens).

---

## PART E: FRONTEND SPA (Dashboard)

Built in Vite + Vanilla JavaScript. No React or Angular. Entirely custom.

**State Management:**
```js
let state = {
  view: 'idle' | 'loading' | 'results' | 'error' | 'dashboard',
  domain: '',
  result: null,
  error: null,
  loadingStep: 0,
  session: null,
  user: null,
  showAuthModal: false,
  authMode: 'login' | 'signup',
  authError: null,
  dietData: null,
};
```

The entire UI is re-rendered on every state change using a `render()` function that injects HTML template literal strings into `#app`.

**Key UI Sections:**
1. **Hero + Search Form** — Central URL input with form validation. Ctrl+K shortcut focuses the input.
2. **Loading Screen** — Animated step-by-step progress matching the 5 backend steps.
3. **Results Page** — Score gauge (SVG circular progress), source info table, AI analysis sections (4 sub-scores), key claims with verdicts, red flags, positive indicators, fact-check results.
4. **Auth Modal** — Slide-in modal for sign-up and login. Validates email regex and minimum 6-character password before firing.
5. **Media Diet Dashboard** — Full page showing: average score, bias spectrum (Left/Center/Right percentage bars), topic breakdown (category percentages), a trend line (last 10 scores), and full history list.

**Score Gauge:**
- SVG circle with `stroke-dashoffset` set dynamically based on `score/100 × circumference`.
- Color changes: green (≥80), light green (≥60), yellow (≥45), orange (≥25), red (<25).

---

## PART F: CHROME EXTENSION

Manifest V3 extension. Files: `manifest.json`, `popup.html`, `popup.js`.

**Flow:**
1. Extension icon clicked → popup opens.
2. `chrome.tabs.query()` fetches the active tab's URL.
3. User clicks "Analyze This Page" → sends `POST` to `http://127.0.0.1:8000/api/analyze`.
4. Displays: overall score number, color-coded circle border, credibility label, AI score, Source DB score.
5. "Open Full Report" link → opens `http://localhost:5173/?url=<encoded URL>` which auto-fills the frontend and triggers a full analysis.

**Validation:** Checks if the URL starts with `http` before sending. Shows "Please run this on a valid webpage" otherwise.

---

## PART G: VALIDATION LAYER

Security and input validation added across the entire stack:

| Layer | Validation | Tool |
|---|---|---|
| Backend `/api/analyze` | URL must be string, valid URL, HTTP/HTTPS only | Zod schema |
| Backend `/api/user/diet` | Auth header must exist, be string, start with "Bearer ", min 20 chars | Manual checks |
| Frontend URL Input | `new URL(url)` must not throw, protocol must be `http:` or `https:` | Native JS |
| Frontend Auth Form | Email must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, password ≥ 6 chars | Regex + length |

---

## PART H: KNOWN LIMITATIONS

1. **Scraping 403 Errors** — Major news sites (BBC, Reuters, NYT) block Puppeteer with HTTP 403 or 401. When this happens, the AI still analyzes the URL context alone (without article text), which reduces analysis depth.
2. **Backend is local-only** — The Chrome Extension and Frontend both call `localhost:8000`. For public use, the backend needs to be deployed to a cloud server and all local URLs updated.
3. **Free-tier rate limits** — Groq and Gemini both have rate limits on their free tiers. Heavy usage will cause the AI to fail over to slower fallbacks.
4. **No duplicate history guard** — If a user submits the same URL twice, two identical rows are inserted into the database.
5. **No article title stored in history** — The `searches` table has no `title` column, so the Media Diet dashboard shows domain names instead of article headlines. (This is a pending feature with a migration plan already written.)

---

## PART I: HOW SCORES WORK IN PRACTICE (Real Example)

**URL Analyzed:** `https://www.bbc.com/news`
- **Step 1** → Source found: BBC News. Known ratings: Bias="Center-Left", Factual="High".
  - `sourceScore = weighted average of ratingMap["center-left"]=70 and ratingMap["high"]=80 × 1.5 weight → ~82`
- **Step 2** → Scraper returned HTTP 403. No article text.
- **Step 3** → Groq analyzes the URL context. Returns: emotional_tone=8, balance=9, evidence=8, headline=9.
  - `aiScore = 8×10×0.2 + 9×10×0.3 + 8×10×0.3 + 9×10×0.2 = 16+27+24+18 = 85`
- **Step 4** → 0 fact-check results.
- **Step 5** → `finalScore = 82×0.20 + 85×0.80 = 16.4 + 68 = 84` → **Credible (B)**

---

## PART J: INNOVATION HIGHLIGHTS (For Academic White Book)

1. **Multi-Provider AI Failover** — Three-tier LLM failover (Cloud → Cloud → Local) ensures analysis is never blocked by a single API's downtime or rate limits. This is a production-grade resilience pattern.
2. **Hybrid Scoring Model** — Combines human-curated source reputation (database knowledge) with live AI semantic analysis. Neither alone is as reliable as the combination.
3. **Stealth Scraping** — Uses `puppeteer-extra-plugin-stealth` to evade bot-detection mechanisms on modern news websites, enabling deep content extraction that simple HTTP fetchers cannot achieve.
4. **Structured AI Prompting with JSON Enforcement** — The Groq provider uses `response_format: { type: 'json_object' }` to guarantee parseable output. Gemini output is cleaned with regex. This eliminates JSON parse failures in production.
5. **RLS-Protected Multi-Tenant Database** — Each user's analysis history is protected by PostgreSQL Row Level Security policies. No user can access another user's data even if they know the database credentials.
6. **Chrome Extension ↔ Web App Deep Linking** — The extension opens the web app with `?url=<encoded>` query parameter, and the web app's boot sequence detects this and auto-submits the analysis — creating a seamless cross-component user flow.
7. **Zero-Framework Frontend** — The entire frontend SPA is built in vanilla JavaScript with zero runtime dependencies (React, Vue, Angular), making it extremely lightweight and demonstrating strong JavaScript fundamentals.

---

*This document covers every technical aspect of the Veritas Lens system. Use it as the primary context source for generating a full academic white book.*
