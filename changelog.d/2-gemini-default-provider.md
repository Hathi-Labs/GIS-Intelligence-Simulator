- One setting puts every AI feature on Google models: `VITE_AI_PROVIDER=gemini`
  makes Gemini the default AI Provider for voice and typed chat (a choice saved
  in the browser still wins) and moves the HUD summary to a new
  `/api/gemini/hud-summary` route on `GEMINI_HUD_SUMMARY_MODEL` (default
  `gemini-3.5-flash-lite`), rate-limited per IP like the token route. Unset, the
  app behaves as before (Vijay Raghav Varada, #2).
