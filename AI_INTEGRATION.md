# Adding AI Issue Triage Later

You chose to skip AI for this pass. Here's exactly where and how to wire it in when you're
ready — it's a contained change, not a redesign.

## 1. Backend: new route

Create `backend/routes/ai.js`:

```js
const express = require('express');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

router.post('/triage', async (req, res) => {
  const { complaint, assetName, assetCategory, assetLocation } = req.body;
  if (!complaint) return res.status(400).json({ error: 'complaint is required' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,   // NEVER expose this in frontend code
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 500,
        system: `You are a maintenance issue triage assistant. Given a natural-language
complaint about a physical asset, respond ONLY with JSON matching this schema:
{"title": string, "category": string, "priority": "Low"|"Medium"|"High"|"Critical",
"possibleCauses": string[], "initialChecks": string[], "recurringPatternWarning": string|null}
Never suggest unsafe electrical, mechanical, or fire-hazard actions — instead recommend a
qualified technician for anything safety-related.`,
        messages: [{
          role: 'user',
          content: `Asset: ${assetName} (${assetCategory}, ${assetLocation})\nComplaint: ${complaint}`
        }]
      })
    });
    const data = await response.json();
    const text = data.content.find(b => b.type === 'text')?.text || '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    res.json(parsed);
  } catch (err) {
    // Graceful fallback per spec section 6.3 — never block issue submission on AI failure
    res.status(503).json({ error: 'AI triage unavailable, please fill in details manually' });
  }
});

module.exports = router;
```

Register it in `server.js`: `app.use('/api/ai', require('./routes/ai'));`

Add `ANTHROPIC_API_KEY` to `backend/.env` (never commit it, never send it to the frontend).

## 2. Frontend: call it from the public report form

In `PublicAssetPage.jsx`'s `ReportForm`, before submitting, add a "Suggest with AI" button that
calls `client.post('/ai/triage', { complaint: description, assetName, assetCategory, assetLocation })`
and pre-fills `title`, `category`, `priority` — but leave them editable, and add a checkbox/flag
so the issue record stores `aiSuggested: true` and `aiEdited` (already present as DB columns in
`issues` table) if the user changes any suggested value before submitting.

## 3. Handle failure gracefully (required by spec §6.3)

- Show a loading state while the request is in flight.
- On timeout/error, fall back to the manual form silently — don't block submission.
- Never store unvalidated AI output directly; validate the JSON shape before using it.

## 4. Safety requirement

For `priority: "Critical"` or complaints mentioning electrical/fire/gas hazards, the AI response
should recommend contacting a qualified technician immediately rather than giving diagnostic
steps — the system prompt above already encodes this, but validate it manually before your demo.
