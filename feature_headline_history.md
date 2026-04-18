# Pending Feature: Headline History & Click-to-Analyze

This feature was discussed but put on hold. When you are ready to implement it, follow these three steps:

## 1. Database Migration
Run this exact command in your remote Supabase SQL Editor:
```sql
ALTER TABLE public.searches ADD COLUMN title TEXT;
```

## 2. Backend Updates (server.js)
1. Add a `saveToHistory` flag check in `POST /api/analyze` so we can skip inserting duplicate rows when users click on history items.
2. Grab `article.title` from the Puppeteer scrape results.
3. Pass `article.title` down into `saveSearchHistory(url, domain, score, label, user_id, bias_rating, category, title)`.
4. Update the Supabase `insert()` payload in `saveSearchHistory` to include the `title` variable.

## 3. Frontend Updates (main.js)
1. Create a global `window.loadUrl(url, save=false)` function that triggers the loading state and calls the API.
2. In the `renderDashboard()` HTML template mapping the `history` array, change the string template to: `${h.title || h.domain}` so it falls back to the old format if the title is blank.
3. Add an `onclick` attribute to the HTML div: `<div class="history-item" onclick="window.loadUrl('${h.url}', false)">`

---
*Stored for later discussion as requested.*
