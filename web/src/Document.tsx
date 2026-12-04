import { useState } from 'react';
import { diffLines } from 'diff';
import { motion } from 'framer-motion';
import { Check, ChevronDown, Download, Pencil } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { renderFile, type DocumentResult, type Section } from './api';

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
      <details><summary>Original text <ChevronDown size={16} /></summary><ArabicMarkdown text={section.source} /></details>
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

export function Results({ data, cached, reduced }: { data: DocumentResult; cached: boolean; reduced: boolean }) {
  const [tab, setTab] = useState<'read' | 'review'>('read');
  const [editing, setEditing] = useState(false);
  const [markdown, setMarkdown] = useState(data.markdown);
  const [exporting, setExporting] = useState<string>();
  const [exportError, setExportError] = useState('');
  const stats = data.stats;

  async function exportDocument(format: 'pdf' | 'docx' | 'html') {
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
    <motion.section className="results" aria-label="Simplification results" initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <div className="result-status">
        <span className={`verification ${stats.errors_found ? 'corrected' : ''}`}><Check size={15} />
          {stats.errors_found ? `Verifier fixed ${stats.errors_found} issues` : 'Verified · no errors found'}
        </span>
        <span>{stats.sections} {stats.sections === 1 ? 'section' : 'sections'} · {stats.seconds.toFixed(1)} s</span>
        {cached && <span className="saved-label">Saved example</span>}
      </div>
      <div className="results-grid">
        <article className="paper-card output-card">
          <div className="result-tabs" role="group" aria-label="Result view">
            <button type="button" aria-pressed={tab === 'read'} onClick={() => setTab('read')}>Easy Read</button>
            <button type="button" aria-pressed={tab === 'review'} onClick={() => setTab('review')}>Review</button>
          </div>
          {tab === 'review' ? <Review sections={data.sections} /> : editing
            ? <textarea className="arabic edit-text" rows={12} lang="ar" dir="rtl" aria-label="Edit Easy Read text" value={markdown} onChange={event => setMarkdown(event.target.value)} />
            : <ArabicMarkdown text={markdown} />}
          <div className="result-actions">
            {tab === 'read' && <button type="button" className="pill outline" onClick={() => setEditing(!editing)}><Pencil size={15} />{editing ? 'Done editing' : 'Edit'}</button>}
            <div className="download-group" role="group" aria-label="Download format">
              {([['pdf','PDF'], ['docx','Word'], ['html','HTML']] as const).map(([format, label]) => (
                <button type="button" key={format} disabled={!!exporting} onClick={() => void exportDocument(format)}><Download size={15} />{exporting === format ? 'Preparing…' : label}</button>
              ))}
            </div>
          </div>
          {exportError && <p role="alert" className="export-error">{exportError}</p>}
        </article>
        <Keywords terms={data.glossary} reduced={reduced} />
      </div>
    </motion.section>
  );
}

export function Keywords({ terms, reduced }: { terms: DocumentResult['glossary'] | null; reduced: boolean }) {
  return (
    <aside className="paper-card keywords">
      <h3>Key words</h3>
      {terms?.length === 0 && <p className="muted">No difficult words in this text.</p>}
      {terms === null && <p className="muted">Difficult words and their meanings will appear here.</p>}
      {terms?.map(({ term, definition }, index) => (
        <motion.div className="term arabic" lang="ar" dir="rtl" key={index}
          initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0 : index * 0.06 }}>
          {term && <strong>{term}</strong>}<p>{definition}</p>
        </motion.div>
      ))}
    </aside>
  );
}
