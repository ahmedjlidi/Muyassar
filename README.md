# Muyassar · مُيسَّر

Turn official Arabic documents into text anyone can understand.

Muyassar helps public institutions and accessibility teams prepare Easy Read Arabic (القراءة المبسطة). It follows the writing standards of Sharjah City for Humanitarian Services (SCHS) and checks that the rewrite preserves information readers need to act, such as deadlines, conditions, rights, and obligations.

[Try the demo](https://ahmedjlidi.github.io/Muyassar/) · [Framework](#framework) · [Evaluation results](#evaluation-results) · [Prompts and code](#prompts-and-code)

## Framework

![Muyassar framework showing Arabic text extraction, planning and writing, verification and correction, and the Easy Read document and plan for editor review](prompts/assets/framework.png)

1. **Input.** Paste text or upload a PDF, Word document, or image. Muyassar transcribes PDF pages and images with OCR and extracts text directly from Word files.
2. **Generation.** For each section, the generator identifies the readers, records what they need and what can be left out, and writes an Easy Read draft using the SCHS rules and worked examples.
3. **Verification and correction.** The verifier compares the draft with the source and receives the results of a numeric check. When it flags a critical error, a correction pass revises the affected text.
4. **Output.** Muyassar assembles the sections into an Easy Read document. Editors can review the plan, revise the text, and download the result as PDF, Word, or HTML.

## Evaluation results

The system demo paper compares Muyassar with a single direct rewrite prompt using the same model on 40 sections from five official Kuwait University documents. The error counts below are the number of sections with at least one instance of each error type (Table 3).

| Sections with… | Direct prompt | Muyassar |
| --- | ---: | ---: |
| Dropped information | 14 | 1 |
| Changed meaning | 18 | 0 |
| Added information | 4 | 0 |
| Missing numbers | 16 | 8 |

In a blind evaluation, two annotators ranked the original and both rewrites for each section. Across 80 judgments per question, they chose Muyassar most often for providing the information readers need (88%) and for use in official documents (96%). They chose the direct rewrite most often as easiest to understand (96%). The evaluation covers documents from one university. The editor review plan supports checking the output against the source before publication (Table 4 and the paper’s limitations and ethics sections).

## Prompts and code

- [Prompt guide](prompts/README.md) explains each template’s inputs and outputs and how the backend assembles the requests.
- Plain-text templates are saved under `prompts/`: [OCR](prompts/01-ocr.txt), [planning and writing](prompts/02-generate.txt), [verification](prompts/03-verify.txt), and [correction](prompts/04-fix.txt). The [prompt index](prompts/prompt_index.json) records their source revision and SHA-256 hashes.
- [Front-end guide](web/README.md) covers local development and GitHub Pages deployment. The [Hugging Face Space source](https://huggingface.co/spaces/AhmedJlidi/gemini-api-test/tree/main) contains the Gradio backend.
