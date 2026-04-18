// ============================================
// VERITAS LENS — Full Stack Backend v2.0
// Features: Source DB, AI Analysis (Gemini + Google Search),
//           Google Fact-Check API, Image/OCR Analysis,
//           Search History, Trending Endpoint
// ============================================

// 1. Import Packages
const express = require('express');
const cors = require('cors');

const { createClient } = require('@supabase/supabase-js');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fetch = require('node-fetch');
const fs = require('fs');
const Groq = require('groq-sdk');
const { z } = require('zod');
puppeteer.use(StealthPlugin());
require('dotenv').config();


// 2. Setup Express App
const app = express();
const port = 8000;


// 3. Configure Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));

// 4. Initialize Clients
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const geminiKey = process.env.GEMINI_API_KEY;
const factCheckApiKey = process.env.GOOGLE_FACTCHECK_API_KEY;
let genAI = null;
let geminiModel = null;

let browserInstance = null;

let geminiFallbackModel = null;

if (geminiKey) {
  genAI = new GoogleGenerativeAI(geminiKey);
  // Primary model WITH Google Search grounding (DEEP ANALYSIS)
  geminiModel = genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    tools: [{ googleSearch: {} }]
  });
  // Fallback model (highly resilient limits, no search plugin)
  geminiFallbackModel = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash'
  });
  console.log('✅ Gemini AI initialized with Google Search grounding (Primary: 2.5-Flash, Fallback: 1.5-Flash)');
} else {
  console.warn('⚠️  No GEMINI_API_KEY found. AI analysis will be disabled.');
}

// 4.1 Initialize Groq
const groqKey = process.env.GROQ_API_KEY;
let groqClient = null;
if (groqKey) {
  groqClient = new Groq({ apiKey: groqKey });
  console.log('✅ Groq AI initialized (Model: llama-3.3-70b-versatile)');
}

// 4.2 Ollama Config
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3';


// Load local sources fallback JSON
let localSources = [];
try {
  const jsonPath = 'C:\\Users\\Dev\\.gemini\\antigravity\\brain\\d53387b4-8bf5-4e61-a4bf-88417d0e53e8\\large_sources_dataset.json';
  localSources = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`✅ Loaded ${localSources.length} local source records as fallback.`);
} catch (e) {
  console.warn('⚠️  Local sources file not found. DB-only mode.');
}

console.log('✅ Connected to Supabase.');

// ============================================
// HELPER: LOOKUP SOURCE IN DB + FALLBACK
// ============================================
async function lookupSource(domain) {
  // Try Supabase first
  try {
    const { data, error } = await supabase
      .from('sources')
      .select('*')
      .eq('domain', domain)
      .single();
    if (!error && data) return data;
    if (error && error.code !== 'PGRST116') throw error;
  } catch (e) {
    console.warn('  ⚠ Supabase lookup failed, using local fallback:', e.message);
  }
  // Local JSON fallback
  return localSources.find(s => domain.includes(s.domain)) || null;
}

// ============================================
// HELPER: SAVE SEARCH HISTORY
// ============================================
async function saveSearchHistory(url, domain, score, label, user_id = null, bias_rating = null, category = null) {
  try {
    const payload = { url, domain, score, label };
    if (user_id) payload.user_id = user_id;
    if (bias_rating) payload.bias_rating = bias_rating;
    if (category) payload.category = category;
    await supabase.from('searches').insert([payload]);
  } catch (e) {
    // Silently fail if table doesn't exist yet
  }
}


// ============================================
// ARTICLE SCRAPER (Puppeteer + Stealth)
// ============================================
async function scrapeArticle(url) {
  if (!browserInstance) {
    return { success: false, error: 'Browser not initialized.' };
  }

  let page;
  try {
    page = await browserInstance.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (['image', 'stylesheet', 'font', 'media'].includes(req.resourceType())) {
        req.abort();
      } else {
        req.continue();
      }
    });

    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    if (!response || !response.ok()) {
      const status = response ? response.status() : 'Unknown';
      throw new Error(`HTTP ${status} - Could not load page.`);
    }

    const html = await page.content();
    const $ = cheerio.load(html);
    $('script, style, nav, footer, header, aside, .ad, .advertisement, .sidebar, .comments, .social-share, iframe, noscript').remove();

    const title =
      $('meta[property="og:title"]').attr('content') ||
      $('meta[name="title"]').attr('content') ||
      $('title').text() || '';

    const description =
      $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') || '';

    let author =
      $('meta[name="author"]').attr('content') ||
      $('meta[property="article:author"]').attr('content') ||
      $('[rel="author"]').first().text() ||
      $('[class*="author"]').first().text() || '';
    author = author.trim();
    if (author.length > 50) author = author.substring(0, 47) + '...';

    const publishDate =
      $('meta[property="article:published_time"]').attr('content') ||
      $('meta[name="publish-date"]').attr('content') ||
      $('time[datetime]').first().attr('datetime') || '';

    const image =
      $('meta[property="og:image"]').attr('content') ||
      $('meta[name="twitter:image"]').attr('content') || '';

    let articleText = '';
    const articleEl = $('article');
    if (articleEl.length > 0) {
      articleText = articleEl.find('p').map((_, el) => $(el).text().trim()).get().join('\n\n');
    }
    if (!articleText || articleText.length < 100) {
      const mainEl = $('main, [role="main"], .content, .article-body, .story-body, #content');
      if (mainEl.length > 0) {
        articleText = mainEl.find('p').map((_, el) => $(el).text().trim()).get().join('\n\n');
      }
    }
    if (!articleText || articleText.length < 100) {
      articleText = $('p').map((_, el) => $(el).text().trim()).get()
        .filter(t => t.length > 30)
        .join('\n\n');
    }
    if (articleText.length > 5000) articleText = articleText.slice(0, 5000) + '...';

    await page.close();

    return {
      success: true,
      title: title.trim(),
      description: description.trim(),
      author: author.trim(),
      publishDate: publishDate.trim(),
      image: image.trim(),
      text: articleText.trim(),
      wordCount: articleText.split(/\s+/).filter(Boolean).length,
    };
  } catch (err) {
    if (page && !page.isClosed()) await page.close().catch(() => {});
    return { success: false, error: err.message };
  }
}

// ============================================
// GOOGLE FACT-CHECK API
// ============================================
async function checkFactCheckApi(query) {
  if (!factCheckApiKey || !query) return [];
  try {
    const encoded = encodeURIComponent(query.slice(0, 200));
    const apiUrl = `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encoded}&key=${factCheckApiKey}&languageCode=en`;
    const resp = await fetch(apiUrl, { timeout: 6000 });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!data.claims || data.claims.length === 0) return [];
    return data.claims.slice(0, 3).map(c => ({
      claim: c.text,
      claimant: c.claimant || 'Unknown',
      claimDate: c.claimDate || null,
      review: c.claimReview?.[0] ? {
        publisher: c.claimReview[0].publisher?.name || 'Unknown',
        title: c.claimReview[0].title || '',
        url: c.claimReview[0].url || '',
        rating: c.claimReview[0].textualRating || 'Unrated',
      } : null,
    }));
  } catch (e) {
    console.warn('  ⚠ Fact-Check API error:', e.message);
    return [];
  }
}

// ============================================
// AI ARTICLE ANALYSIS (Multi-Provider: Groq -> Gemini -> Ollama)
// ============================================

const ANALYSIS_PROMPT_TEMPLATE = (articleText, title, domain, sourceContext) => `
You are a media credibility analyst. Analyze the following news article and provide a deeply researched assessment.
Verify if the claims in this article match reputable source reporting.

${sourceContext}

Article Title: "${title || 'Unknown'}"
Article Text:
---
${articleText}
---

Respond ONLY in valid JSON with this exact structure (no markdown, no code fences):
{
  "topic_category": "Politics"|"Technology"|"Health"|"Business"|"Science"|"World"|"Entertainment"|"Other",
  "emotional_tone": { "score": <1-10 scale where 10 is highly objective/neutral, 1 is highly emotional/sensational>, "assessment": "<one sentence>" },
  "balance_fairness": { "score": <1-10>, "assessment": "<one sentence>" },
  "evidence_quality": { "score": <1-10>, "assessment": "<one sentence>" },
  "headline_accuracy": { "score": <1-10>, "assessment": "<one sentence>" },
  "key_claims": [{ "claim": "<claim>", "verdict": "Verified"|"Likely True"|"Unverified"|"Misleading"|"False", "explanation": "<one sentence>" }],
  "summary": "<2-3 sentence overall assessment>",
  "red_flags": ["<concern>"],
  "positive_indicators": ["<good practice>"]
}
Limit key_claims to 3, red_flags to 3, positive_indicators to 3.`;

async function analyzeWithAI(articleText, title, domain, sourceInfo) {
  if (!articleText) return null;

  const sourceContext = sourceInfo
    ? `The source "${domain}" has these known ratings: Bias=${sourceInfo.bias}, Factual Reporting=${sourceInfo.factual_reporting}.`
    : `The source "${domain}" is not in our credibility database.`;

  const prompt = ANALYSIS_PROMPT_TEMPLATE(articleText, title, domain, sourceContext);

  // --- PROVIDER 1: GROQ (Fastest, Free Tier) ---
  if (groqClient) {
    try {
      console.log('  → Calling Groq (llama-3.3-70b-versatile)...');
      const chatCompletion = await groqClient.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: 'llama-3.3-70b-versatile',
        response_format: { type: 'json_object' }
      });
      return JSON.parse(chatCompletion.choices[0].message.content);
    } catch (err) {
      console.warn(`  ⚠ Groq analysis failed: ${err.message}. Falling back to Gemini...`);
    }
  }

  // --- PROVIDER 2: GEMINI (Deep Analysis / Search) ---
  if (geminiModel) {
    const activeModel = geminiModel;
    try {
      console.log(`  → Calling Gemini (${activeModel.model})...`);
      const result = await activeModel.generateContent(prompt);
      const responseText = result.response.text();
      let cleaned = responseText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
    } catch (err) {
      console.warn(`  ⚠ Gemini analysis failed: ${err.message}. ${err.message.includes('429') ? '(Rate Limit)' : ''}`);
    }
  }

  // --- PROVIDER 3: OLLAMA (Local, Guaranteed) ---
  try {
    console.log(`  → Calling Ollama (Local: ${OLLAMA_MODEL})...`);
    const resp = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: prompt + "\n\nResponse must be valid JSON only.",
        stream: false,
        format: 'json'
      }),
      timeout: 30000
    });
    if (resp.ok) {
      const data = await resp.json();
      return JSON.parse(data.response);
    }
  } catch (err) {
    console.warn(`  ⚠ Ollama analysis failed: ${err.message}`);
  }

  return null;
}


// ============================================
// CREDIBILITY SCORE CALCULATOR
// ============================================
function computeCredibilityScore(sourceInfo, aiAnalysis) {
  let sourceScore = 50;
  let aiScore = 50;
  let hasSource = false;
  let hasAI = false;

  if (sourceInfo) {
    hasSource = true;
    let points = 0;
    let factors = 0;

    const ratingMap = {
      'very high': 95, 'high': 80, 'mostly factual': 70,
      'excellent': 95, 'a+': 95, 'a': 90,
      'mixed': 50, 'moderate': 55, 'medium': 50, 'b': 70,
      'low': 25, 'very low': 10, 'poor': 15,
      'questionable': 15, 'conspiracy': 5, 'pseudoscience': 5,
      'f': 5, 'd': 20,
      'pro-science': 90, 'least biased': 85,
      'left-center': 70, 'right-center': 70,
      'center-left': 70, 'center-right': 70,
      'center': 85,
      'left': 55, 'right': 55,
      'extreme left': 25, 'extreme right': 25, 'far left': 25, 'far right': 25,
    };

    for (const [key, value] of Object.entries(sourceInfo)) {
      if (!value || typeof value !== 'string') continue;
      const v = value.toLowerCase().trim();
      if (key.includes('factual') || key.includes('credibility') || key.includes('accuracy')) {
        const score = ratingMap[v];
        if (score !== undefined) { points += score * 1.5; factors += 1.5; }
      } else if (key.includes('bias')) {
        const score = ratingMap[v];
        if (score !== undefined) { points += score; factors += 1; }
      } else {
        const score = ratingMap[v];
        if (score !== undefined) { points += score; factors += 1; }
      }
    }
    if (factors > 0) sourceScore = Math.round(points / factors);
  }

  if (aiAnalysis && aiAnalysis.emotional_tone && !aiAnalysis.ai_quota_error) {
    hasAI = true;
    const emotionScore = (aiAnalysis.emotional_tone?.score || 5) * 10;
    const balanceScore = (aiAnalysis.balance_fairness?.score || 5) * 10;
    const evidenceScore = (aiAnalysis.evidence_quality?.score || 5) * 10;
    const headlineScore = (aiAnalysis.headline_accuracy?.score || 5) * 10;
    aiScore = Math.round(emotionScore * 0.2 + balanceScore * 0.3 + evidenceScore * 0.3 + headlineScore * 0.2);
  }

  let finalScore;
  if (hasSource && hasAI) finalScore = Math.round(sourceScore * 0.20 + aiScore * 0.80);
  else if (hasSource) finalScore = sourceScore;
  else if (hasAI) finalScore = aiScore;
  else finalScore = 50;

  finalScore = Math.max(0, Math.min(100, finalScore));

  let label, grade;
  if (!hasSource && !hasAI) {
    label = 'Unknown Data';
    grade = '?';
  } else if (finalScore >= 85) { 
    label = 'Highly Credible'; grade = 'A'; 
  } else if (finalScore >= 70) { 
    label = 'Credible'; grade = 'B'; 
  } else if (finalScore >= 45) { 
    label = 'Mixed Reliability'; grade = 'C'; 
  } else if (finalScore >= 25) { 
    label = 'Low Credibility'; grade = 'D'; 
  } else { 
    label = 'Unreliable'; grade = 'F'; 
  }

  return {
    score: finalScore, label, grade,
    breakdown: {
      sourceScore: hasSource ? sourceScore : null,
      aiScore: hasAI ? aiScore : null,
      weights: hasSource && hasAI ? 'Source 20% + AI 80%' : hasSource ? 'Source only' : hasAI ? 'AI only' : 'Default',
    },
  };
}

// ============================================
// API ROUTES
// ============================================

app.get('/', (req, res) => {
  res.send('Veritas Lens Backend v2.0 is running! 🔍');
});

const analyzeSchema = z.object({
  url: z.string().url().refine(u => u.startsWith('http://') || u.startsWith('https://'), { message: "Must be a valid HTTP/HTTPS URL" })
});

// --- MAIN URL ANALYSIS ENDPOINT ---
app.post('/api/analyze', async (req, res) => {
  let url;
  try {
    const parsed = analyzeSchema.parse(req.body);
    url = parsed.url;
  } catch (e) {
    return res.status(400).json({ error: e.errors[0].message });
  }

  try {
    let user_id = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) user_id = user.id;
    }

    const domain = new URL(url).hostname.replace('www.', '');
    console.log(`\n📡 Analyzing: ${domain} (${url}) [User: ${user_id ? 'Authenticated' : 'Anonymous'}]`);

    // Step 1: Source DB Lookup
    console.log('  → Step 1: Checking source database...');
    const sourceData = await lookupSource(domain);
    console.log(`  ${sourceData ? '✓' : '○'} Source ${sourceData ? 'found: ' + sourceData.name : 'not found in database'}`);

    // Step 2: Scrape Article
    console.log('  → Step 2: Scraping article...');
    const article = await scrapeArticle(url);
    console.log(`  ${article.success ? '✓' : '○'} Scraped: ${article.success ? article.wordCount + ' words' : article.error}`);

    // Step 3: AI Analysis
    let aiAnalysis = null;
    if (geminiModel) {
      console.log('  → Step 3: Running AI analysis...');
      const textToAnalyze = article.success ? article.text : `Analyze the article located precisely at this URL: ${url}`;
      aiAnalysis = await analyzeWithAI(textToAnalyze, article.title || domain, domain, sourceData);
      console.log(`  ${aiAnalysis ? '✓' : '○'} AI analysis ${aiAnalysis ? 'complete' : 'failed'}`);
    } else {
      console.log('  ○ Step 3: AI analysis skipped');
    }

    // Step 4: Google Fact-Check API
    console.log('  → Step 4: Checking Google Fact-Check API...');
    const factChecks = await checkFactCheckApi(article.title || domain);
    console.log(`  ${factChecks.length > 0 ? '✓' : '○'} Fact-checks: ${factChecks.length} result(s) found`);

    // Step 5: Compute Score
    console.log('  → Step 5: Computing credibility score...');
    const credibilityScore = computeCredibilityScore(sourceData, aiAnalysis);
    console.log(`  ✓ Score: ${credibilityScore.score}/100 (${credibilityScore.label})`);

    // Step 6: Save to History
    let bias_rating = null;
    if (sourceData && sourceData.bias) {
      bias_rating = sourceData.bias;
    }
    await saveSearchHistory(url, domain, credibilityScore.score, credibilityScore.label, user_id, bias_rating, aiAnalysis?.topic_category);

    const response = {
      status: sourceData ? 'Found' : 'Unknown',
      domain,
      sourceInfo: sourceData || null,
      credibilityScore,
      factChecks,
      article: article.success ? {
        title: article.title,
        description: article.description,
        author: article.author,
        publishDate: article.publishDate,
        image: article.image,
        wordCount: article.wordCount,
      } : null,
      aiAnalysis: aiAnalysis || null,
    };

    console.log('  ✅ Analysis complete!\n');
    res.json(response);
  } catch (err) {
    console.error('Error in /api/analyze:', err.message);
    res.status(400).json({ error: 'Invalid URL provided.' });
  }
});



// --- MEDIA DIET DASHBOARD ENDPOINT ---
app.get('/api/user/diet', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ') || authHeader.length < 20) {
    return res.status(401).json({ error: 'Unauthorized payload.' });
  }
  const token = authHeader.split(' ')[1];
  
  try {
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { data: history, error: historyErr } = await supabase
      .from('searches')
      .select('*')
      .eq('user_id', user.id)
      .order('analyzed_at', { ascending: false });

    if (historyErr) throw historyErr;

    if (!history || history.length === 0) {
      return res.json({ history: [], averageScore: null, biasSpectrum: { left: 0, center: 0, right: 0 }, topicBreakdown: {}, trendLine: [] });
    }

    const totalScore = history.reduce((sum, item) => sum + item.score, 0);
    const averageScore = Math.round(totalScore / history.length);

    let left = 0, center = 0, right = 0, none = 0, rated = 0;
    const topicCount = {};
    history.forEach(item => {
      // Bias counting
      if (item.bias_rating) {
        const b = item.bias_rating.toLowerCase();
        rated++;
        if (b === 'none' || b.includes('none')) none++;
        else if (b.includes('left') && !b.includes('center')) left++;
        else if (b.includes('right') && !b.includes('center')) right++;
        else center++;
      }
      
      // Topic Counting
      const cat = item.category || 'Other';
      topicCount[cat] = (topicCount[cat] || 0) + 1;
    });

    const biasSpectrum = {
      left: rated ? Math.round((left / rated) * 100) : 0,
      center: rated ? Math.round((center / rated) * 100) : 0,
      right: rated ? Math.round((right / rated) * 100) : 0,
      none: rated ? Math.round((none / rated) * 100) : 0,
    };


    // Calculate topic percentages
    const topicBreakdown = {};
    for (const [cat, count] of Object.entries(topicCount)) {
      topicBreakdown[cat] = Math.round((count / history.length) * 100);
    }

    // Recent trend line (chronological scores)
    const trendLine = history.slice(0, 10).reverse().map(h => h.score);

    res.json({ history, averageScore, biasSpectrum, topicBreakdown, trendLine });
  } catch (err) {
    console.error('Error fetching user diet:', err.message);
    res.status(500).json({ error: 'Failed to fetch media diet' });
  }
});

// ============================================
// START SERVER
// ============================================
app.listen(port, '127.0.0.1', async () => {
  console.log(`🚀 Server is running on http://localhost:${port}`);
  try {
    browserInstance = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    console.log('✅ Puppeteer Browser connected.');
  } catch (err) {
    console.error('❌ Failed to initialize Puppeteer:', err.message);
  }
});

// Graceful shutdown
['SIGINT', 'SIGTERM', 'SIGQUIT'].forEach(signal => {
  process.on(signal, async () => {
    if (browserInstance) {
      console.log('\nClosing Puppeteer browser...');
      await browserInstance.close();
    }
    process.exit();
  });
});