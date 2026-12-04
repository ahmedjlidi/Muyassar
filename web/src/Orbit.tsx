import { FileText, ListChecks, PenLine, ShieldCheck, Sparkles, Check } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Stage } from './api';

export const pipeline = [
  { label: 'Read', Icon: FileText, text: 'Read pasted text or extract Arabic text from an uploaded document.' },
  { label: 'Plan', Icon: ListChecks, text: 'Identify the readers and the information they need to keep.' },
  { label: 'Write', Icon: PenLine, text: 'Rewrite the source in Arabic using the Easy Read rules.' },
  { label: 'Verify', Icon: ShieldCheck, text: 'Check facts against the source and correct critical errors.' },
];

const nodeFor: Record<Stage, number> = { extract: 0, plan: 1, write: 2, verify: 3, fix: 3, format: 4 };
const stageLabel: Record<Stage, string> = {
  extract: 'Reading the source', plan: 'Planning the rewrite', write: 'Writing in Easy Read Arabic',
  verify: 'Checking against the source', fix: 'Correcting issues', format: 'Formatting the result',
};

export function Orbit({ stage, complete, reduced }: { stage: Stage | null; complete: boolean; reduced: boolean }) {
  const active = stage ? nodeFor[stage] : -1;
  return (
    <div className="orbit-wrap">
      <div className="orbit" aria-hidden="true">
        <span className="orbit-ring" />
        <span className="orbit-inner" />
        <span className="orbit-axis axis-x" />
        <span className="orbit-axis axis-y" />
        <span className={`orbit-core ${active === 4 ? 'active' : ''}`}><Sparkles size={30} strokeWidth={1.6} /></span>
        {pipeline.map(({ label, Icon }, index) => {
          const selected = active === index;
          return (
            <div className={`orbit-node node-${index}`} key={label}>
              <motion.span
                className={`node-disc ${selected ? 'active' : ''}`}
                animate={{ scale: !selected || reduced ? 1 : [1.12, 1.2, 1.12] }}
                transition={selected && !reduced ? { duration: 1.45, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
              >
                <Icon size={22} strokeWidth={1.8} />
                {(complete || index < active) && <span className="node-check"><Check size={10} strokeWidth={3} /></span>}
              </motion.span>
              <span className="node-label">{label}</span>
            </div>
          );
        })}
      </div>
      <span className="sr-only" role="status">{stage ? stageLabel[stage] : complete ? 'Simplification complete' : ''}</span>
    </div>
  );
}
