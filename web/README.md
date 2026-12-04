# Muyassar web frontend

The React reviewer demo calls the public Gradio Space for simplification and PDF or Word rendering. Saved examples and HTML downloads work without reaching the Space.

## Local development

From this directory, run

```sh
npm ci
VITE_SPACE_ID=AhmedJlidi/gemini-api-test npm run dev
npm run build
```

The client looks up `VITE_SPACE_ID` at build time. Its default is `AhmedJlidi/muyassar`. The GitHub Pages workflow selects the existing `AhmedJlidi/gemini-api-test` Space. The Gemini API key is configured as a secret on that Space.

## GitHub Pages

From the repository’s **Settings → Pages**, choose **GitHub Actions** as the source. The workflow builds from `web/` with the repository’s Pages base path and deploys the Pages artifact. Repository variables `VITE_SPACE_ID`, `VITE_PAPER_URL`, and `VITE_PAPER_AUTHORS` configure the public backend and paper metadata. Replace the three evaluation placeholders in `src/App.tsx` when the final values are available.

To refresh the bundled examples, run `python scripts/export_web_examples.py` from the backend workspace after updating its saved examples.
