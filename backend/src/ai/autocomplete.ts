import { Router, Request, Response } from 'express';
import OpenAI from 'openai';
import { env } from '../config/env';

export const aiRouter = Router();

const openai = env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: env.OPENAI_API_KEY })
  : null;

aiRouter.post('/autocomplete', async (req: Request, res: Response) => {
  const { currentText, subject } = req.body;

  if (!currentText || typeof currentText !== 'string' || currentText.trim().length < 3) {
    return res.json({ suggestion: '' });
  }

  if (!openai) {
    const text = currentText.trim();
    let mockSuggestion = '';

    if (text.endsWith('I wanted to')) {
      mockSuggestion = ' touch base regarding your recent growth initiatives.';
    } else if (text.endsWith('Looking forward to')) {
      mockSuggestion = ' hearing your thoughts on this.';
    } else if (text.endsWith('Let me know if')) {
      mockSuggestion = ' you have 10 minutes next Tuesday for a quick chat.';
    } else if (text.endsWith('Would you be open to')) {
      mockSuggestion = ' a brief introductory call this week?';
    } else if (text.endsWith('Best,')) {
      mockSuggestion = '\nGrowth Team';
    }

    return res.json({ suggestion: mockSuggestion });
  }

  try {
    const prompt = `You are a cold email smart compose assistant. Complete the user's sentence concisely.
Rules:
1. Return ONLY the completion text that continues directly from the end of the input.
2. Do not repeat words already written.
3. Keep the suggestion under 12 words.
4. Keep the tone natural and informal.

Subject: ${subject || 'Outreach'}
Draft so far: "${currentText}"

Completion:`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 25,
      temperature: 0.3,
    });

    const suggestion = response.choices[0]?.message?.content?.trim() || '';
    return res.json({ suggestion });
  } catch {
    return res.json({ suggestion: '', error: 'AI unavailable' });
  }
});

aiRouter.post('/voice-compose', async (req: Request, res: Response) => {
  const { transcript, detectedVariables } = req.body;

  if (!transcript || typeof transcript !== 'string') {
    return res.status(400).json({ error: 'Voice transcript is required' });
  }

  if (!openai) {
    return res.json({
      subject: 'Quick question for {{firstName}}',
      body: `Hey {{firstName}},\n\nCaught your profile and wanted to reach out. ${transcript}\n\nWould you be open to a quick 5-min chat next week?\n\nBest,\nSoham`,
    });
  }

  try {
    const prompt = `You are an expert cold email copywriter. Transform this spoken voice transcript into a concise, informal, human cold email template.
Use personalization variables like {{firstName}} and {{company}} where appropriate.

Spoken transcript:
"${transcript}"

Detected CSV variables: ${JSON.stringify(detectedVariables || ['firstName', 'company'])}

Output in JSON format with two keys:
{
  "subject": "informal, lower-case or natural subject line",
  "body": "email body text with variable placeholders"
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.5,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(content);

    return res.json({
      subject: parsed.subject || 'Quick question',
      body: parsed.body || transcript,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate email template: ' + err.message });
  }
});
