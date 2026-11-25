import { errors } from '@elastic/elasticsearch';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { elasticsearchClient } from '../config/elasticsearch';

export const EMAILS_INDEX = 'emails';

export interface EmailSearchDocument {
  id: string;
  userId: string;
  campaignId: string;
  senderEmail: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  previewUrl?: string | null;
  scheduledAt: string | Date;
  sentAt?: string | Date | null;
}

export interface SearchEmailsParams {
  userId: string;
  q?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface SearchEmailsResult {
  items: EmailSearchDocument[];
  total: number;
  tookMs: number;
}

function searchIsEnabled(): boolean {
  return env.ELASTICSEARCH_ENABLED === 'true';
}

export async function ensureEmailsIndex(): Promise<void> {
  if (!searchIsEnabled()) return;
  try {
    const exists = await elasticsearchClient.indices.exists({ index: EMAILS_INDEX });
    if (!exists) {
      await elasticsearchClient.indices.create({
        index: EMAILS_INDEX,
        mappings: {
          properties: {
            id: { type: 'keyword' },
            userId: { type: 'keyword' },
            campaignId: { type: 'keyword' },
            senderEmail: { type: 'keyword' },
            status: { type: 'keyword' },
            previewUrl: { type: 'keyword' },
            recipient: {
              type: 'text',
              fields: { keyword: { type: 'keyword' } },
            },
            subject: { type: 'text' },
            body: { type: 'text' },
            scheduledAt: { type: 'date' },
            sentAt: { type: 'date' },
          },
        },
      });
      console.log(`Created Elasticsearch index: ${EMAILS_INDEX}`);
    }
  } catch (err: any) {
    console.warn(`ensureEmailsIndex warning: ${err.message}`);
  }
}

export async function bulkIndexEmails(docs: EmailSearchDocument[]): Promise<void> {
  if (!searchIsEnabled() || !docs || docs.length === 0) return;

  const CHUNK_SIZE = 500;
  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const chunk = docs.slice(i, i + CHUNK_SIZE);
    try {
      const operations = chunk.flatMap((doc) => [
        { create: { _index: EMAILS_INDEX, _id: doc.id } },
        {
          id: doc.id,
          userId: doc.userId,
          campaignId: doc.campaignId,
          senderEmail: doc.senderEmail,
          recipient: doc.recipient,
          subject: doc.subject,
          body: doc.body,
          status: doc.status,
          previewUrl: doc.previewUrl || null,
          scheduledAt: doc.scheduledAt instanceof Date ? doc.scheduledAt.toISOString() : doc.scheduledAt,
          sentAt: doc.sentAt instanceof Date ? doc.sentAt.toISOString() : doc.sentAt || null,
        },
      ]);

      await elasticsearchClient.bulk({ operations, refresh: false });
    } catch (err: any) {
      console.warn(`bulkIndexEmails batch failed: ${err.message}`);
    }
  }
}

export async function updateEmailInIndex(
  id: string,
  fields: Partial<EmailSearchDocument>,
  refresh = false
): Promise<void> {
  if (!searchIsEnabled()) return;
  try {
    const doc: Record<string, any> = { ...fields };
    if (doc.scheduledAt instanceof Date) {
      doc.scheduledAt = doc.scheduledAt.toISOString();
    }
    if (doc.sentAt instanceof Date) {
      doc.sentAt = doc.sentAt.toISOString();
    }

    await elasticsearchClient.update({
      index: EMAILS_INDEX,
      id,
      doc,
      refresh,
      retry_on_conflict: 3,
    });
  } catch (error) {
    if (!(error instanceof errors.ResponseError) || error.statusCode !== 404) return;

    const message = await prisma.email.findUnique({
      where: { id },
      select: {
        campaignId: true, recipient: true, subject: true, body: true, status: true,
        scheduledAt: true, sentAt: true, previewUrl: true,
        campaign: { select: { userId: true } },
        sender: { select: { email: true } },
      },
    });
    if (!message) return;
    const { campaign, sender, ...fields } = message;
    const document = { ...fields, id, userId: campaign.userId, senderEmail: sender.email };
    await elasticsearchClient.update({
      index: EMAILS_INDEX,
      id,
      doc: document,
      doc_as_upsert: true,
      refresh,
      retry_on_conflict: 3,
    });
  }
}

export async function removeEmailFromIndex(id: string): Promise<void> {
  if (!searchIsEnabled()) return;
  try {
    await elasticsearchClient.delete({ index: EMAILS_INDEX, id, refresh: true });
  } catch {}
}

export async function searchEmails(params: SearchEmailsParams): Promise<SearchEmailsResult> {
  const startTime = Date.now();
  const { userId, q, status, page = 1, limit = 20 } = params;
  if (!searchIsEnabled()) {
    return { items: [], total: 0, tookMs: 0 };
  }

  try {
    const filter: any[] = [{ term: { userId } }];
    if (status && status !== 'all') {
      filter.push({ term: { status: status.toUpperCase() } });
    }

    let queryClause: any;
    if (q && q.trim().length > 0) {
      queryClause = {
        bool: {
          must: [
            {
              multi_match: {
                query: q.trim(),
                fields: [
                  'recipient^3',
                  'recipient.keyword^4',
                  'subject^2',
                  'body',
                  'senderEmail^2',
                ],
                fuzziness: 'AUTO',
                prefix_length: 2,
              },
            },
          ],
          filter,
        },
      };
    } else {
      queryClause = {
        bool: {
          must: [{ match_all: {} }],
          filter,
        },
      };
    }

    const from = Math.max(0, (page - 1) * limit);
    const result = await elasticsearchClient.search({
      index: EMAILS_INDEX,
      from,
      size: limit,
      query: queryClause,
      sort: [{ scheduledAt: 'desc' }],
    });

    const tookMs = Date.now() - startTime;
    const items = result.hits.hits.map((hit) => hit._source as EmailSearchDocument);
    const total =
      typeof result.hits.total === 'number'
        ? result.hits.total
        : result.hits.total?.value ?? items.length;

    return { items, total, tookMs };
  } catch (err: any) {
    console.warn(`searchEmails error: ${err.message}`);
    return {
      items: [],
      total: 0,
      tookMs: Date.now() - startTime,
    };
  }
}
