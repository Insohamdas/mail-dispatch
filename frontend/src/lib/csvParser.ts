import Papa from 'papaparse';
import { ParsedRecipient } from '../types';

export interface ParseResult {
  recipients: ParsedRecipient[];
  detectedCount: number;
  duplicateCount: number;
  variables: string[];
  detectedVariables: string[];
}

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

async function readFileText(file: File | Blob | string | { name: string; text?: () => Promise<string> }): Promise<string> {
  if (typeof file === 'string') return file;
  if ('text' in file && typeof file.text === 'function') {
    return await file.text();
  }
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || '');
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file as File);
    } else {
      reject(new Error('FileReader not supported in this environment'));
    }
  });
}

export async function parseRecipientsFile(
  file: File | Blob | string | { name: string; text?: () => Promise<string> }
): Promise<ParseResult> {
  const isTxt =
    typeof file === 'string'
      ? false
      : 'name' in file && typeof file.name === 'string'
      ? file.name.endsWith('.txt')
      : false;
  const content = await readFileText(file);

  if (isTxt) {
    const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const seen = new Set<string>();
    const recipients: ParsedRecipient[] = [];
    let duplicates = 0;

    for (const line of lines) {
      const emailMatch = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      if (emailMatch) {
        const email = emailMatch[0].toLowerCase();
        if (seen.has(email)) {
          duplicates++;
        } else {
          seen.add(email);
          recipients.push({ email });
        }
      }
    }

    return {
      recipients,
      detectedCount: recipients.length,
      duplicateCount: duplicates,
      variables: [],
      detectedVariables: [],
    };
  }

  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(content, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data;
        if (!rows || rows.length === 0) {
          return resolve({
            recipients: [],
            detectedCount: 0,
            duplicateCount: 0,
            variables: [],
            detectedVariables: [],
          });
        }

        const headers = results.meta.fields || [];
        const emailCol =
          headers.find((h) => /^(email|e-mail|recipient|to)$/i.test(h)) ||
          headers.find((h) => /email|e-mail|recipient|to/i.test(h)) ||
          headers.find((h) =>
            rows.some((r) => r[h] && EMAIL_REGEX.test(r[h].trim()))
          );

        if (!emailCol) {
          return reject(new Error('Could not identify an email column in the uploaded file'));
        }

        const detectedVariables = headers.filter((h) => h !== emailCol);
        const seen = new Set<string>();
        const recipients: ParsedRecipient[] = [];
        let duplicates = 0;

        for (const row of rows) {
          const rawEmail = row[emailCol]?.trim();
          if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) continue;

          const email = rawEmail.toLowerCase();
          if (seen.has(email)) {
            duplicates++;
            continue;
          }

          seen.add(email);

          const variables: Record<string, string> = {};
          for (const varName of detectedVariables) {
            if (row[varName] !== undefined && row[varName] !== null) {
              variables[varName] = String(row[varName]).trim();
            }
          }

          recipients.push({ email, variables });
        }

        resolve({
          recipients,
          detectedCount: recipients.length,
          duplicateCount: duplicates,
          variables: detectedVariables,
          detectedVariables,
        });
      },
      error: (err: any) => reject(new Error(`CSV parse error: ${err.message}`)),
    });
  });
}
