# Первый запуск: GitHub + Firebase

## Про пункт 6 — `VITE_APP_ID` (не путать с Firebase App ID)

В Firebase Console у вас есть **Web App ID** вида `1:575398296118:web:5e3de3b75cf0faf51db697` — он идёт в `VITE_FIREBASE_APP_ID`.

**`VITE_APP_ID`** — это другое: просто **имя папки** в Firestore, куда пишутся комнаты:

```
artifacts / chaospoker / public / data / rooms / ABC123
            ^^^^^^^^^^
            это VITE_APP_ID
```

Можно оставить `chaospoker`. Менять имеет смысл только если хотите отделить данные от другого приложения в том же Firebase-проекте.

---

## Что уже сделано в папке проекта

- `src/App.jsx` — версия для GitHub (Vite + `.env`)
- `canvas-app.jsx` — копия для Gemini Canvas (как `app.jsx`)
- `.github/workflows/deploy.yml` — сборка и GitHub Pages
- `firestore.rules` — правила для вставки в Firebase Console

---

## Шаг 1: Firebase Console

1. **Authentication → Sign-in method** → Anonymous — **включён**
2. **Authentication → Settings → Authorized domains** → добавить:
   - `iga0077.github.io`
   - `localhost`
3. **Firestore → Rules** → вставить содержимое `firestore.rules` → **Publish**

---

## Шаг 2: Установить Node.js (для локальной проверки)

https://nodejs.org/ — LTS, после установки перезапустить терминал.

```powershell
cd "d:\Мои програмки\ChaosPoker"
npm install
npm run dev
```

Файл `.env` уже создан локально (не попадёт в git).

---

## Шаг 3: Починить Git (сейчас ошибка gitconfig)

При запуске: `fatal: bad config line 1 in file C:/Program Files/Git/etc/gitconfig`

Варианты:
- Переустановить **Git for Windows** (Repair)
- Или открыть `C:\Program Files\Git\etc\gitconfig` от администратора и исправить первую строку (должна быть валидная INI-секция `[section]`)

Проверка: `git --version`

---

## Шаг 4: GitHub CLI — войти

```powershell
gh auth login
```

Выбрать: GitHub.com → HTTPS → Login with browser.

Проверка: `gh auth status`

---

## Шаг 5: Secrets в репозитории (для деплоя)

https://github.com/iga0077/ChaosPoker/settings/secrets/actions → **New repository secret**

| Secret | Значение |
|--------|----------|
| `VITE_FIREBASE_API_KEY` | из firebase.txt |
| `VITE_FIREBASE_AUTH_DOMAIN` | `chaos-poker.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `chaos-poker` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `chaos-poker.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `575398296118` |
| `VITE_FIREBASE_APP_ID` | `1:575398296118:web:5e3de3b75cf0faf51db697` |
| `VITE_APP_ID` | `chaospoker` |

---

## Шаг 6: Первый push

```powershell
cd "d:\Мои програмки\ChaosPoker"
git init
git add .
git commit -m "Initial: Vite + GitHub Pages + Firebase"
git branch -M main
git remote add origin https://github.com/iga0077/ChaosPoker.git
git push -u origin main
```

После push: **Actions** на GitHub → дождаться зелёной галочки.

Игра: **https://iga0077.github.io/ChaosPoker/**

---

## Синхронизация с Canvas

При правках в Cursor обновляйте оба файла:
- `src/App.jsx` — для GitHub (Firebase из `.env`)
- `canvas-app.jsx` — для Canvas (глобальные `__firebase_config` / `__app_id`)
