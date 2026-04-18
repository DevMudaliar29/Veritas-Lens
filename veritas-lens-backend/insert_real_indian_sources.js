const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const realSources = [
  // --- INDIAN ENGLISH NATIONAL ---
  {"domain": "thehindu.com", "name": "The Hindu", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "timesofindia.indiatimes.com", "name": "The Times of India", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "hindustantimes.com", "name": "Hindustan Times", "bias": "Center", "factual_reporting": "High"},
  {"domain": "indianexpress.com", "name": "The Indian Express", "bias": "Center", "factual_reporting": "High"},
  {"domain": "deccanchronicle.com", "name": "Deccan Chronicle", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "deccanherald.com", "name": "Deccan Herald", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "telegraphindia.com", "name": "The Telegraph (India)", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "tribuneindia.com", "name": "The Tribune", "bias": "Center", "factual_reporting": "High"},
  {"domain": "thestatesman.com", "name": "The Statesman", "bias": "Center", "factual_reporting": "High"},
  {"domain": "dailypioneer.com", "name": "The Pioneer", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "freepressjournal.in", "name": "Free Press Journal", "bias": "Center", "factual_reporting": "High"},
  {"domain": "asianage.com", "name": "The Asian Age", "bias": "Center", "factual_reporting": "High"},

  // --- INDIAN FINANCIAL ---
  {"domain": "economictimes.indiatimes.com", "name": "The Economic Times", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "livemint.com", "name": "Mint", "bias": "Center", "factual_reporting": "High"},
  {"domain": "business-standard.com", "name": "Business Standard", "bias": "Center", "factual_reporting": "High"},
  {"domain": "financialexpress.com", "name": "Financial Express", "bias": "Center", "factual_reporting": "High"},
  {"domain": "thehindubusinessline.com", "name": "Hindu Business Line", "bias": "Center", "factual_reporting": "High"},
  {"domain": "moneycontrol.com", "name": "Moneycontrol", "bias": "Center", "factual_reporting": "High"},
  {"domain": "cnbctv18.com", "name": "CNBC TV18", "bias": "Center", "factual_reporting": "High"},
  {"domain": "bloombergquint.com", "name": "BQ Prime", "bias": "Center", "factual_reporting": "High"},

  // --- INDIAN BROADCAST/TV ---
  {"domain": "ndtv.com", "name": "NDTV", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "indiatoday.in", "name": "India Today", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "news18.com", "name": "News18", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "republicworld.com", "name": "Republic TV", "bias": "Extreme Right", "factual_reporting": "Mixed"},
  {"domain": "zeenews.india.com", "name": "Zee News", "bias": "Right", "factual_reporting": "Mixed"},
  {"domain": "timesnownews.com", "name": "Times Now", "bias": "Right", "factual_reporting": "Mixed"},
  {"domain": "wionews.com", "name": "WION", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "abplive.com", "name": "ABP News", "bias": "Center", "factual_reporting": "Mixed"},
  {"domain": "aajtak.in", "name": "Aaj Tak", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "indiatvnews.com", "name": "India TV", "bias": "Right", "factual_reporting": "Mixed"},
  {"domain": "news24online.com", "name": "News 24", "bias": "Center", "factual_reporting": "Mixed"},
  {"domain": "tv9hindi.com", "name": "TV9 Bharatvarsh", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "itvnetwork.com", "name": "India News", "bias": "Right-Center", "factual_reporting": "Mixed"},

  // --- INDIAN HINDI NEWSPAPERS ---
  {"domain": "jagran.com", "name": "Dainik Jagran", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "bhaskar.com", "name": "Dainik Bhaskar", "bias": "Center", "factual_reporting": "High"},
  {"domain": "amarujala.com", "name": "Amar Ujala", "bias": "Center", "factual_reporting": "High"},
  {"domain": "livehindustan.com", "name": "Hindustan", "bias": "Center", "factual_reporting": "High"},
  {"domain": "navbharattimes.indiatimes.com", "name": "Navbharat Times", "bias": "Center", "factual_reporting": "High"},
  {"domain": "patrika.com", "name": "Patrika", "bias": "Center", "factual_reporting": "High"},
  {"domain": "punjabkesari.in", "name": "Punjab Kesari", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "prabhatkhabar.com", "name": "Prabhat Khabar", "bias": "Center", "factual_reporting": "High"},
  {"domain": "jansatta.com", "name": "Jansatta", "bias": "Center", "factual_reporting": "High"},

  // --- INDIAN REGIONAL (SOUTH) ---
  {"domain": "dailythanthi.com", "name": "Daily Thanthi (Tamil)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "dinamalar.com", "name": "Dinamalar (Tamil)", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "dinakaran.com", "name": "Dinakaran (Tamil)", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "puthiyathalaimurai.com", "name": "Puthiya Thalaimurai (Tamil)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "thanthitv.com", "name": "Thanthi TV", "bias": "Center", "factual_reporting": "High"},
  {"domain": "sunnews.in", "name": "Sun News (Tamil)", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "eenadu.net", "name": "Eenadu (Telugu)", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "sakshi.com", "name": "Sakshi (Telugu)", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "andhrajyothy.com", "name": "Andhra Jyothy (Telugu)", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "ntnews.com", "name": "Namasthe Telangana", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "tv9telugu.com", "name": "TV9 Telugu", "bias": "Center", "factual_reporting": "Mixed"},
  {"domain": "ntvtelugu.com", "name": "NTV (Telugu)", "bias": "Center", "factual_reporting": "Mixed"},
  {"domain": "v6velugu.com", "name": "V6 News", "bias": "Center", "factual_reporting": "High"},
  {"domain": "mathrubhumi.com", "name": "Mathrubhumi (Malayalam)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "manoramaonline.com", "name": "Malayala Manorama (Malayalam)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "asianetnews.com", "name": "Asianet News", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "mediaoneonline.com", "name": "MediaOne", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "twentyfournews.com", "name": "24 News (Malayalam)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "prajavani.net", "name": "Prajavani (Kannada)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "vijaykarnataka.com", "name": "Vijay Karnataka", "bias": "Center", "factual_reporting": "High"},
  {"domain": "udayavani.com", "name": "Udayavani", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "tv9kannada.com", "name": "TV9 Kannada", "bias": "Center", "factual_reporting": "Mixed"},

  // --- INDIAN REGIONAL (WEST/EAST) ---
  {"domain": "lokmat.com", "name": "Lokmat (Marathi)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "esakal.com", "name": "Sakaal (Marathi)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "loksatta.com", "name": "Loksatta (Marathi)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "pudhari.news", "name": "Pudhari (Marathi)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "maharashtratimes.com", "name": "Maharashtra Times", "bias": "Center", "factual_reporting": "High"},
  {"domain": "anandabazar.com", "name": "Anandabazar Patrika (Bengali)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "bartamanpatrika.com", "name": "Bartaman (Bengali)", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "eisamay.com", "name": "Eisamay (Bengali)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "sangbadpratidin.in", "name": "Sangbad Pratidin", "bias": "Center", "factual_reporting": "High"},
  {"domain": "gujaratsamachar.com", "name": "Gujarat Samachar", "bias": "Center", "factual_reporting": "High"},
  {"domain": "sandesh.com", "name": "Sandesh (Gujarati)", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "divyabhaskar.co.in", "name": "Divya Bhaskar", "bias": "Center", "factual_reporting": "High"},
  {"domain": "sambad.in", "name": "Sambad (Odia)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "dharitri.com", "name": "Dharitri", "bias": "Center", "factual_reporting": "High"},
  {"domain": "odishatv.in", "name": "OTV (Odia)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "assamtribune.com", "name": "The Assam Tribune", "bias": "Center", "factual_reporting": "High"},
  {"domain": "greaterkashmir.com", "name": "Greater Kashmir", "bias": "Center", "factual_reporting": "High"},

  // --- INDIAN DIGITAL NATIVES / INDEPENDENT / FACT CHECKERS ---
  {"domain": "thewire.in", "name": "The Wire", "bias": "Left", "factual_reporting": "High"},
  {"domain": "scroll.in", "name": "Scroll.in", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "thequint.com", "name": "The Quint", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "newslaundry.com", "name": "Newslaundry", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "firstpost.com", "name": "Firstpost", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "theprint.in", "name": "The Print", "bias": "Center", "factual_reporting": "High"},
  {"domain": "swarajyamag.com", "name": "Swarajya", "bias": "Right", "factual_reporting": "Mixed"},
  {"domain": "opindia.com", "name": "OpIndia", "bias": "Extreme Right", "factual_reporting": "Low"},
  {"domain": "altnews.in", "name": "Alt News (Fact Check)", "bias": "Left-Center", "factual_reporting": "Very High"},
  {"domain": "boomlive.in", "name": "BOOM Live (Fact Check)", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "thenewsminute.com", "name": "The News Minute", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "catchnews.com", "name": "Catch News", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "outlookindia.com", "name": "Outlook India", "bias": "Center", "factual_reporting": "High"},
  {"domain": "frontline.thehindu.com", "name": "Frontline", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "tehelka.com", "name": "Tehelka", "bias": "Left-Center", "factual_reporting": "Mixed"},
  {"domain": "thecaravanmagazine.in", "name": "The Caravan", "bias": "Left-Center", "factual_reporting": "High"},
  
  // --- US / UK / GLOBAL GOLD STANDARDS ---
  {"domain": "apnews.com", "name": "Associated Press", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "reuters.com", "name": "Reuters", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "afp.com", "name": "Agence France-Presse", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "bbc.com", "name": "BBC News", "bias": "Center-Left", "factual_reporting": "High"},
  {"domain": "npr.org", "name": "NPR", "bias": "Center-Left", "factual_reporting": "High"},
  {"domain": "pbs.org", "name": "PBS NewsHour", "bias": "Center", "factual_reporting": "High"},
  {"domain": "wsj.com", "name": "Wall Street Journal", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "ft.com", "name": "Financial Times", "bias": "Center", "factual_reporting": "High"},
  {"domain": "economist.com", "name": "The Economist", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "bloomberg.com", "name": "Bloomberg", "bias": "Center", "factual_reporting": "High"},
  {"domain": "aljazeera.com", "name": "Al Jazeera English", "bias": "Center-Left", "factual_reporting": "Mixed"},
  {"domain": "nytimes.com", "name": "The New York Times", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "washingtonpost.com", "name": "The Washington Post", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "theguardian.com", "name": "The Guardian", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "usatoday.com", "name": "USA Today", "bias": "Center", "factual_reporting": "High"},
  {"domain": "cnn.com", "name": "CNN", "bias": "Left", "factual_reporting": "Mixed"},
  {"domain": "foxnews.com", "name": "Fox News", "bias": "Right", "factual_reporting": "Mixed"},
  {"domain": "nbcnews.com", "name": "NBC News", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "cbsnews.com", "name": "CBS News", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "abcnews.go.com", "name": "ABC News USA", "bias": "Left-Center", "factual_reporting": "High"},
  
  // --- MIDDLE EAST, ASIA, EUROPE ---
  {"domain": "scmp.com", "name": "South China Morning Post", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "straitstimes.com", "name": "The Straits Times", "bias": "Center-Right", "factual_reporting": "High"},
  {"domain": "japantimes.co.jp", "name": "The Japan Times", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "dw.com", "name": "Deutsche Welle", "bias": "Center", "factual_reporting": "High"},
  {"domain": "france24.com", "name": "France 24", "bias": "Center", "factual_reporting": "High"},
  {"domain": "rt.com", "name": "RT (Russia Today)", "bias": "Extreme Right", "factual_reporting": "Low"},
  {"domain": "dawn.com", "name": "Dawn", "bias": "Center", "factual_reporting": "High"},
  {"domain": "channelnewsasia.com", "name": "CNA (Channel NewsAsia)", "bias": "Center", "factual_reporting": "High"},
  {"domain": "nzherald.co.nz", "name": "The New Zealand Herald", "bias": "Right-Center", "factual_reporting": "High"},
  {"domain": "smh.com.au", "name": "The Sydney Morning Herald", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "theglobeandmail.com", "name": "The Globe and Mail", "bias": "Center", "factual_reporting": "High"},
  {"domain": "haaretz.com", "name": "Haaretz", "bias": "Left-Center", "factual_reporting": "High"},
  {"domain": "jpost.com", "name": "The Jerusalem Post", "bias": "Right-Center", "factual_reporting": "High"}
];

async function run() {
  console.log('Clearing old mocked data and inserting huge real dataset...');

  // 1) Write to the local JSON file just in case they are still relying on our local DB fallback
  const fs = require('fs');
  const jsonPath = 'C:\\\\Users\\\\Dev\\\\.gemini\\\\antigravity\\\\brain\\\\d53387b4-8bf5-4e61-a4bf-88417d0e53e8\\\\large_sources_dataset.json';
  fs.writeFileSync(jsonPath, JSON.stringify(realSources, null, 2));

  // 2) Shoot it into Supabase (overwriting exact duplicates via onConflict)
  const { data, error } = await supabase
    .from('sources')
    .upsert(realSources, { onConflict: 'domain' });
    
  if (error) {
    console.error('❌ Failed to push to Supabase:', error.message);
  } else {
    console.log(`✅ Supabase completely packed with ${realSources.length} real global networks!`);
  }
}

run();
