import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, CloudUpload, Copy, FileText, Github, Image as ImageIcon, Info, Menu, X } from 'lucide-react';
import { simplify, stages, type DocumentResult, type Example, type Stage } from './api';
import { Keywords, Results } from './Document';
import { Orbit, pipeline } from './Orbit';
import fee from './examples/fee-reduction.json';
import interview from './examples/interview-letter.json';
import renewal from './examples/renewal-form.json';
import logo from './assets/logo.svg';

const examples = [
  { label: 'Fee reduction', format: 'text', Icon: FileText, data: fee as Example },
  { label: 'Interview letter', format: 'image', Icon: ImageIcon, data: interview as Example },
  { label: 'Renewal form', format: 'PDF', Icon: FileText, data: renewal as Example },
];
const links = [['How it works', 'how-it-works'], ['The standard', 'standard'], ['Evaluation', 'evaluation'], ['Paper', 'paper']];
const codeUrl = import.meta.env.VITE_CODE_URL || 'https://github.com/ahmedjlidi/muyassar';
const paperUrl = import.meta.env.VITE_PAPER_URL;
const authors = import.meta.env.VITE_PAPER_AUTHORS;
const citation = `${authors ? authors + '. ' : ''}Muyassar. NAACL 2027 System Demonstrations.`;
const fileExtensions = ['pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp'];
const fileTypes = fileExtensions.map(extension => '.' + extension).join(',');
const extensionOf = (name: string) => name.split('.').at(-1)?.toLowerCase() ?? '';
type SelectedFile = { name: string; size?: number; file?: File; url?: string };

function Logo({ footer = false }: { footer?: boolean }) {
  return <a className={`logo ${footer ? 'footer-logo' : ''}`} href="#top" aria-label="Muyassar home">
    <img src={logo} alt="" width={32} height={32} />
    <span>MUYASSAR</span>
    <b className="arabic" lang="ar" dir="rtl">مُيسَّر</b>
  </a>;
}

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

function Notice({ children, kind = 'info' }: { children: ReactNode; kind?: 'info' | 'warn' }) {
  return <div className={`notice ${kind}`} role={kind === 'warn' ? 'alert' : 'status'}><Info size={18} /><div>{children}</div></div>;
}

function Paper() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return <section id="paper" className="info-section">
    <h2>Paper</h2>
    <div className="citation paper-card">
      <div>
        <p>{citation}</p>
        <div className="paper-links">
          {paperUrl ? <a href={paperUrl}>Read the paper <ArrowUpRight size={15} /></a> : <span className="muted">Paper link pending</span>}
          <a href={codeUrl}>View the code <ArrowUpRight size={15} /></a>
        </div>
      </div>
      <button type="button" className="pill outline" onClick={() => void copy()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Copy citation'}</button>
    </div>
  </section>;
}

export default function App() {
  const reduced = useReducedMotion() ?? false;
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('');
  const [selection, setSelection] = useState<SelectedFile>();
  const [result, setResult] = useState<{ data: DocumentResult; cached: boolean; id: number }>();
  const [stage, setStage] = useState<Stage | null>(null);
  const [waking, setWaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const resultAnchor = useRef<HTMLDivElement>(null);
  const tool = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const counter = useRef(0);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  function scroll(target: Element | null) {
    target?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  }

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

  function tryExample(index: number, fromNav = false) {
    if (busy) return;
    timers.current.forEach(window.clearTimeout);
    const example = examples[index].data;
    setMenu(false);
    setError('');
    setComplete(reduced);
    setStage(null);
    setText(example.input_text ?? '');
    setMode(example.input_text ? 'text' : 'file');
    setSelection(example.input_image
      ? { name: example.input_image.split('/').at(-1)!, url: import.meta.env.BASE_URL + example.input_image }
      : undefined);
    setResult({ data: example, cached: true, id: ++counter.current });
    if (fromNav) scroll(tool.current);
    const replay = example.stats.errors_found ? stages : stages.filter(item => item !== 'fix');
    if (reduced) {
      if (!fromNav) requestAnimationFrame(() => scroll(resultAnchor.current));
      return;
    }
    timers.current = replay.map((item, i) => window.setTimeout(() => setStage(item), i * 300));
    timers.current.push(window.setTimeout(() => {
      setStage(null);
      setComplete(true);
      if (!fromNav) scroll(resultAnchor.current);
    }, replay.length * 300));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (mode === 'text' && !text.trim()) {
      setError('Paste some Arabic text to simplify.');
      return;
    }
    if (mode === 'file' && !selection) {
      setError('Choose a file to simplify.');
      return;
    }
    timers.current.forEach(window.clearTimeout);
    setBusy(true);
    setComplete(false);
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
        setComplete(true);
        setResult({ data: response.document, cached: false, id: ++counter.current });
        requestAnimationFrame(() => scroll(resultAnchor.current));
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

  return (
    <MotionConfig reducedMotion="user">
      <div id="top">
        <a className="skip-link" href="#tool">Skip to the tool</a>
        <header className="shell site-nav">
          <Logo />
          <button className="menu-button pill outline" type="button" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
          <nav className={menu ? 'open' : ''} aria-label="Main navigation">
            {links.map(([label, id]) => <a key={id} href={'#' + id} onClick={() => setMenu(false)}>{label}</a>)}
          </nav>
          <button type="button" className="pill nav-cta" disabled={busy} onClick={() => tryExample(0, true)}>Try an example <ArrowUpRight size={16} /></button>
        </header>
        <main className="shell">
          <section className="main-card" aria-label="Muyassar demo">
            <motion.div className="hero" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <h1>Rules people can<br className="headline-break" /> actually read.</h1>
              <p className="hero-description">Muyassar rewrites Arabic official documents into Easy Read Arabic using the SCHS standard, then checks the rewrite against the source before you see it.</p>
              <Orbit stage={stage} complete={complete} reduced={reduced} />
              <div className="hero-note">
                <p><span className="arabic" lang="ar" dir="rtl">مُيسَّر</span> means <em>made easy</em></p>
                <strong>Every regulation should be understood by the people it applies to.</strong>
              </div>
            </motion.div>
            <motion.section id="tool" ref={tool} className="tool" aria-labelledby="tool-title"
              initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : .08 }}>
              <h2 id="tool-title">Simplify a document</h2>
              <p className="tool-intro">Paste Arabic text or upload a PDF, Word file or image.</p>
              {waking && <Notice>Starting the server. The first run can take up to a minute.</Notice>}
              {error && <Notice kind="warn">{error}</Notice>}
              {result?.data.warnings.map((warning, index) => <Notice key={index}><p className="arabic" dir="rtl" lang="ar">{warning}</p></Notice>)}
              <form onSubmit={submit}>
                <div className="segmented" role="group" aria-label="Input type">
                  <button type="button" disabled={busy} aria-pressed={mode === 'text'} onClick={() => { setMode('text'); setError(''); }}><FileText size={16} />Paste text</button>
                  <button type="button" disabled={busy} aria-pressed={mode === 'file'} onClick={() => { setMode('file'); setError(''); }}><CloudUpload size={17} />Upload file</button>
                </div>
                {mode === 'text'
                  ? <textarea className="source-text arabic" lang="ar" dir="rtl" aria-label="Arabic source text" placeholder="الصق نص المستند هنا…" rows={8} value={text} onChange={event => setText(event.target.value)} disabled={busy} />
                  : <div className="upload">
                    <input ref={input} type="file" accept={fileTypes} hidden onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ''; }} />
                    {selection ? <>
                      <div className="file-chip"><FileText size={18} /><span title={selection.name}>{selection.name}</span>
                        {selection.size !== undefined && <small>{(selection.size / 1024).toFixed(1)} KB</small>}
                        <button type="button" disabled={busy} aria-label="Remove file" onClick={() => setSelection(undefined)}><X size={17} /></button>
                      </div>
                      <UploadPreview key={selection.url ?? selection.name} selection={selection} />
                    </> : (
                      <button className={`dropzone ${dragging ? 'dragging' : ''}`} type="button" disabled={busy}
                        onClick={() => input.current?.click()}
                        onDragOver={event => { event.preventDefault(); setDragging(true); }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={event => { event.preventDefault(); setDragging(false); if (!busy) chooseFile(event.dataTransfer.files[0]); }}>
                        <CloudUpload size={30} strokeWidth={1.6} />
                        <span>Drop a PDF, DOCX or image, or <strong>browse</strong></span><small>Up to 20 pages · 10 MB</small>
                      </button>
                    )}
                  </div>}
                <button className="pill primary simplify" type="submit" disabled={busy}>{busy ? 'Simplifying…' : 'Simplify'} <ArrowRight size={19} /></button>
              </form>
              <div className="example-divider"><span>or try an example</span></div>
              <div className="example-list">
                {examples.map(({ Icon, label, format }, index) => <button className="pill outline" key={label} type="button" disabled={busy} onClick={() => tryExample(index)}><Icon size={15} /><span>{label} <small>({format})</small></span></button>)}
              </div>
            </motion.section>
          </section>
          <div ref={resultAnchor} className="result-anchor">
            {busy && <div className="results-grid loading-results" aria-busy="true">
              <div className="paper-card skeleton" aria-label="Preparing Easy Read text">{[80, 94, 73, 89, 54].map(width => <div key={width} style={{ width: width + '%' }} />)}</div>
              <Keywords terms={null} reduced={reduced} />
            </div>}
            {result && <Results key={result.id} data={result.data} cached={result.cached} reduced={reduced} />}
          </div>
          <section id="how-it-works" className="info-section">
            <h2>How it works</h2>
            <div className="how-grid">{pipeline.map(({ label, Icon, text }) => <article className="paper-card process-card" key={label}>
              <span><Icon size={21} /></span><h3>{label}</h3><p>{text}</p>
            </article>)}</div>
          </section>
          <section id="standard" className="info-section standard-section">
            <h2>The standard</h2>
            <p>The Sharjah City for Humanitarian Services (SCHS) standard describes how to write and format Easy Read Arabic. Muyassar’s rewriting rules are derived from that standard.</p>
          </section>
          <section id="evaluation" className="info-section">
            <h2>Evaluation</h2>
            <div className="stats-grid">{['Input documents', 'Easy Read quality', 'Factual accuracy'].map(label => <article className="paper-card stat-card" key={label}><strong>{'{{metric}}'}</strong><p>{label}</p></article>)}</div>
          </section>
          <Paper />
        </main>
        <footer className="site-footer">
          <div className="shell footer-content">
            <div><Logo footer /><p>{authors && <>{authors} · </>}Kuwait University</p></div>
            <p>NAACL 2027 System Demonstrations</p>
            <a href={codeUrl}><Github size={19} /> GitHub</a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
