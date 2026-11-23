import Papa from 'papaparse';

export interface ParsedLead {
  email: string;
  variables: Record<string, string>;
}

export interface CsvParseResult {
  leads: ParsedLead[];
  detectedVariables: string[];
  totalParsed: number;
}

export function parseLeadCsv(file: File): Promise<CsvParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data;
        if (!rows || rows.length === 0) {
          return resolve({ leads: [], detectedVariables: [], totalParsed: 0 });
        }

        const headers = results.meta.fields || [];
        const emailCol = headers.find((h) => /email|e-mail|recipient/i.test(h)) || headers[0];
        const variableHeaders = headers.filter((h) => h !== emailCol);

        const leads: ParsedLead[] = [];

        for (const row of rows) {
          const emailVal = row[emailCol]?.trim();
          if (emailVal && emailVal.includes('@')) {
            const variables: Record<string, string> = {};
            for (const key of variableHeaders) {
              variables[key] = (row[key] || '').trim();
            }

            leads.push({
              email: emailVal,
              variables,
            });
          }
        }

        resolve({
          leads,
          detectedVariables: variableHeaders,
          totalParsed: leads.length,
        });
      },
      error: (err) => reject(err),
    });
  });
}

