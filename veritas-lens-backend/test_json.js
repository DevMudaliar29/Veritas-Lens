const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash', tools: [{ googleSearch: {} }] });

const prompt = `You are a media credibility analyst equipped with real-time Google Search access. Analyze the following news article and provide a deeply researched assessment.
Aggressively search the internet to verify if the claims in this article match what other reputable sources are reporting today.

The source "cnbc.com" is not in our credibility database.

Article Title: "Unknown"
Article Text:
---
test test
---

Respond ONLY in valid JSON with this exact structure (no markdown, no code fences):
{
  "emotional_tone": { "score": 5, "assessment": "test" },
  "balance_fairness": { "score": 5, "assessment": "test" },
  "evidence_quality": { "score": 5, "assessment": "test" },
  "headline_accuracy": { "score": 5, "assessment": "test" },
  "key_claims": [{ "claim": "test", "verdict": "Verified", "explanation": "test" }],
  "summary": "overall assessment",
  "red_flags": ["concern"],
  "positive_indicators": ["good practice"]
}
Limit key_claims to 3, red_flags to 3, positive_indicators to 3.`;

async function run() {
  try {
    const result = await geminiModel.generateContent(prompt);
    const text = result.response.text();
    console.log('RAW OUTPUT:', JSON.stringify(text));
  } catch (err) {
    console.error('ERROR:', err.message);
  }
}
run();
