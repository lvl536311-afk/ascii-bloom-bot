'use strict';

const https = require('https');

/**
 * Простой клиент Telegram Bot API.
 * Поддерживает sendMessage, setWebhook, deleteWebhook, getUpdates.
 */
class TelegramBot {
  constructor(token) {
    if (!token) throw new Error('BOT_TOKEN не задан');
    this.token = token;
    this.base = `https://api.telegram.org/bot${token}`;
  }

  _request(method, path, body) {
    return new Promise((resolve, reject) => {
      const url = new URL(`${this.base}/${path}`);
      const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
      };
      if (body) {
        const data = JSON.stringify(body);
        opts.headers['Content-Length'] = Buffer.byteLength(data);
      }
      const req = https.request(url, opts, (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw || '{}'));
          } catch (e) {
            reject(new Error(`Bad Telegram response: ${raw}`));
          }
        });
      });
      req.on('error', reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  }

  sendMessage(chatId, text, options = {}) {
    return this._request('POST', 'sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: options.parse_mode || 'HTML',
      reply_markup: options.reply_markup,
      disable_web_page_preview: true,
    });
  }

  sendWebAppButton(chatId, text, webAppUrl, buttonText = '🎨 Открыть ASCII арт') {
    return this.sendMessage(chatId, text, {
      reply_markup: {
        inline_keyboard: [[{ text: buttonText, web_app: { url: webAppUrl } }]],
      },
    });
  }

  setWebhook(url) {
    return this._request('POST', 'setWebhook', { url });
  }

  deleteWebhook() {
    return this._request('POST', 'deleteWebhook', { drop_pending_updates: true });
  }

  getUpdates(offset, limit = 100, timeout = 30) {
    return this._request('POST', 'getUpdates', {
      offset,
      limit,
      timeout,
      allowed_updates: ['message'],
    });
  }
}

module.exports = { TelegramBot };
