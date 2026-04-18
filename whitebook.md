# VERITAS LENS — Final Year Project White Book
### AI-Powered Media Credibility Analysis Platform

---

## Table of Contents
1. Project Abstract
2. Introduction & Problem Statement
3. Objectives
4. Technology Stack
5. System Architecture
6. UML Diagrams
   - 6.1 Block Diagram
   - 6.2 System Diagram
   - 6.3 Class Diagram
   - 6.4 Object Diagram
   - 6.5 Activity Diagram
7. Database Design
8. Module Descriptions
9. Results & Screenshots *(Add manually)*
10. Conclusion & Future Work
11. References

---

## 1. Project Abstract

Veritas Lens is an AI-powered media credibility analysis platform designed to combat the growing threat of misinformation on the internet. The system analyzes news articles and web URLs in real-time, assigning a credibility score between 0 and 100 using a multi-layered verification engine that combines a curated source reputation database, large language model (LLM) inference, web scraping, and Google Fact-Check API integration.

The platform consists of three tightly integrated components: a Node.js/Express REST API backend, a Vite-powered Single Page Application (SPA) dashboard, and a Google Chrome Extension for inline, on-page assessment.

---

## 2. Introduction & Problem Statement

The proliferation of digital media has made it increasingly difficult for ordinary readers to distinguish credible, fact-based journalism from misinformation, propaganda, and fabricated content. Traditional manual fact-checking is too slow and does not scale to the volume of news consumed daily.

Veritas Lens addresses this problem by automating the credibility assessment pipeline, delivering results in seconds, and presenting them in an intuitive, visual interface — both as a standalone web dashboard and as a Chrome browser extension embedded directly into the user's browsing experience.

---

## 3. Objectives

- Build a real-time news credibility scoring engine combining AI analysis and source reputation databases.
- Implement a multi-provider LLM failover system (Groq → Gemini → Ollama) to ensure uninterrupted analysis despite API rate limits.
- Develop a Chrome Extension for inline credibility assessments without leaving the current news page.
- Provide a personalized Media Diet Dashboard showing a logged-in user's historical reading patterns, bias spectrum, and topic breakdown.
- Implement industry-standard input validation and error handling across all components.

---

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Backend Runtime | Node.js v20+ |
| Backend Framework | Express.js v5 |
| Database | PostgreSQL via Supabase (Cloud) |
| Authentication | Supabase Auth (JWT-based) |
| AI Provider 1 (Primary) | Groq API — llama-3.3-70b-versatile |
| AI Provider 2 (Fallback) | Google Gemini 2.5-Flash with Search Grounding |
| AI Provider 3 (Local) | Ollama — llama3 |
| Web Scraper | Puppeteer + puppeteer-extra-plugin-stealth |
| Input Validation | Zod (Schema-based) |
| Frontend Framework | Vite + Vanilla JavaScript |
| Browser Extension | Chrome Extension Manifest V3 |
| Fact-Check API | Google Fact Check Tools API |

---

## 5. System Architecture

Veritas Lens follows a **3-tier client-server architecture**:

```
┌─────────────────────────────────────────────────────────┐
│                   CLIENT LAYER                          │
│  ┌────────────────────┐   ┌──────────────────────────┐  │
│  │  Vite SPA Frontend │   │  Chrome Extension Popup  │  │
│  │  (localhost:5173)  │   │  (popup.html + popup.js) │  │
│  └────────────────────┘   └──────────────────────────┘  │
└─────────────────────│─────────────────────│───────────┘
                      │  HTTP REST API      │
┌─────────────────────▼─────────────────────▼───────────┐
│               APPLICATION LAYER (Backend)               │
│           Node.js Express Server (port 8000)            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
│  │Puppeteer │ │ Groq LLM │ │  Gemini  │ │FactCheck  │  │
│  │ Scraper  │ │  (Groq)  │ │  (Google)│ │   API     │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘  │
└──────────────────────────────│────────────────────────┘
                               │ Supabase Client
┌──────────────────────────────▼────────────────────────┐
│                    DATA LAYER                           │
│        Supabase (PostgreSQL + Auth + RLS)               │
│          Table: searches (user history)                 │
└───────────────────────────────────────────────────────┘
```

---

## 6. UML Diagrams

### 6.1 Block Diagram

```mermaid
block-beta
  columns 3
  User["👤 User"]
  space
  Chrome["🌐 Chrome Extension"]

  space space space

  Frontend["🖥️ Vite SPA\nDashboard"]
  space
  Backend["⚙️ Express.js\nBackend API\n:8000"]

  space space space

  Groq["🤖 Groq LLM\n(Primary AI)"]
  Gemini["🔍 Gemini AI\n(Fallback)"]
  DB["🗄️ Supabase\nPostgreSQL"]

  User --> Frontend
  User --> Chrome
  Frontend --> Backend
  Chrome --> Backend
  Backend --> Groq
  Backend --> Gemini
  Backend --> DB
```

### 6.2 System Diagram

```mermaid
graph TD
    A[User opens News URL] --> B{Chrome Extension OR Web Dashboard}
    B -->|Extension| C[popup.js sends POST /api/analyze]
    B -->|Dashboard| D[main.js sends POST /api/analyze]
    C --> E[Express.js Backend]
    D --> E
    E --> F[Zod Schema Validates Input URL]
    F -->|Invalid| G[Return 400 Bad Request]
    F -->|Valid| H[Step 1: Source DB Lookup]
    H --> I[Step 2: Puppeteer Scrapes Article]
    I --> J[Step 3: AI Analysis - Groq Primary]
    J -->|Fails/Rate Limit| K[Fallback: Gemini 2.5-Flash]
    K -->|Fails| L[Fallback: Ollama Local]
    J --> M[Step 4: Google Fact-Check API]
    K --> M
    L --> M
    M --> N[Step 5: Compute Credibility Score\nSource DB 20% + AI 80%]
    N --> O[Save to Supabase if logged in]
    O --> P[Return JSON Response]
    P --> Q[Frontend Renders Score + Breakdown]
```

### 6.3 Class Diagram

```mermaid
classDiagram
    class VeritasBackend {
        +String port
        +express app
        +supabase client
        +Groq groqClient
        +GoogleGenerativeAI genAI
        +Browser browserInstance
        +analyzeUrl(url, saveToHistory)
        +saveSearchHistory(url, domain, score, label, user_id, bias_rating, category)
        +lookupSource(domain)
        +scrapeArticle(url)
        +analyzeWithAI(content, url)
        +computeCredibilityScore(sourceData, aiAnalysis)
        +checkFactCheck(query)
    }

    class CredibilityScore {
        +int score
        +String label
        +String grade
        +ScoreBreakdown breakdown
    }

    class ScoreBreakdown {
        +int sourceScore
        +int aiScore
        +String weights
    }

    class AIAnalysis {
        +Object emotional_tone
        +Object balance_fairness
        +Object evidence_quality
        +Object headline_accuracy
        +String bias_political
        +String topic_category
        +String summary
    }

    class SourceInfo {
        +String domain
        +String name
        +int bias_score
        +int credibility_score
        +String country
        +String category
    }

    class SearchHistory {
        +UUID id
        +UUID user_id
        +String url
        +String domain
        +int score
        +String label
        +String bias_rating
        +String category
        +DateTime analyzed_at
    }

    class ChromeExtension {
        +String currentUrl
        +analyzeCurrentTab()
        +displayResult(data)
        +openDashboard()
    }

    class FrontendSPA {
        +Object state
        +analyzeUrl(url)
        +fetchMediaDiet()
        +handleUrlSubmit(event)
        +handleAuthSubmit(event)
        +renderDashboard()
        +renderScoreGauge(score)
    }

    VeritasBackend --> CredibilityScore : returns
    VeritasBackend --> AIAnalysis : generates
    VeritasBackend --> SourceInfo : lookups
    VeritasBackend --> SearchHistory : persists
    CredibilityScore --> ScoreBreakdown : contains
    ChromeExtension --> VeritasBackend : calls POST /api/analyze
    FrontendSPA --> VeritasBackend : calls POST /api/analyze
    FrontendSPA --> VeritasBackend : calls GET /api/user/diet
```

### 6.4 Object Diagram
*(Snapshot of a real runtime analysis of bbc.com)*

```mermaid
classDiagram
    class score_bbc {
        score = 84
        label = "Credible"
        grade = "B"
    }

    class breakdown_bbc {
        sourceScore = 82
        aiScore = 85
        weights = "Source 20% + AI 80%"
    }

    class aiAnalysis_bbc {
        emotional_tone.score = 8
        balance_fairness.score = 9
        evidence_quality.score = 8
        headline_accuracy.score = 9
        bias_political = "Center-Left"
        topic_category = "World"
        summary = "Factual reporting with balanced sourcing"
    }

    class source_bbc {
        domain = "bbc.com"
        name = "BBC News"
        credibility_score = 82
        bias_score = 30
        country = "UK"
    }

    class history_entry_bbc {
        id = "uuid-xxx"
        user_id = "uuid-yyy"
        url = "https://bbc.com/news"
        domain = "bbc.com"
        score = 84
        label = "Credible"
        bias_rating = "Center-Left"
        category = "World"
        analyzed_at = "2026-04-18T13:29:48Z"
    }

    score_bbc --> breakdown_bbc
    score_bbc --> aiAnalysis_bbc
    score_bbc --> source_bbc
    history_entry_bbc --> score_bbc
```

### 6.5 Activity Diagram

```mermaid
flowchart TD
    Start([User Submits URL]) --> V1{Client-Side\nURL Valid?}
    V1 -->|No| E1[Show Validation Error]
    V1 -->|Yes| V2{Zod Schema\nValid on Backend?}
    V2 -->|No| E2[Return 400 JSON Error]
    V2 -->|Yes| A1[Check Source Database]
    A1 --> A2{Source Found?}
    A2 -->|Yes| A3[Load Source Reputation Score]
    A2 -->|No| A4[Mark as Unknown Source]
    A3 --> A5[Scrape Article via Puppeteer]
    A4 --> A5
    A5 --> A6{Scrape\nSuccessful?}
    A6 -->|No 403/401| A7[Use URL Context Only for AI]
    A6 -->|Yes| A8[Extract Article Text]
    A7 --> A9[Call Groq LLM]
    A8 --> A9
    A9 --> A10{Groq\nSucceeded?}
    A10 -->|No| A11[Call Gemini 2.5-Flash]
    A10 -->|Yes| A13
    A11 --> A12{Gemini\nSucceeded?}
    A12 -->|No| A12b[Call Ollama Local]
    A12 -->|Yes| A13[Parse AI JSON Response]
    A12b --> A13
    A13 --> A14[Call Google Fact-Check API]
    A14 --> A15[Compute Final Score\nSource 20% + AI 80%]
    A15 --> A16{User\nLogged in?}
    A16 -->|Yes| A17[Save to Supabase History]
    A16 -->|No| A18[Skip History Save]
    A17 --> A19[Return JSON to Client]
    A18 --> A19
    A19 --> End([Render Score Dashboard])
```

---

## 7. Database Design

```sql
CREATE TABLE public.searches (
    id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    url          TEXT NOT NULL,
    domain       TEXT NOT NULL,
    score        INTEGER NOT NULL,
    label        TEXT NOT NULL,
    bias_rating  TEXT,
    category     TEXT,
    analyzed_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Row Level Security Policies:**
- Users can only read their own history rows (`auth.uid() = user_id`)
- Backend (Anon Key) can insert new rows freely
- Public can read for trending computations

---

## 8. Module Descriptions

### 8.1 Backend — `server.js`
The core of the system. It orchestrates 5 sequential steps for every analysis request:
1. **Source DB Lookup** — Checks Supabase first, falls back to a 130-entry local JSON file.
2. **Puppeteer Scraper** — Launches a headless Chromium browser with stealth settings to extract article text.
3. **AI Analysis** — Sends structured prompts to Groq/Gemini/Ollama and expects a strict JSON output with 4 scored dimensions: emotional tone, balance/fairness, evidence quality, headline accuracy.
4. **Fact-Check API** — Queries Google's fact-check database for cross-referenced verdicts.
5. **Score Computation** — Weights AI score at 80% and Source DB score at 20% to compute the final credibility rating.

### 8.2 Chrome Extension
The extension reads the active browser tab's URL and sends it to the local backend (`localhost:8000`). Results are displayed in a compact popup showing the overall score with a color-coded visual indicator, a source match status, and AI verdict status.

### 8.3 Frontend SPA (Vite)
A single-page application managing state via a central `state` object and rendering via HTML template literals. Key features include URL analysis, user authentication (sign-up/login), a Media Diet Dashboard with trending charts, and a bias spectrum visualizer.

---

## 9. Results & Screenshots
*(Please add screenshots manually here: the score dashboard, Chrome extension popup, Media Diet dashboard, and the bias spectrum chart.)*

---

## 10. Conclusion & Future Work

Veritas Lens successfully demonstrates the viability of automated, AI-powered media credibility assessment at a fast and user-friendly scale. By combining source reputation databases with LLM-based qualitative analysis and fact-checking APIs, it delivers multi-dimensional credibility insight in under 30 seconds per article.

**Future Work:**
- Deploy backend to a cloud server (Render/Oracle Cloud) and update Chrome Extension to point to the live URL.
- Add `title` column to the database to store article headlines in Media Diet history.
- Implement proxy rotation to bypass anti-scraping protections on major news websites.
- Add YouTube video transcript analysis for video fact-checking.
- Publish the Chrome Extension to the Chrome Web Store.

---

## 11. References

1. OpenAI, "GPT-4 Technical Report," *arXiv*, 2023.
2. Google DeepMind, "Gemini: A Family of Highly Capable Multimodal Models," 2023.
3. Groq Inc., "GroqCloud API Documentation," https://console.groq.com/docs
4. Supabase, "Supabase Documentation," https://supabase.com/docs
5. Puppeteer Team, "Puppeteer Documentation," https://pptr.dev
6. Google, "Fact Check Tools API," https://developers.google.com/fact-check/tools/api
7. S. Vosoughi, D. Roy, S. Aral, "The spread of true and false news online," *Science*, vol. 359, pp. 1146–1151, 2018.

---
*This document is a living reference. Update it as the project evolves.*
