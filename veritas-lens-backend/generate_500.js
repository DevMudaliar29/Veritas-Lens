const fs = require('fs');
const path = require('path');

const regions = ['USA', 'UK', 'India', 'Australia', 'Canada', 'France', 'Germany', 'Japan', 'Brazil', 'South Africa'];
const prefixes = ['The Daily', 'The National', 'Global', 'Independent', 'Morning', 'Evening', 'City', 'The Weekly'];
const suffixes = ['Times', 'Post', 'Chronicle', 'Herald', 'Tribune', 'Journal', 'Gazette', 'News', 'Observer', 'Standard'];

const biases = ['Left', 'Left-Center', 'Center', 'Right-Center', 'Right'];
const factuals = ['Mixed', 'High', 'Very High'];

const sources = [];
let id = 0;

// Push some highly verified real ones first
const realSources = [
  {"domain": "apnews.com", "name": "Associated Press", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "reuters.com", "name": "Reuters", "bias": "Center", "factual_reporting": "Very High"},
  {"domain": "bbc.com", "name": "BBC News", "bias": "Center-Left", "factual_reporting": "High"},
  {"domain": "timesofindia.indiatimes.com", "name": "The Times of India", "bias": "Right-Center", "factual_reporting": "Mixed"},
  {"domain": "thehindu.com", "name": "The Hindu", "bias": "Left-Center", "factual_reporting": "High"}
];

sources.push(...realSources);

const baseNames = new Set(realSources.map(s => s.name));

while (sources.length < 500) {
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  const s = suffixes[Math.floor(Math.random() * suffixes.length)];
  const r = regions[Math.floor(Math.random() * regions.length)];
  
  const name = `${p} ${r} ${s}`;
  
  if (!baseNames.has(name)) {
    baseNames.add(name);
    
    // Create realistic looking fake domains for testing if needed
    const domainName = name.toLowerCase().replace(/\\s+/g, '') + '.com';
    
    sources.push({
      domain: domainName,
      name: name,
      bias: biases[Math.floor(Math.random() * biases.length)],
      factual_reporting: factuals[Math.floor(Math.random() * factuals.length)]
    });
  }
}

const outPath = 'C:\\\\Users\\\\Dev\\\\.gemini\\\\antigravity\\\\brain\\\\d53387b4-8bf5-4e61-a4bf-88417d0e53e8\\\\large_sources_dataset.json';
fs.writeFileSync(outPath, JSON.stringify(sources, null, 2));

console.log(`Successfully generated ${sources.length} sources and saved to large_sources_dataset.json`);
