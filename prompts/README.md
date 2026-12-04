# Muyassar prompts

These are the prompt templates used by Muyassar to turn Arabic documents into Easy Read (القراءة المبسطة). The generator combines the Sharjah City for Humanitarian Services (SCHS) writing standards with content-retention rules and five worked examples.

## Framework

![Muyassar framework showing document transcription, planning and writing, verification, conditional correction, and the Easy Read document and editor review plan](assets/framework.png)

OCR transcribes PDF pages and uploaded images. Pasted text and text extracted directly from Word or text files enter at the Arabic text stage. Muyassar splits the text into sections. For each section, a single generation call produces both the plan and the draft. The verifier compares the draft with the source and receives the results of a separate numeric check. The correction call runs only when the verifier reports critical errors. The final document is assembled in source order and the plan is available for editor review.

## Navigate the prompts

Each file contains one complete text template sent in the user input to Gemini.

| Stage | Prompt | Inputs | Expected output |
| --- | --- | --- | --- |
| OCR | [01 — Transcribe a page](01-ocr.txt) | Prompt text followed by one JPEG page as an image part | JSON with `page_type`, `language`, and `markdown` |
| Generation | [02 — Plan and write](02-generate.txt) | `{TEXT}` is the original section | A `<plan>` block followed by the Easy Read draft in Markdown |
| Verification | [03 — Check for critical errors](03-verify.txt) | `{SOURCE}` is the original section, `{OUTPUT}` is the draft with the plan removed, and `{NUMBER_CHECK}` is the serialized numeric check | JSON with a `critical_errors` array |
| Correction | [04 — Fix flagged errors](04-fix.txt) | `{SOURCE}`, `{OUTPUT}`, and `{ERRORS}` (the verifier findings formatted as a numbered list) | The full corrected section in Markdown |

### How to use the templates

1. For OCR, send the text first and the JPEG as a separate image part in the same request. Apply the backend's `OCR_SCHEMA` and use the returned Markdown from content pages.
2. Replace the final `{TEXT}` marker in the generation template with the source section. Separate the plan from the draft before verification.
3. Run the backend's numeric check on the source and draft. For verification, replace only the named input markers and keep the literal JSON examples intact. Serialize the check as a JSON object with `missing` and `added` arrays, or as `[]` when both arrays are empty. Apply `GUARD_SCHEMA` to the verifier response.
4. If verification returns errors, format each entry using its quote, what the reader would get wrong, and the correct information. Insert the numbered list at `{ERRORS}` and run the correction prompt. If the array is empty, use the draft.

## Source and version

The [prompt index](prompt_index.json) maps each file to its backend constant and gives the SHA-256 of the exact UTF-8 bytes. Generation, verification, and correction are the frozen V9 templates. OCR is the page-transcription template from the same backend snapshot.

See the pinned [pipeline and JSON schemas](https://huggingface.co/spaces/AhmedJlidi/gemini-api-test/blob/86fdf1f86870fd8bddec7d1664e4a7818a21b8a7/muyassar_core.py) and [Gemini request assembly](https://huggingface.co/spaces/AhmedJlidi/gemini-api-test/blob/86fdf1f86870fd8bddec7d1664e4a7818a21b8a7/app.py) for the exact runner behavior.

[Back to Muyassar](../README.md)
