'use strict';

const express = require('express');
const path = require('path');
const { TelegramBot } = require('./bot');

require('dotenv').config();

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const PUBLIC_URL = process.env.PUBLIC_URL || '';
const WEBAPP_URL = process.env.WEBAPP_URL || PUBLIC_URL || `http://localhost:${PORT}`;

/* Ссылка с уникальной меткой времени: Telegram WebView не отдаёт старую версию из кэша */
function freshWebAppUrl(url) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${Date.now()}`;
}

if (!BOT_TOKEN) {
  console.warn('⚠️  BOT_TOKEN не задан — бот не запустится. Заполни .env');
}

const bot = BOT_TOKEN ? new TelegramBot(BOT_TOKEN) : null;
const app = express();

// Статика мини-аппа
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());

// Сама мини-апп-страница
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Health
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Вебхук Telegram (если задан PUBLIC_URL)
if (bot && PUBLIC_URL) {
  const webhookPath = `/webhook/${BOT_TOKEN.split(':')[0]}`;
  app.post(webhookPath, express.json(), async (req, res) => {
    try {
      await handleUpdate(req.body);
      res.json({ ok: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false });
    }
  });
}

/**
 * Обработка одного входящего обновления.
 */
async function handleUpdate(update) {
  const message = update.message;
  if (!message || !message.text) return;

  const chatId = message.chat.id;
  const text = message.text.trim();

  if (text === '/start') {
    await bot.sendWebAppButton(
      chatId,
      '<b>Любимой Лере❤️</b>\nнажми ниже',
      freshWebAppUrl(WEBAPP_URL),
      'Открыть Сюрприз'
    );
  } else if (text === '/help') {
    await bot.sendMessage(
      chatId,
      '<b>Команды:</b>\n/start — открыть мини-апп с ASCII артом\n/help — эта справка'
    );
  }
}

/**
 * 长 опрос (fallback, если нет PUBLIC_URL/вебхука).
 */
async function poll() {
  if (!bot) return;
  let offset = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const res = await bot.getUpdates(offset);
      if (res.ok && res.result) {
        for (const upd of res.result) {
          offset = upd.update_id + 1;
          await handleUpdate(upd);
        }
      }
    } catch (e) {
      console.error('poll error', e.message);
    }
  }
}

const server = app.listen(PORT, async () => {
  console.log(`🖥  Сервер на http://localhost:${PORT}`);
  if (bot && PUBLIC_URL) {
    const webhookUrl = `${PUBLIC_URL}/webhook/${BOT_TOKEN.split(':')[0]}`;
    try {
      await bot.setWebhook(webhookUrl);
      console.log(`🪝 Вебхук установлен: ${webhookUrl}`);
    } catch (e) {
      console.error('Не удалось установить вебхук:', e.message);
    }
  }
  if (bot && !PUBLIC_URL) {
    console.log('🔁 PUBLIC_URL не задан — запущен длинный опрос (polling)');
    poll();
  }
});

module.exports = app;
