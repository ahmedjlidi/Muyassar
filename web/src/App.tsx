import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CloudUpload, FileText, X } from 'lucide-react';
import { simplify, type DocumentResult, type Example, type Stage } from './api';
import { KeyTerms, OutputPanel } from './Document';
import fee from './examples/fee-reduction.json';
import interview from './examples/interview-letter.json';
import renewal from './examples/renewal-form.json';
import logo from './assets/muyassar-logo.png';
import dataLabLogo from './assets/datalab-logo.png';

const examples: { label: string; data: Example }[] = [
  { label: 'Fee reduction', data: fee as Example },
  { label: 'Interview letter', data: interview as Example },
  { label: 'Renewal form', data: renewal as Example },
];

const codeUrl = import.meta.env.VITE_CODE_URL || 'https://github.com/ahmedjlidi/Muyassar';
const fileExtensions = ['pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp'];
const fileTypes = fileExtensions.map(extension => '.' + extension).join(',');
const extensionOf = (name: string) => name.split('.').at(-1)?.toLowerCase() ?? '';
type SelectedFile = { name: string; size?: number; file?: File; url?: string };

function UploadPreview({ selection }: { selection: SelectedFile }) {
  const [source, setSource] = useState('');
  const extension = extensionOf(selection.name);
  useEffect(() => {
    let active = true;
    let cleanup: (() => void) | undefined;
    const localUrl = selection.file ? URL.createObjectURL(selection.file) : selection.url;
    if (!localUrl) return;
    if (extension !== 'pdf') {
      setSource(localUrl);
    } else {
      void import('pdfjs-dist').then(async pdf => {
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        if (!active) return;
        pdf.GlobalWorkerOptions.workerSrc = worker.default;
        const task = pdf.getDocument(localUrl);
        cleanup = () => { void task.destroy(); };
        const document = await task.promise;
        const page = await document.getPage(1);
        const scale = 500 / page.getViewport({ scale: 1 }).height;
        const view = page.getViewport({ scale });
        const canvas = window.document.createElement('canvas');
        canvas.width = view.width;
        canvas.height = view.height;
        await page.render({ canvas, viewport: view }).promise;
        if (active) setSource(canvas.toDataURL('image/png'));
        cleanup();
      }).catch(() => {
        if (active) setSource('');
      });
    }
    return () => {
      active = false;
      if (cleanup) cleanup();
      if (selection.file) URL.revokeObjectURL(localUrl);
    };
  }, [selection, extension]);
  if (extension === 'docx' || !source) return null;
  return <img className="file-preview" alt={extension === 'pdf' ? 'First page of the PDF' : 'Preview of the uploaded document'} src={source} />;
}

export default function App() {
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('');
  const [selection, setSelection] = useState<SelectedFile>();
  const [result, setResult] = useState<{ data: DocumentResult; id: number }>();
  const [stage, setStage] = useState<Stage | null>(null);
  const [waking, setWaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const counter = useRef(0);

  function chooseFile(file?: File) {
    if (!file) return;
    setSelection(undefined);
    if (file.size > 10 * 1024 * 1024) {
      setError('This file exceeds the 10 MB limit.');
    } else if (!fileExtensions.includes(extensionOf(file.name))) {
      setError("We couldn't read this file. Try a PDF, Word file or image.");
    } else {
      setError('');
      setSelection({ name: file.name, size: file.size, file });
    }
  }

  function tryExample(example: Example) {
    if (busy) return;
    setError('');
    setText(example.input_text ?? '');
    setMode(example.input_text ? 'text' : 'file');
    setSelection(example.input_image
      ? { name: example.input_image.split('/').at(-1)!, url: import.meta.env.BASE_URL + example.input_image }
      : undefined);
    setResult({ data: example, id: ++counter.current });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (mode === 'text' && !text.trim()) {
      setError('Enter Arabic text to simplify.');
      return;
    }
    if (mode === 'file' && !selection) {
      setError('Select a file to simplify.');
      return;
    }

    setBusy(true);
    setError('');
    setResult(undefined);
    setStage('extract');
    try {
      let source: string | File = text;
      if (mode === 'file' && selection) {
        if (selection.file) {
          source = selection.file;
        } else if (selection.url) {
          const response = await fetch(selection.url);
          if (!response.ok) throw new Error('File unavailable');
          source = new File([await response.blob()], selection.name);
        }
      }
      const response = await simplify(source, setStage, setWaking);
      if (response.ok) {
        setResult({ data: response.document, id: ++counter.current });
      } else {
        setError(response.message);
      }
    } catch {
      setError("Can't reach the server.");
    } finally {
      setStage(null);
      setBusy(false);
    }
  }

  function selectMode(next: 'text' | 'file') {
    setMode(next);
    setError('');
  }

  return (
    <>
      <a className="skip-link" href="#tool">Skip to the tool</a>
      <header className="site-header">
        <div className="shell header-content">
          <a className="logo" href="#" aria-label="Muyassar home">
            <img src={logo} width={1447} height={1087} alt="" />
          </a>
          <a className="source-link" href={codeUrl}>Source code</a>
        </div>
      </header>

      <main className="shell" id="tool" tabIndex={-1}>
        <div className="page-title">
          <h1>Arabic Easy Read for official documents</h1>
          <p>Rewrites official Arabic text into Easy Read Arabic following the SCHS standard, and checks the output against the source.</p>
        </div>

        <div className="workspace">
          <form className="panel" aria-labelledby="input-title" onSubmit={submit}>
            <div className="panel-head">
              <h2 id="input-title">Input</h2>
              <div className="tabs" role="group" aria-label="Input type">
                <button type="button" aria-pressed={mode === 'text'} disabled={busy} onClick={() => selectMode('text')}>Text</button>
                <button type="button" aria-pressed={mode === 'file'} disabled={busy} onClick={() => selectMode('file')}>File</button>
              </div>
            </div>

            <div className="input-body">
              {mode === 'text' ? (
                <textarea className="source-text arabic" lang="ar" dir="rtl" aria-label="Arabic source text"
                  placeholder="الصق نص المستند هنا…" rows={12} value={text} disabled={busy}
                  onChange={event => setText(event.target.value)} />
              ) : (
                <div className="upload">
                  <input ref={input} type="file" accept={fileTypes} hidden
                    onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ''; }} />
                  {selection ? (
                    <>
                      <div className="file-row">
                        <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span title={selection.name}>{selection.name}</span>
                        {selection.size !== undefined && <small>{(selection.size / 1024).toFixed(1)} KB</small>}
                        <button type="button" disabled={busy} aria-label="Remove file" onClick={() => setSelection(undefined)}>
                          <X size={16} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                      <UploadPreview key={selection.url ?? selection.name} selection={selection} />
                    </>
                  ) : (
                    <button type="button" className={`dropzone ${dragging ? 'dragging' : ''}`} disabled={busy}
                      onClick={() => input.current?.click()}
                      onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={event => { event.preventDefault(); setDragging(false); if (!busy) chooseFile(event.dataTransfer.files[0]); }}>
                      <CloudUpload size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>Drop a PDF, Word or image file, or <strong>browse</strong></span>
                      <small>Up to 20 pages, 10 MB</small>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="panel-footer">
              <div className="examples">
                <span>Examples:</span>
                {examples.map(({ label, data }) => (
                  <button type="button" className="example" key={label} disabled={busy} onClick={() => tryExample(data)}>{label}</button>
                ))}
              </div>
              <button type="submit" className="primary" disabled={busy}>Simplify</button>
            </div>
          </form>

          <OutputPanel key={result?.id ?? 'empty'} data={result?.data} busy={busy} stage={stage} waking={waking} error={error} />
        </div>

        {result && <KeyTerms terms={result.data.glossary} />}
      </main>

      <footer className="site-footer">
        <div className="shell footer-content">
          <a className="footer-brand" href="https://www.datalabku.org/">
            <img src={dataLabLogo} width={274} height={405} alt="" />
            <span>DATALAB</span>
          </a>
          <nav className="footer-links" aria-label="Footer links">
            <a href="https://cs.ku.edu.kw/">Kuwait University</a>
            <a href="https://2027.naacl.org/calls/system_demonstration/">NAACL 2027 System Demonstrations</a>
            <a href={codeUrl}>Source code</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
