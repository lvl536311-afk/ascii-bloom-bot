# ASCII Bloom — Telegram бот + мини-апп с живым ASCII-артом

При запуске мини-аппа из бота открывается анимированный ASCII-арт: центральный цветок пульсирует и переливается всеми цветами радуги, а при тапе из точки касания разлетаются цветные частицы — «живой распускающийся цвет».

## Структура

```
ascii-bloom-bot/
├── src/server.js   # HTTP-сервер + бота (вебхук или長 опрос)
├── src/bot.js      # клиент Telegram Bot API
├── public/
│   ├── index.html  # мини-апп
│   ├── style.css   # стили
│   └── app.js      # анимация ASCII-арта (Canvas-free, только DOM)
├── .env.example    # шаблон переменных окружения
├── .gitignore
├── package.json
└── README.md
```

## Быстрый старт (локально)

```powershell
cd C:\Users\Коля\ascii-bloom-bot
copy .env.example .env
npm install
npm start
```

Открой `http://localhost:3000` — мини-апп работает в браузере.

## Подключение к Telegram-боту

1. Напиши [@BotFather](https://t.me/BotFather), создай бота (`/newbot`) и получи токен.
2. Запиши токен в `.env`:
   ```
   BOT_TOKEN=123456:ABC-DEF...
   ```
3. Для мини-аппа нужен **HTTPS**. Локально используй [ngrok](https://ngrok.com):
   ```powershell
   ngrok http 3000
   ```
   Скопируй выданный `https://...` адрес в `.env` как `PUBLIC_URL`.
4. Запусти сервер (`npm start`). Бот установит вебхук автоматически.
5. Напиши своему боту `/start` — придет кнопка **🎨 Открыть ASCII арт**, которая открывает мини-апп.

Если `PUBLIC_URL` не задан, бот работает в режиме長 опроса (polling) — кнопку мини-аппа нельзя открыть напрямую без HTTPS, но сам арт работает по `http://localhost:3000`.

## Деплой на Render

1. Залей код на GitHub.
2. Создай сервис **Web Service** на [render.com](https://render.com), подключи репозиторий.
3. Переменные окружения:
   - `NODE_VERSION` = `20`
   - `BOT_TOKEN` = токен от BotFather
   - `PUBLIC_URL` = `https://твой-сервис.onrender.com`
4. Render использует `render.yaml` (если есть) или команды:
   - Build: `npm install`
   - Start: `npm start`

## Как это работает

- `src/server.js` — Express-сервер отдаёт `public/index.html` как мини-апп и принимает вебхуки от Telegram.
- `src/bot.js` — отправляет сообщение с `web_app`-кнопкой при команде `/start`.
- `public/app.js` — анимация: сетка моноширинных символов, центральный цветок, пульсирующий и переливающий цветом, plus particules, разлетающиеся при тапе. Цвет каждого символа считается через `hsl()`, поэтому арт выглядит цветным и живым.

## Лицензия

MIT
