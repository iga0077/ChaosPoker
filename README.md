# Chaos Poker

Мультиплеерный покер с режимами хаоса.

**Игра:** https://iga0077.github.io/ChaosPoker/

## Файлы

| Файл | Назначение |
|------|------------|
| `src/App.jsx` | Версия для GitHub / Vite |
| `canvas-app.jsx` | Копия для Gemini Canvas (глобальные `__firebase_config`, `__app_id`) |
| `app.jsx` | Исходник (можно синхронизировать с canvas-app) |

## Локальная разработка

```bash
cp .env.example .env   # заполнить значениями из Firebase Console
npm install
npm run dev
```

## Деплой (GitHub Pages)

В репозитории **Settings → Secrets and variables → Actions** добавьте secrets (те же имена, что в `.env.example`):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_APP_ID` — значение `chaospoker` (путь в Firestore, не путать с Firebase Web App ID)

Push в `main` запускает сборку и публикацию.

## Firebase

1. **Authentication** → Anonymous — включён
2. **Authorized domains** → `iga0077.github.io`, `localhost`
3. **Firestore rules** — см. план в репозитории / документацию

Путь комнат: `artifacts/chaospoker/public/data/rooms/{код}`
