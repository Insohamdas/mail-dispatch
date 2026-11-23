import { Client } from '@elastic/elasticsearch';
import { env } from './env';

export const elasticsearchClient = new Client({
  node: env.ELASTICSEARCH_URL,
  maxRetries: 3,
  requestTimeout: 5000,
});

export const elasticClient = elasticsearchClient;

export async function checkElasticsearch(): Promise<boolean> {
  try {
    const health = await elasticsearchClient.cluster.health();
    return health.status !== 'red';
  } catch (err: any) {
    console.warn(`Elasticsearch connection check failed: ${err.message}`);
    return false;
  }
}
