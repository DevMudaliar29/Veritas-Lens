document.addEventListener('DOMContentLoaded', () => {
  const urlDisplay = document.getElementById('url-display');
  const analyzeBtn = document.getElementById('analyze-btn');
  const resultDiv = document.getElementById('result');
  const errorDiv = document.getElementById('error');
  
  let currentUrl = '';

  const openAppLink = document.getElementById('open-app-link');

  // Get active tab URL
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0]) {
      currentUrl = tabs[0].url;
      urlDisplay.textContent = currentUrl;
      if (openAppLink) {
        openAppLink.href = `http://localhost:5173/?url=${encodeURIComponent(currentUrl)}`;
      }
    }
  });

  analyzeBtn.addEventListener('click', async () => {
    if (!currentUrl || !currentUrl.startsWith('http')) {
      errorDiv.textContent = 'Please run this on a valid webpage.';
      return;
    }

    analyzeBtn.disabled = true;
    analyzeBtn.textContent = '⏳ Analyzing... (approx 15s)';
    errorDiv.textContent = '';
    resultDiv.style.display = 'none';

    try {
      // Direct call to local backend
      const response = await fetch('http://127.0.0.1:8000/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url: currentUrl })
      });

      if (!response.ok) {
        throw new Error('Analysis failed or backend is off.');
      }

      const data = await response.json();
      const scoreObj = data.credibilityScore;
      const breakdown = scoreObj.breakdown;

      // Update UI
      document.getElementById('score-num').textContent = scoreObj.score;
      document.getElementById('score-label').textContent = scoreObj.label;
      
      // AI Breakdown
      document.getElementById('ai-status').textContent = data.aiAnalysis ? 'Verified' : 'N/A';
      document.getElementById('ai-score').textContent = breakdown.aiScore !== null ? `${breakdown.aiScore}/100` : '--';
      
      // Source Breakdown
      document.getElementById('source-status').textContent = data.sourceInfo ? 'Database Match' : 'New Source';
      document.getElementById('source-score').textContent = breakdown.sourceScore !== null ? `${breakdown.sourceScore}/100` : '--';

      // Set colors
      let color = '#34d399'; // green
      if (scoreObj.score < 70) color = '#fbbf24'; // yellow
      if (scoreObj.score < 45) color = '#f87171'; // red
      
      document.getElementById('score-circle').style.borderColor = color;
      document.getElementById('score-num').style.color = color;
      document.getElementById('score-label').style.color = color;

      resultDiv.style.display = 'block';

    } catch (err) {
      errorDiv.textContent = 'Error: Make sure Veritas Lens backend is running locally.';
    } finally {
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = 'Analyze This Page';
    }
  });
});
