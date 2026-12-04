import { useRef, useState } from 'react';
import { diffLines } from 'diff';
import { Check, CircleAlert, Download, LoaderCircle } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { renderFile, type DocumentResult, type Section, type Stage } from './api';

export function ArabicMarkdown({ text }: { text: string }) {
  return <div className="arabic document-copy" dir="rtl" lang="ar"><Markdown remarkPlugins={[remarkBreaks]}>{text}</Markdown></div>;
}

function FormatDiff({ draft, final }: Pick<Section, 'draft' | 'final'>) {
  const changes = diffLines(draft, final, { newlineIsToken: false, timeout: 200 });
  return (
    <div className="diff-grid">
      {[false, true].map(after => (
        <div key={String(after)}>
          <h4>{after ? 'Final' : 'Draft'}</h4>
          <div lang="ar" dir="rtl" className="arabic diff-text">
            {changes ? changes.filter(change => after ? !change.removed : !change.added).map((change, i) => (
              <span key={i} className={change.removed ? 'removed' : change.added ? 'added' : undefined}>{change.value}</span>
            )) : after ? final : draft}
          </div>
        </div>
      ))}
    </div>
  );
}

function Review({ sections }: { sections: Section[] }) {
  return sections.map((section, index) => (
    <section className="review-section" key={index} aria-label={`Section ${index + 1}`}>
      {sections.length > 1 && <h3>Section {index + 1}</h3>}
      <h4>Readers</h4><p dir="auto">{section.readers}</p>
      <h4>What readers need</h4><ul>{section.needs.map((item, i) => <li dir="auto" key={i}>{item}</li>)}</ul>
      <h4>Left out</h4>
      {section.left_out.length === 0 && <p>Nothing was left out.</p>}
      {section.left_out.map((item, i) => {
        const marker = /^nothing\b[^\p{L}\p{N}]*/iu.exec(item.trim());
        return marker ? (
          <div key={i}><p>Nothing was left out.</p>{item.trim().slice(marker[0].length) && <p className="muted" dir="auto">{item.trim().slice(marker[0].length)}</p>}</div>
        ) : <p key={i} dir="auto">{item}</p>;
      })}
      <h4>Verification</h4>
      {section.errors.length ? (
        <ul className="issues">{section.errors.map((error, i) => (
          <li key={i}><blockquote dir="auto">{error.quote === 'missing' ? 'Missing information' : error.quote}</blockquote>
            <p><strong>Possible misunderstanding </strong><bdi>{error.misreading}</bdi></p>
            <p><strong>Correct information </strong><bdi>{error.correct}</bdi></p>
          </li>
        ))}</ul>
      ) : <p>No errors found.</p>}
      <FormatDiff draft={section.draft} final={section.final} />
      <details><summary>Original text</summary><ArabicMarkdown text={section.source} /></details>
    </section>
  ));
}

function download(blob: Blob, format: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `muyassar.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const progressSteps = [
  ['extract', 'Extract'], ['plan', 'Plan'], ['write', 'Write'], ['verify', 'Verify'], ['format', 'Format'],
] as const;

function Progress({ stage }: { stage: Stage | null }) {
  const active = Math.max(0, progressSteps.findIndex(([key]) => key === (stage === 'fix' ? 'verify' : stage)));
  return (
    <div className="processing">
      <ol className="steps" aria-label="Processing steps">
        {progressSteps.map(([key, label], index) => (
          <li key={key} aria-current={index === active ? 'step' : undefined} className={index < active ? 'done' : undefined}>
            {index < active && <Check size={16} strokeWidth={1.75} aria-label="Complete" />}
            {index === active && <LoaderCircle size={16} strokeWidth={1.75} className="spinner" aria-hidden="true" />}
            {label}
          </li>
        ))}
      </ol>
      <span className="sr-only" role="status">{progressSteps[active][1]}</span>
      <div className="skeleton" aria-hidden="true"><div /><div /><div /></div>
    </div>
  );
}

type OutputProps = {
  data?: DocumentResult;
  busy: boolean;
  stage: Stage | null;
  waking: boolean;
  error: string;
};

export function OutputPanel({ data, busy, stage, waking, error }: OutputProps) {
  const [tab, setTab] = useState<'read' | 'review'>('read');
  const [editing, setEditing] = useState(false);
  const [markdown, setMarkdown] = useState(data?.markdown ?? '');
  const [exporting, setExporting] = useState<string>();
  const [exportError, setExportError] = useState('');
  const viewport = useRef<HTMLDivElement>(null);
  const stats = data?.stats;

  function selectTab(next: 'read' | 'review') {
    setTab(next);
    if (viewport.current) viewport.current.scrollTop = 0;
  }

  async function exportDocument(format: 'pdf' | 'docx' | 'html') {
    if (!data) return;
    setExporting(format);
    setExportError('');
    try {
      if (format === 'html') {
        const { renderToStaticMarkup } = await import('react-dom/server');
        const definitions = data.glossary.length > 0 && <section lang="ar" dir="rtl"><h2>كلمات مهمة</h2>
          <dl>{data.glossary.map(({ term, definition }, i) => <div key={i}><dt>{term}</dt><dd>{definition}</dd></div>)}</dl>
        </section>;
        const html = renderToStaticMarkup(<html lang="ar" dir="rtl"><head><meta charSet="utf-8" />
          <title>مُيسَّر | Muyassar</title><style>{'body { max-width: 50rem; margin: 2rem auto; padding: 0 1rem; font: 20px/1.9 system-ui, sans-serif; color: #1F1B3D; } dt { font-weight: 700; } dd { margin-inline-start: 0; }'}</style>
        </head><body><ArabicMarkdown text={markdown} />{definitions}</body></html>);
        download(new Blob(['<!doctype html>', html], { type: 'text/html;charset=utf-8' }), format);
      } else {
        download(await renderFile(markdown, data.glossary, format), format);
      }
    } catch {
      setExportError('The download failed. Please try again.');
    } finally {
      setExporting(undefined);
    }
  }

  return (
    <section className="panel output-panel" aria-labelledby="output-title">
      <div className="panel-head">
        <h2 id="output-title">Output</h2>
        <div className="tabs" role="group" aria-label="Result view">
          <button type="button" aria-pressed={tab === 'read'} onClick={() => selectTab('read')}>Easy Read</button>
          <button type="button" aria-pressed={tab === 'review'} disabled={!data} onClick={() => selectTab('review')}>Review</button>
        </div>
      </div>

      <div className="output-body" ref={viewport} tabIndex={0} aria-label="Output content">
        {waking && <p className="notice" role="status">Starting the server. The first request can take up to a minute.</p>}
        {error && <div className="notice alert" role="alert"><CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" />{error}</div>}
        {data?.warnings.map((warning, index) => <p className="notice arabic" dir="rtl" lang="ar" key={index}>{warning}</p>)}

        {busy ? <Progress stage={stage} /> : data ? (
          <div className="output-content">
            {tab === 'review' ? <Review sections={data.sections} /> : editing ? (
              <textarea className="arabic edit-text" rows={12} lang="ar" dir="rtl" aria-label="Edit Easy Read text"
                value={markdown} onChange={event => setMarkdown(event.target.value)} />
            ) : <ArabicMarkdown text={markdown} />}
          </div>
        ) : <p className="output-placeholder">The simplified text will appear here.</p>}
      </div>

      <div className="panel-footer output-footer">
        {stats && <>
          <p className="result-status" role="status">
            {!stats.errors_found && <Check size={16} strokeWidth={1.75} aria-hidden="true" />}
            <span>
              {stats.errors_found
                ? `Verifier corrected ${stats.errors_found} ${stats.errors_found === 1 ? 'error' : 'errors'}`
                : 'Verified: no errors found'}
              {' · '}{stats.sections} {stats.sections === 1 ? 'section' : 'sections'}{' · '}{Math.round(stats.seconds)} s
            </span>
          </p>
          <div className="result-actions" role="group" aria-label="Output actions">
            {tab === 'read' && <button type="button" className="secondary" onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit'}</button>}
            {([['pdf', 'PDF'], ['docx', 'Word'], ['html', 'HTML']] as const).map(([format, label]) => (
              <button type="button" className="secondary" key={format} disabled={!!exporting} onClick={() => void exportDocument(format)}>
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />{exporting === format ? 'Preparing…' : label}
              </button>
            ))}
          </div>
        </>}
        {exportError && <p role="alert" className="export-error">{exportError}</p>}
      </div>
    </section>
  );
}

export function KeyTerms({ terms }: { terms: DocumentResult['glossary'] }) {
  return (
    <aside className="panel terms" aria-labelledby="terms-heading">
      <h2 id="terms-heading">Key terms</h2>
      {terms.length ? (
        <dl className="term-grid">
          {terms.map(({ term, definition }, index) => (
            <div className="term arabic" lang="ar" dir="rtl" key={index}>
              <dt>{term}</dt><dd>{definition}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="muted">No difficult terms in this text.</p>}
    </aside>
  );
}
