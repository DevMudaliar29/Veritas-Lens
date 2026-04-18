import './style.css';
import { createClient } from '@supabase/supabase-js';

// ============================
// CONFIG
// ============================
const API_BASE = 'http://127.0.0.1:8000';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ndtvmrhyfkhuimxcwvqo.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ============================
// STATE
// ============================
let state = {
  view: 'idle',       // 'idle' | 'loading' | 'results' | 'error' | 'dashboard'
  domain: '',
  result: null,
  error: null,
  loadingStep: 0,
  session: null,
  user: null,
  showAuthModal: false,
  authMode: 'login',  // 'login' | 'signup'
  authError: null,
  dietData: null,
};

const LOADING_STEPS = [
  { icon: '🗄️', text: 'Checking source database...' },
  { icon: '📄', text: 'Scraping article content...' },
  { icon: '🤖', text: 'Connecting to AI Engines...' },
  { icon: '🌐', text: 'Verifying with Fact-Check API...' },
  { icon: '📊', text: 'Computing credibility score...' },
];




// ============================
// HELPERS
// ============================
function getValueClass(value) {
  if (typeof value !== 'string') return '';
  const v = value.toLowerCase();
  const highTerms = ['high', 'very high', 'excellent', 'a+', 'a', 'center', 'least biased', 'pro-science'];
  const mixedTerms = ['mixed', 'moderate', 'medium', 'mostly factual', 'b', 'center-left', 'center-right'];
  const lowTerms = ['low', 'very low', 'poor', 'f', 'd', 'questionable', 'conspiracy', 'pseudoscience', 'extreme'];
  if (highTerms.some(t => v.includes(t))) return 'metric__value--high';
  if (mixedTerms.some(t => v.includes(t))) return 'metric__value--mixed';
  if (lowTerms.some(t => v.includes(t))) return 'metric__value--low';
  return '';
}
function prettifyKey(key) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
function getScoreColor(score) {
  if (score >= 80) return 'var(--success)';
  if (score >= 60) return '#4ade80';
  if (score >= 45) return 'var(--warning)';
  if (score >= 25) return '#fb923c';
  return 'var(--danger)';
}
function getScoreGradient(score) {
  if (score >= 80) return 'linear-gradient(135deg, #34d399, #06b6d4)';
  if (score >= 60) return 'linear-gradient(135deg, #4ade80, #34d399)';
  if (score >= 45) return 'linear-gradient(135deg, #fbbf24, #f59e0b)';
  if (score >= 25) return 'linear-gradient(135deg, #fb923c, #f87171)';
  return 'linear-gradient(135deg, #f87171, #ef4444)';
}
function getVerdictClass(verdict) {
  if (!verdict) return '';
  const v = verdict.toLowerCase();
  if (v.includes('verified') || v.includes('true')) return 'verdict--verified';
  if (v.includes('likely')) return 'verdict--likely';
  if (v.includes('unverified')) return 'verdict--unverified';
  if (v.includes('misleading') || v.includes('false')) return 'verdict--false';
  return '';
}
function getVerdictIcon(verdict) {
  if (!verdict) return '❓';
  const v = verdict.toLowerCase();
  if (v.includes('verified') || v.includes('true')) return '✅';
  if (v.includes('likely')) return '🟢';
  if (v.includes('unverified')) return '🟡';
  if (v.includes('misleading')) return '🟠';
  if (v.includes('false')) return '❌';
  return '❓';
}
function getFactCheckRatingClass(rating) {
  if (!rating) return '';
  const r = rating.toLowerCase();
  if (r.includes('true') || r.includes('correct') || r.includes('accurate')) return 'factcheck--true';
  if (r.includes('false') || r.includes('wrong') || r.includes('incorrect') || r.includes('fake')) return 'factcheck--false';
  if (r.includes('mislead') || r.includes('partial') || r.includes('mixed') || r.includes('half')) return 'factcheck--mixed';
  return 'factcheck--unrated';
}
function getOverallVerdictStyle(verdict) {
  const styles = {
    'Credible': { bg: 'rgba(52,211,153,0.12)', border: 'rgba(52,211,153,0.4)', color: '#34d399', icon: '✅' },
    'Likely Credible': { bg: 'rgba(74,222,128,0.12)', border: 'rgba(74,222,128,0.4)', color: '#4ade80', icon: '🟢' },
    'Unverified': { bg: 'rgba(251,191,36,0.12)', border: 'rgba(251,191,36,0.4)', color: '#fbbf24', icon: '🟡' },
    'Suspicious': { bg: 'rgba(251,146,60,0.12)', border: 'rgba(251,146,60,0.4)', color: '#fb923c', icon: '🟠' },
    'Likely Fake': { bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.4)', color: '#f87171', icon: '🚨' },
  };
  return styles[verdict] || styles['Unverified'];
}

const SKIP_FIELDS = new Set(['id', 'created_at', 'updated_at', 'domain', 'url', 'source_url']);

// ============================
// API
// ============================
async function analyzeUrl(url) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.session) headers['Authorization'] = `Bearer ${state.session.access_token}`;

  const response = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ url }),
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `Server error (${response.status})`);
  }
  return response.json();
}

async function fetchMediaDiet() {
  const headers = { 'Content-Type': 'application/json' };
  if (state.session) headers['Authorization'] = `Bearer ${state.session.access_token}`;

  const response = await fetch(`${API_BASE}/api/user/diet`, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to fetch media diet (${response.status})`);
  }
  return response.json();
}






function renderHeader() {
  const isDashboard = state.view === 'dashboard';

  return `
    <header class="header">
      <div class="header__brand" id="brand-logo" style="cursor:pointer">
        <div class="header__logo"></div>
        <div class="header__title">Veritas Lens</div>
      </div>
      <div class="header__controls" style="display:flex; align-items:center; gap:0.5rem;">
        ${state.user ? `
            <span class="user-email" style="margin-right: 1rem; color: var(--text-secondary); font-size: 0.9rem;">${state.user.email}</span>
            ${isDashboard ? `
              <button class="header-btn" id="btn-home" style="padding: 0.4rem 1.2rem; border-radius: 20px; border: 1px solid rgba(255,255,255,0.15); background: rgba(255,255,255,0.05); color: white; cursor: pointer; font-size: 0.85rem; backdrop-filter: blur(8px); transition: all 0.2s; font-weight: 500;" onmouseover="this.style.background='rgba(255,255,255,0.1)'" onmouseout="this.style.background='rgba(255,255,255,0.05)'">⬅ Back Home</button>
            ` : `
              <button class="header-btn" id="btn-dashboard" style="padding: 0.4rem 1.2rem; border-radius: 20px; border: 1px solid rgba(255,255,255,0.15); background: rgba(255,255,255,0.05); color: white; cursor: pointer; font-size: 0.85rem; backdrop-filter: blur(8px); transition: all 0.2s; font-weight: 500;" onmouseover="this.style.background='rgba(255,255,255,0.1)'" onmouseout="this.style.background='rgba(255,255,255,0.05)'">Dashboard</button>
            `}
            <button class="header-btn" id="btn-logout" style="padding: 0.4rem 1.2rem; border-radius: 20px; border: 1px solid transparent; background: transparent; color: rgba(255,255,255,0.6); cursor: pointer; font-size: 0.85rem; transition: all 0.2s; font-weight: 500;" onmouseover="this.style.color='white'" onmouseout="this.style.color='rgba(255,255,255,0.6)'">Log out</button>
        ` : `
            <button class="header-btn" id="btn-auth-open" style="padding: 0.5rem 1.5rem; border-radius: 20px; border: none; background: var(--primary-gradient); color: white; cursor: pointer; font-size: 0.9rem; font-weight: 600; box-shadow: 0 4px 15px rgba(0,0,0,0.3); transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">Sign in</button>
        `}
      </div>
    </header>
  `;
}

function renderHero() {
  if (state.view === 'dashboard') return renderDashboard();

  const isCompact = state.view === 'results' || state.view === 'loading';
  return `
    <main class="hero ${isCompact ? 'hero--compact' : ''}" id="hero">
      ${state.view === 'idle' ? `
        <div class="hero__eyebrow">
          <span>🛡️</span> AI-Powered Media Credibility Intelligence
        </div>
        <h1 class="hero__title">Verify Any Source<br/>In Seconds</h1>
        <p class="hero__subtitle">
          Paste a URL. Our AI will analyze credibility, detect bias, verify key claims — and fact-check against the live internet.
        </p>
      ` : ''}
      ${renderInputArea()}
      ${renderContent()}
    </main>
  `;
}


function renderInputArea() {
  const isLoading = state.view === 'loading';
  return `
      <div class="search" id="search-section">
        <form class="search__form" id="analyze-form">
          <div class="search__icon">🌐</div>
          <input 
            type="url" 
            class="search__input" 
            id="url-input" 
            placeholder="Paste any news article URL..." 
            autocomplete="off"
            spellcheck="false"
            required
            ${isLoading ? 'disabled' : ''}
          />
          <button type="submit" class="search__btn" id="analyze-btn" ${isLoading ? 'disabled' : ''}>
            ${isLoading ? '⏳ Analyzing...' : '🔎 Analyze'}
          </button>
        </form>
        ${state.view === 'idle' ? `
          <p class="search__hint">
            Try: <kbd>https://www.bbc.com/news</kbd> or <kbd>https://timesofindia.indiatimes.com</kbd>
          </p>
        ` : ''}
      </div>
    `;
}

function renderContent() {
  switch (state.view) {
    case 'loading': return renderLoading();
    case 'results': return renderResults();
    case 'error': return renderError();
    default: return '';
  }
}

function renderLoading() {
  const steps = LOADING_STEPS;
  return `
    <div class="loader" id="loader">
      <div class="loader__ring"></div>
      <div class="loading-steps">
        ${steps.map((step, i) => `
          <div class="loading-step ${i < state.loadingStep ? 'loading-step--done' : ''} ${i === state.loadingStep ? 'loading-step--active' : ''}">
            <span class="loading-step__icon">${i < state.loadingStep ? '✓' : step.icon}</span>
            <span class="loading-step__text">${step.text}</span>
          </div>
        `).join('')}
      </div>
      <span class="loader__domain">${state.domain || 'Processing...'}</span>
    </div>
  `;
}

function renderResults() {
  const { result } = state;
  if (!result) return '';
  return renderFullResult(result);
}

function renderFullResult(result) {
  const hasAI = result.aiAnalysis !== null && result.aiAnalysis !== undefined;
  const hasSource = result.sourceInfo !== null;
  const score = result.credibilityScore;
  const article = result.article;
  const ai = result.aiAnalysis;
  const isQuotaError = ai && ai.ai_quota_error;
  const info = result.sourceInfo || {};
  const factChecks = result.factChecks || [];

  const name = info.name || info.source_name || info.title || result.domain || 'Unknown Source';
  const description = info.description || info.notes || info.about || '';
  const metrics = [];
  if (hasSource) {
    for (const [key, value] of Object.entries(info)) {
      if (SKIP_FIELDS.has(key)) continue;
      if (['name', 'source_name', 'title', 'description', 'notes', 'about'].includes(key)) continue;
      if (value === null || value === undefined || value === '') continue;
      metrics.push({ key, label: prettifyKey(key), value: String(value) });
    }
  }

  return `
    <div class="results" id="results">
      <!-- AI Quota Error Banner -->
      ${isQuotaError ? `
        <div class="verdict-banner" style="background: rgba(248,113,113,0.12); border-color: rgba(248,113,113,0.4); color: #f87171">
          <span class="verdict-banner__icon">⏳</span>
          <div>
            <div class="verdict-banner__title">Google AI Rate Limit Reached</div>
            <div class="verdict-banner__headline">The Gemini API free-tier limit (20 requests/min) was exceeded. AI analysis has been temporarily disabled. The credibility score below is based on our database only.</div>
          </div>
        </div>
      ` : ''}

      <!-- Credibility Score Gauge -->
      ${renderScoreGauge(score)}

      <!-- Article Info (URL mode) -->
      ${article ? renderArticleInfo(article, result.domain) : ''}

      <!-- Source Database Info -->
      ${hasSource ? renderSourceCard(name, result.domain, metrics, description) : renderUnknownSource(result.domain || 'Unknown')}

      <!-- Official Fact Checks -->
      ${factChecks.length > 0 ? renderFactChecks(factChecks) : ''}

      <!-- AI Analysis Scores -->
      ${ai ? renderAIAnalysis(ai) : ''}

      <!-- Key Claims -->
      ${ai && ai.key_claims && ai.key_claims.length > 0 ? renderClaimsCheck(ai.key_claims) : ''}

      <!-- New Search -->
      <div class="results__actions">
        <button class="btn-secondary" id="btn-new-search">🔍 New Search</button>
      </div>
    </div>
  `;
}


function renderScoreGauge(score) {
  if (!score) return '';
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (score.score / 100) * circumference;
  const color = getScoreColor(score.score);

  return `
    <div class="score-gauge" id="score-gauge">
      <div class="score-gauge__visual">
        <svg class="score-gauge__svg" viewBox="0 0 120 120">
          <circle class="score-gauge__track" cx="60" cy="60" r="54" />
          <circle class="score-gauge__fill" cx="60" cy="60" r="54"
            style="stroke: ${color}; stroke-dasharray: ${circumference}; stroke-dashoffset: ${offset};"
          />
        </svg>
        <div class="score-gauge__value">
          <span class="score-gauge__number" style="color: ${color}">${score.score}</span>
          <span class="score-gauge__max">/100</span>
        </div>
      </div>
      <div class="score-gauge__info">
        <div class="score-gauge__label" style="background: ${getScoreGradient(score.score)}">
          ${score.label}
        </div>
        <div class="score-gauge__breakdown">
          ${score.breakdown.sourceScore !== null ? `<span>Source DB: ${score.breakdown.sourceScore}</span>` : ''}
          ${score.breakdown.aiScore !== null ? `<span>AI Analysis: ${score.breakdown.aiScore}</span>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderArticleInfo(article, domain) {
  if (!article || (!article.title && !article.author)) return '';
  return `
    <div class="article-info" id="article-info">
      <div class="article-info__header">
        <div class="article-info__favicon">
          <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=32" alt="" onerror="this.style.display='none'" />
        </div>
        <div>
          <div class="article-info__domain">${domain}</div>
          ${article.title ? `<div class="article-info__title">${article.title}</div>` : ''}
        </div>
      </div>
      <div class="article-info__meta">
        ${article.author ? `<span class="article-info__tag">✍️ ${article.author}</span>` : ''}
        ${article.publishDate ? `<span class="article-info__tag">📅 ${new Date(article.publishDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span>` : ''}
        ${article.wordCount ? `<span class="article-info__tag">📝 ${article.wordCount.toLocaleString()} words</span>` : ''}
      </div>
    </div>
  `;
}


function renderSourceCard(name, domain, metrics, description) {
  return `
    <div class="source-card" id="source-card">
      <div class="source-card__header">
        <span class="source-card__status source-card__status--found">✅ Source Found in Database</span>
      </div>
      <div class="source-card__body">
        <div class="source-card__domain-header">
          <div class="source-card__domain-icon">
            <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=32" alt="" onerror="this.textContent='🏢'" />
          </div>
          <div>
            <div class="source-card__name">${name}</div>
            <div class="source-card__domain">${domain}</div>
          </div>
        </div>
        ${metrics.length > 0 ? `
          <div class="source-card__metrics">
            ${metrics.map(m => `
              <div class="metric">
                <div class="metric__label">${m.label}</div>
                <div class="metric__value ${getValueClass(m.value)}">${m.value}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${description ? `
          <div class="source-card__description">
            <div class="source-card__description-title">About This Source</div>
            ${description}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderUnknownSource(domain) {
  return `
    <div class="source-card" id="source-card">
      <div class="source-card__header">
        <span class="source-card__status source-card__status--unknown">❓ Source Not in Database</span>
      </div>
      <div class="source-card__body">
        <p class="source-card__unknown-text">
          <strong>${domain}</strong> is not yet rated in our source database. The credibility score is based entirely on AI content analysis.
        </p>
      </div>
    </div>
  `;
}

function renderFactChecks(factChecks) {
  if (!factChecks || factChecks.length === 0) return '';
  return `
    <div class="fact-checks" id="fact-checks">
      <div class="fact-checks__header">
        <span class="fact-checks__icon">🏛️</span>
        <span class="fact-checks__title">Official Fact-Checks Found</span>
        <span class="fact-checks__badge">${factChecks.length} result${factChecks.length > 1 ? 's' : ''}</span>
      </div>
      <div class="fact-checks__list">
        ${factChecks.map(fc => {
          const ratingClass = fc.review ? getFactCheckRatingClass(fc.review.rating) : 'factcheck--unrated';
          return `
          <div class="factcheck-item ${ratingClass}">
            <div class="factcheck-item__claim">"${fc.claim}"</div>
            ${fc.review ? `
              <div class="factcheck-item__meta">
                <span class="factcheck-item__publisher">${fc.review.publisher}</span>
                <span class="factcheck-item__rating">${fc.review.rating}</span>
              </div>
              ${fc.review.url ? `<a class="factcheck-item__link" href="${fc.review.url}" target="_blank" rel="noopener">View Fact-Check →</a>` : ''}
            ` : ''}
          </div>
        `}).join('')}
      </div>
    </div>
  `;
}

function renderAIAnalysis(ai) {
  if (!ai) return '';
  if (ai.failover) {
    return `
      <div class="ai-analysis" id="ai-analysis">
        <div class="ai-analysis__header">
          <span class="ai-analysis__icon">🤖</span>
          <span class="ai-analysis__title">Partial AI Analysis</span>
          <span class="ai-analysis__badge" style="background:var(--warning)">Formatting Error</span>
        </div>
        <div class="ai-analysis__summary">
          <p>${ai.summary}</p>
          <pre style="background:rgba(255,255,255,0.05); padding:1rem; border-radius:0.5rem; margin-top:1rem; white-space:pre-wrap; font-family:monospace; font-size:0.9rem; overflow-x:auto;">${ai.raw_output}</pre>
        </div>
      </div>
    `;
  }

  const scores = [
    { label: 'Objectivity', data: ai.emotional_tone, desc: 'Higher = more neutral writing' },
    { label: 'Balance & Fairness', data: ai.balance_fairness, desc: 'Higher = multiple perspectives' },
    { label: 'Evidence Quality', data: ai.evidence_quality, desc: 'Higher = well-sourced content' },
    { label: 'Headline Accuracy', data: ai.headline_accuracy, desc: 'Higher = headline matches article' },
  ];

  return `
    <div class="ai-analysis" id="ai-analysis">
      <div class="ai-analysis__header">
        <span class="ai-analysis__icon">🤖</span>
        <span class="ai-analysis__title">AI Article Analysis</span>
        <span class="ai-analysis__badge">Gemini + Google Search</span>
      </div>
      <div class="ai-analysis__scores">
        ${scores.filter(s => s.data).map(s => {
          const pct = (s.data.score / 10) * 100;
          const color = pct >= 70 ? 'var(--success)' : pct >= 45 ? 'var(--warning)' : 'var(--danger)';
          return `
            <div class="ai-score">
              <div class="ai-score__header">
                <span class="ai-score__label">${s.label}</span>
                <span class="ai-score__value" style="color: ${color}">${s.data.score}/10</span>
              </div>
              <div class="ai-score__bar">
                <div class="ai-score__bar-fill" style="width: ${pct}%; background: ${color};"></div>
              </div>
              <p class="ai-score__assessment">${s.data.assessment}</p>
            </div>
          `;
        }).join('')}
      </div>
      ${ai.summary ? `
        <div class="ai-analysis__summary">
          <div class="ai-analysis__summary-title">📋 AI Summary</div>
          <p>${ai.summary}</p>
        </div>
      ` : ''}
      ${ai.positive_indicators && ai.positive_indicators.length > 0 ? `
        <div class="ai-analysis__flags ai-analysis__flags--positive">
          <div class="ai-analysis__flags-title">✅ Positive Indicators</div>
          <ul>${ai.positive_indicators.map(f => `<li>${f}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${ai.red_flags && ai.red_flags.length > 0 ? `
        <div class="ai-analysis__flags ai-analysis__flags--negative">
          <div class="ai-analysis__flags-title">🚩 Red Flags</div>
          <ul>${ai.red_flags.map(f => `<li>${f}</li>`).join('')}</ul>
        </div>
      ` : ''}
    </div>
  `;
}

function renderClaimsCheck(claims) {
  if (!claims || claims.length === 0) return '';
  return `
    <div class="claims-check" id="claims-check">
      <div class="claims-check__header">
        <span class="claims-check__icon">🔎</span>
        <span class="claims-check__title">Key Claims Analysis</span>
      </div>
      <div class="claims-check__list">
        ${claims.map(claim => `
          <div class="claim-item ${getVerdictClass(claim.verdict)}">
            <div class="claim-item__verdict">
              <span class="claim-item__verdict-icon">${getVerdictIcon(claim.verdict)}</span>
              <span class="claim-item__verdict-text">${claim.verdict}</span>
            </div>
            <div class="claim-item__claim">"${claim.claim}"</div>
            <div class="claim-item__explanation">${claim.explanation}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderError() {
  return `
    <div class="results" id="results">
      <div class="error-card-wrapper">
        <div class="error-card">
          <div class="error-card__icon">💥</div>
          <div class="error-card__title">Something went wrong</div>
          <p class="error-card__message">${state.error || 'Could not reach the analysis server. Make sure the backend is running on port 8000.'}</p>
        </div>
        <div class="results__actions" style="margin-top: 1.5rem;">
          <button class="btn-secondary" id="btn-new-search">🔄 Try Again</button>
        </div>
      </div>
    </div>
  `;
}

function renderFooter() {
  return `
    <footer class="footer">
      Veritas Lens &mdash; AI-Powered Media Credibility Intelligence &middot; Built with transparency in mind
    </footer>
  `;
}

function renderAuthModal() {
  if (!state.showAuthModal) return '';
  return `
    <div class="modal-overlay" id="auth-modal-overlay">
      <div class="auth-modal">
        <button class="auth-modal__close" id="auth-modal-close">✕</button>
        <h2 class="auth-modal__title">${state.authMode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
        ${state.authError ? `<div class="auth-error mb-4">${state.authError}</div>` : ''}
        <form class="auth-form" id="auth-form">
          <div class="auth-form__group">
            <label class="auth-form__label">Email Address</label>
            <input type="email" id="auth-email" class="auth-form__input" placeholder="you@example.com" required />
          </div>
          <div class="auth-form__group">
            <label class="auth-form__label">Password</label>
            <input type="password" id="auth-password" class="auth-form__input" placeholder="••••••••" required minlength="6" />
          </div>
          <button type="submit" class="auth-form__btn">
            ${state.authMode === 'login' ? 'Log In' : 'Sign Up'}
          </button>
        </form>
        <div class="auth-form__switch">
          ${state.authMode === 'login' 
            ? `Don't have an account? <a id="auth-switch-signup">Sign up</a>` 
            : `Already have an account? <a id="auth-switch-login">Log in</a>`}
        </div>
      </div>
    </div>
  `;
}

function renderDashboard() {
  if (!state.dietData) {
    return `<div class="dashboard"><div class="dashboard__header">Loading dashboard...</div></div>`;
  }
  
  const { history, averageScore, biasSpectrum, topicBreakdown = {}, trendLine = [] } = state.dietData;
  const color = averageScore !== null ? getScoreColor(averageScore) : 'var(--text-muted)';

  // Calculate top sources
  const sourceMap = {};
  history.forEach(h => {
    sourceMap[h.domain] = (sourceMap[h.domain] || 0) + 1;
  });
  const topSources = Object.entries(sourceMap)
    .sort((a,b) => b[1] - a[1])
    .slice(0, 5);

  
  const topicColors = {
    'Politics': '#3b82f6',
    'Technology': '#8b5cf6',
    'Health': '#10b981',
    'Business': '#f59e0b',
    'Science': '#0ea5e9',
    'World': '#ef4444',
    'Entertainment': '#ec4899',
    'Other': '#64748b'
  };

  return `
    <div class="dashboard" id="dashboard">
      <div class="dashboard__header">
        <h1 class="dashboard__title">Your Media Diet</h1>
        <p class="dashboard__subtitle">Track your news intake and credibility over time.</p>
      </div>
      
      <div class="dashboard__grid" style="grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));">
        <!-- Trust Score -->
        <div class="dashboard__card">
          <div class="dashboard__card-title">Average Trust Score</div>
          <div class="score-display">
            <div class="score-display__number" style="color: ${color}">${averageScore !== null ? averageScore : '--'}</div>
            <div class="score-display__label">Global Credibility</div>
            ${averageScore !== null ? `
              <div class="score-gauge__label" style="background: ${getScoreGradient(averageScore)}; margin: 0.5rem auto 0; font-size: 0.75rem;">
                ${averageScore >= 80 ? 'Excellent' : averageScore >= 60 ? 'Good' : averageScore >= 40 ? 'Mixed' : 'Poor'}
              </div>
            ` : `<p class="text-sm text-gray-500">Analyze some articles to see your score.</p>`}
          </div>
        </div>
        
        <!-- Bias Spectrum -->
        <div class="dashboard__card">
          <div class="dashboard__card-title">Bias Spectrum</div>
          <div class="spectrum">
            <div class="spectrum__segment spectrum__segment--left" style="width: ${biasSpectrum.left}%" title="Left">${biasSpectrum.left >= 10 ? biasSpectrum.left + '%' : ''}</div>
            <div class="spectrum__segment spectrum__segment--center" style="width: ${biasSpectrum.center}%" title="Center">${biasSpectrum.center >= 10 ? biasSpectrum.center + '%' : ''}</div>
            <div class="spectrum__segment spectrum__segment--right" style="width: ${biasSpectrum.right}%" title="Right">${biasSpectrum.right >= 10 ? biasSpectrum.right + '%' : ''}</div>
            <div class="spectrum__segment spectrum__segment--none" style="width: ${biasSpectrum.none}%" title="Least Biased">${biasSpectrum.none >= 10 ? biasSpectrum.none + '%' : ''}</div>
          </div>
          <div class="spectrum-labels" style="display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--text-muted); margin-top: 0.5rem;">
            <span>Left</span>
            <span>Center</span>
            <span>Right</span>
            <span>Unbiased</span>
          </div>
          <p style="margin-top: 1rem; font-size: 0.85rem; color: var(--text-secondary); text-align: center;">
            Based on your last ${history.length} articles.
          </p>
        </div>

        <!-- Top Sources Card -->
        <div class="dashboard__card">
          <div class="dashboard__card-title">Top Sources</div>
          <div style="display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1rem;">
            ${topSources.length > 0 ? topSources.map(([domain, count]) => `
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                  <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=32" style="width: 16px; height: 16px; border-radius: 2px;" onerror="this.src='🌐'" />
                  <span style="font-size: 0.9rem; color: var(--text-primary);">${domain}</span>
                </div>
                <span style="font-size: 0.75rem; color: var(--text-muted); background: rgba(255,255,255,0.05); padding: 0.1rem 0.5rem; border-radius: 10px;">${count}</span>
              </div>
            `).join('') : '<p style="text-align: center; color: var(--text-muted);">No source data yet.</p>'}
          </div>
        </div>

        
        <!-- News Topics -->
        <div class="dashboard__card" style="grid-column: 1 / -1;">
           <div class="dashboard__card-title">Topics You Read</div>
           ${Object.keys(topicBreakdown).length > 0 ? `
             <div style="display: flex; height: 24px; border-radius: 12px; overflow: hidden; margin-top: 1rem;">
               ${Object.entries(topicBreakdown).map(([cat, pct]) => `
                 <div style="width: ${pct}%; background: ${topicColors[cat] || '#888'}; display:flex; align-items:center; justify-content:center; color:white; font-size:10px; font-weight:bold; white-space:nowrap;" title="${cat}: ${pct}%">${pct >= 10 ? pct+'%' : ''}</div>
               `).join('')}
             </div>
             <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; margin-top: 1rem;">
               ${Object.entries(topicBreakdown).map(([cat, pct]) => `
                 <div style="display:flex; align-items:center; gap:0.25rem; font-size:0.85rem;">
                    <div style="width:10px; height:10px; border-radius:50%; background: ${topicColors[cat] || '#888'};"></div>
                    <span style="color:var(--text-secondary)">${cat} (${pct}%)</span>
                 </div>
               `).join('')}
             </div>
           ` : `<p style="color: var(--text-muted); text-align: center;">No topics detected yet.</p>`}
        </div>
        
        <!-- Credibility Trend Line -->
        ${trendLine.length > 1 ? `
        <div class="dashboard__card" style="grid-column: 1 / -1; min-height: 150px;">
           <div class="dashboard__card-title">Recent Credibility Trend</div>
           <div style="display: flex; align-items: flex-end; gap: 4px; height: 100px; padding-top: 20px; border-bottom: 2px solid var(--border);">
              ${trendLine.map((sc, i) => `
                <div style="flex: 1; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; position:relative; group">
                   <div style="font-size: 10px; color: ${getScoreColor(sc)}; margin-bottom: 4px; font-weight: 600;">${sc}</div>
                   <div style="width: 100%; max-width: 30px; background: ${getScoreColor(sc)}; height: ${sc}%; border-radius: 4px 4px 0 0; opacity: 0.8; transition: opacity 0.2s;"></div>
                </div>
              `).join('')}
           </div>
           <div style="text-align:center; font-size: 0.8rem; color: var(--text-muted); margin-top: 0.5rem;">Oldest ➔ Newest</div>
        </div>
        ` : ''}
      </div>

      <div class="dashboard__card">
        <div class="dashboard__card-title">Recent Analyses</div>
        ${history.length > 0 ? `
          <div class="history-list">
            ${history.slice(0, 20).map(h => `
              <div class="history-item" style="cursor: default;">
                <div style="display:flex; flex-direction:column; gap:0.25rem;">
                  <div class="history-item__domain" style="display:flex; align-items:center; gap:0.5rem; word-break: break-all;">
                    <img src="https://www.google.com/s2/favicons?domain=${h.domain}&sz=16" onerror="this.style.display='none'" style="width:16px; height:16px; border-radius:3px; flex-shrink:0;" />
                    <span style="font-weight: 600; font-size: 0.95rem;">${h.domain}</span>
                  </div>
                  <div class="history-item__date" style="font-size: 0.8rem; color: var(--text-muted)">${new Date(h.analyzed_at).toLocaleString()}</div>
                </div>
                <div class="history-item__right" style="display:flex; align-items:center; gap: 0.5rem; flex-wrap:wrap; justify-content:flex-end;">
                  ${h.category ? `<div class="history-item__badge" style="background: ${topicColors[h.category] || '#888'}; color: white; border: none;">${h.category}</div>` : ''}
                  ${h.bias_rating ? `<div class="history-item__badge" style="background: rgba(255,255,255,0.05); color: var(--text-secondary);">${h.bias_rating}</div>` : ''}
                  <div class="history-item__badge" style="background: rgba(255,255,255,0.1); font-weight: bold;">${h.label}</div>
                  <div class="history-item__score" style="color: ${getScoreColor(h.score)}; font-size: 1.1rem; font-weight: bold; margin-left: 0.5rem;">${h.score}</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <p style="color: var(--text-muted); text-align: center; padding: 2rem;">No history yet. Start analyzing URLs!</p>
        `}
      </div>
    </div>
  `;
}

// ============================
// APP RENDER & EVENTS
// ============================
function render() {
  const app = document.querySelector('#app');
  app.innerHTML = `
    ${renderHeader()}
    ${renderHero()}
    ${renderFooter()}
    ${renderAuthModal()}
  `;
  bindEvents();
}

function bindEvents() {
  // Brand logo
  const brandLogo = document.getElementById('brand-logo');
  if (brandLogo) brandLogo.addEventListener('click', handleNewSearch);

  // Auth Buttons
  const authOpenBtn = document.getElementById('btn-auth-open');
  const logoutBtn = document.getElementById('btn-logout');
  const dashboardBtn = document.getElementById('btn-dashboard');
  const homeBtn = document.getElementById('btn-home');
  
  if (authOpenBtn) authOpenBtn.addEventListener('click', () => { state.showAuthModal = true; state.authError = null; render(); });
  if (logoutBtn) logoutBtn.addEventListener('click', async () => { await supabase.auth.signOut(); });
  if (dashboardBtn) dashboardBtn.addEventListener('click', async () => { 
    state.view = 'dashboard'; 
    state.dietData = await fetchMediaDiet();
    render(); 
  });
  if (homeBtn) homeBtn.addEventListener('click', handleNewSearch);

  // Auth Modal
  const modalOverlay = document.getElementById('auth-modal-overlay');
  const modalClose = document.getElementById('auth-modal-close');
  const authForm = document.getElementById('auth-form');
  const switchSignup = document.getElementById('auth-switch-signup');
  const switchLogin = document.getElementById('auth-switch-login');

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) { state.showAuthModal = false; render(); }});
  }
  if (modalClose) modalClose.addEventListener('click', () => { state.showAuthModal = false; render(); });
  if (switchSignup) switchSignup.addEventListener('click', () => { state.authMode = 'signup'; state.authError = null; render(); });
  if (switchLogin) switchLogin.addEventListener('click', () => { state.authMode = 'login'; state.authError = null; render(); });
  if (authForm) authForm.addEventListener('submit', handleAuthSubmit);

  // Mode switcher
  const modeUrl = document.getElementById('mode-url');
  const modeImage = document.getElementById('mode-image');
  if (modeUrl) modeUrl.addEventListener('click', () => { state.mode = 'url'; state.view = 'idle'; state.imageFile = null; state.imagePreview = null; render(); });
  if (modeImage) modeImage.addEventListener('click', () => { state.mode = 'image'; state.view = 'idle'; render(); });

  // URL form
  const form = document.getElementById('analyze-form');
  if (form) form.addEventListener('submit', handleUrlSubmit);

  // Image upload
  const selectBtn = document.getElementById('image-select-btn');
  const fileInput = document.getElementById('image-file-input');
  const dropZone = document.getElementById('image-drop-zone');
  const removeBtn = document.getElementById('remove-image');
  const analyzeImageBtn = document.getElementById('analyze-image-btn');

  if (selectBtn) selectBtn.addEventListener('click', () => fileInput && fileInput.click());
  if (fileInput) fileInput.addEventListener('change', (e) => handleImageFileSelect(e.target.files[0]));
  if (removeBtn) removeBtn.addEventListener('click', () => { state.imageFile = null; state.imagePreview = null; render(); });
  if (analyzeImageBtn) analyzeImageBtn.addEventListener('click', handleImageSubmit);

  // Drag and drop
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('image-drop-zone--dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('image-drop-zone--dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('image-drop-zone--dragover');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) handleImageFileSelect(file);
    });
    dropZone.addEventListener('click', (e) => {
      if (!state.imagePreview && fileInput && e.target !== removeBtn) fileInput.click();
    });
  }

  const newSearchBtn = document.getElementById('btn-new-search');
  if (newSearchBtn) newSearchBtn.addEventListener('click', handleNewSearch);
}

function handleImageFileSelect(file) {
  if (!file) return;
  state.imageFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    state.imagePreview = e.target.result;
    render();
  };
  reader.readAsDataURL(file);
}

let loadingInterval = null;

async function handleUrlSubmit(event) {
  event.preventDefault();
  const input = document.getElementById('url-input');
  const url = input.value.trim();
  if (!url) return;

  try { 
    const parsed = new URL(url); 
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Invalid protocol');
    state.domain = parsed.hostname; 
  } catch { 
    alert("Please enter a valid URL ending in http:// or https://");
    return;
  }

  state.view = 'loading';
  state.result = null;
  state.error = null;
  state.loadingStep = 0;
  render();

  loadingInterval = setInterval(() => {
    if (state.loadingStep < LOADING_STEPS.length - 1) { state.loadingStep++; render(); }
  }, 2500);

  try {
    const result = await analyzeUrl(url);
    clearInterval(loadingInterval);
    loadingInterval = null;
    state.view = 'results';
    state.result = result;
  } catch (err) {
    clearInterval(loadingInterval);
    loadingInterval = null;
    state.view = 'error';
    state.error = err.message;
  }

  render();
  setTimeout(() => {
    const gauge = document.querySelector('.score-gauge__fill');
    if (gauge) gauge.classList.add('score-gauge__fill--animated');
  }, 100);
}

async function handleImageSubmit() {
  if (!state.imageFile && !state.imagePreview) return;

  state.domain = 'Image Analysis';
  state.view = 'loading';
  state.result = null;
  state.error = null;
  state.loadingStep = 0;
  render();

  loadingInterval = setInterval(() => {
    if (state.loadingStep < IMAGE_LOADING_STEPS.length - 1) { state.loadingStep++; render(); }
  }, 2000);

  try {
    const result = await analyzeImage(state.imagePreview);
    clearInterval(loadingInterval);
    loadingInterval = null;
    state.view = 'results';
    state.result = result;
  } catch (err) {
    clearInterval(loadingInterval);
    loadingInterval = null;
    state.view = 'error';
    state.error = err.message;
  }

  render();
  setTimeout(() => {
    const gauge = document.querySelector('.score-gauge__fill');
    if (gauge) gauge.classList.add('score-gauge__fill--animated');
  }, 100);
}

function handleNewSearch() {
  state.view = 'idle';
  state.result = null;
  state.error = null;
  state.domain = '';
  state.loadingStep = 0;
  render();
  setTimeout(() => {
    const input = document.getElementById('url-input');
    if (input) input.focus();
  }, 100);
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    const input = document.getElementById('url-input');
    if (input) input.focus();
  }
});

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('auth-email').value;
  const password = document.getElementById('auth-password').value;
  
  state.authError = null;
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    state.authError = "Please enter a valid email address.";
    render();
    return;
  }
  
  if (!password || password.length < 6) {
    state.authError = "Password must be at least 6 characters long.";
    render();
    return;
  }
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.innerText = 'Please wait...';

  try {
    let error;
    if (state.authMode === 'login') {
      const resp = await supabase.auth.signInWithPassword({ email, password });
      error = resp.error;
    } else {
      const resp = await supabase.auth.signUp({ email, password });
      error = resp.error;
    }

    if (error) throw error;
    
    state.showAuthModal = false;
    // state update is handled by onAuthStateChange listener
  } catch (err) {
    state.authError = err.message;
    render();
  }
}

// ============================
// BOOT
// ============================
async function boot() {
  
  // Set up Supabase auth listener
  supabase.auth.onAuthStateChange((event, session) => {
    state.session = session;
    state.user = session?.user || null;
    if (state.view === 'dashboard' && !state.user) {
      state.view = 'idle'; // Kick out of dashboard if signed out
    }
    render();
  });

  const { data: { session } } = await supabase.auth.getSession();
  state.session = session;
  state.user = session?.user || null;
  
  // Check for deep-linked URL (e.g. from Chrome extension)
  const params = new URLSearchParams(window.location.search);
  const deepUrl = params.get('url');

  if (deepUrl) {
    state.mode = 'url';
    render();
    
    // Auto-fill and submit
    setTimeout(() => {
      const input = document.getElementById('url-input');
      const form = document.getElementById('analyze-form');
      if (input && form) {
        input.value = deepUrl;
        // Simulate form submission event
        form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        
        // Clean up the URL bar without reloading the page
        window.history.replaceState({}, document.title, '/');
      }
    }, 100);
  } else {
    render();
  }
}
boot();
