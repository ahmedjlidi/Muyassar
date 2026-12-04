import type { Client } from '@gradio/client';

export type Stage = 'extract' | 'plan' | 'write' | 'verify' | 'fix' | 'format';
export const stages: Stage[] = ['extract', 'plan', 'write', 'verify', 'fix', 'format'];
export type Term = { term: string; definition: string };
export type Issue = { quote: string; misreading: string; correct: string };
export type Section = {
  source: string;
  readers: string;
  needs: string[];
  left_out: string[];
  errors: Issue[];
  draft: string;
  final: string;
};
export type DocumentResult = {
  ok: true;
  error: null;
  warnings: string[];
  markdown: string;
  glossary: Term[];
  sections: Section[];
  stats: { seconds: number; sections: number; errors_found: number; model_calls: number };
};
export type Example = DocumentResult & { input_text?: string; input_image?: string };

const space = import.meta.env.VITE_SPACE_ID || 'AhmedJlidi/muyassar';
let connection: Promise<Client> | undefined;

function connect() {
  connection ??= import('@gradio/client').then(({ Client }) =>
    Client.connect(space, { events: ['data', 'status'] })).catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

const serverErrors: Record<string, string> = {
  missing_key: 'The demo server is not configured. Please try again later.',
  rate_limited: 'Too many requests right now. Please wait a minute and try again.',
  bad_file: "We couldn't read this file. Try a PDF, Word file or image.",
  empty_text: 'Paste some Arabic text to simplify.',
  server_error: "The server couldn't simplify this document. Please try again.",
};

export async function simplify(
  input: string | File,
  onStage: (stage: Stage) => void,
  onWake: (show: boolean) => void,
) {
  onWake(true);
  try {
    const [client, { handle_file }] = await Promise.all([connect(), import('@gradio/client')]);
    const job = typeof input === 'string'
      ? client.submit('/simplify_text', [input])
      : client.submit('/simplify_file', [handle_file(input)]);
    for await (const event of job) {
      if (event.type === 'status') {
        if (event.stage === 'error') {
          const rateLimited = /429|rate.limit/i.test(typeof event.message === 'string' ? event.message : '');
          return { ok: false, message: rateLimited ? serverErrors.rate_limited : "Can't reach the server." } as const;
        }
        if (event.stage === 'generating') onWake(false);
        for (const item of event.progress_data ?? []) {
          const stage = item.desc as Stage;
          if (stages.includes(stage)) {
            onWake(false);
            onStage(stage);
          }
        }
      }
      if (event.type === 'data') {
        const [payload] = event.data as [DocumentResult | { ok: false; error: string }];
        if (!payload.ok) return { ok: false, message: serverErrors[payload.error] ?? serverErrors.server_error } as const;
        return { ok: true, document: payload } as const;
      }
    }
  } catch {
    connection = undefined;
  } finally {
    onWake(false);
  }
  return { ok: false, message: "Can't reach the server." } as const;
}

export async function renderFile(markdown: string, glossary: Term[], format: 'pdf' | 'docx') {
  const client = await connect();
  const response = await client.predict('/render', [markdown, glossary, format]);
  const [{ url }] = response.data as [{ url: string }];
  const file = await fetch(url);
  if (!file.ok) throw new Error('Download failed');
  return file.blob();
}
