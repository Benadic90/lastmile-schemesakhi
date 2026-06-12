import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { health } from './health.js';
import { whatsappWebhook } from './whatsapp-webhook.js';

const app = new Hono();
app.route('/api/health', health);
app.route('/api/whatsapp-webhook', whatsappWebhook);
app.get('/', (c) =>
  c.text(
    [
      'LastMile / SchemeSakhi - P1 dev server',
      '',
      '  GET  /api/health',
      '  GET  /api/whatsapp-webhook  (Meta handshake)',
      '  POST /api/whatsapp-webhook  (inbound messages)',
      '',
    ].join('\n'),
  ),
);

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => {
  console.log(`[lastmile] listening on http://localhost:${port}`);
});
