# Cine: a tiny call sheet

A call sheet tells everyone on a film shoot where to be and when. Cine is the smallest useful version of one: enter the shoot day, add scenes and cast, and share a clean sheet that anyone can open on their phone, in time order.

| Phone: shoot day | Phone: call sheet | Desktop: edit with live preview |
| --- | --- | --- |
| ![Shoot day form](docs/screenshots/phone-shoot-day.png) | ![Call sheet on a phone](docs/screenshots/phone-call-sheet.png) | ![Desktop editor](docs/screenshots/desktop-editor.png) |

## What it does

- **Shoot day:** production name, date, location and general call time.
- **Scenes:** scene number, short description and time. **Cast:** name, character and call time.
- **The call sheet:** one timeline with the crew call, each cast call and each scene, sorted by time. When two things share a time, crew comes first, then cast, then the scene.
- **Saving:** everything is kept in the browser (`localStorage`). There's no sign-in and no database.
- **Share:** "Share link" makes a link that holds the whole sheet, so anyone can open it read-only without an account. Phones open the native share menu. "Copy text" gives a plain-text version for group chats.
- **Print:** a one-page, black-on-white layout with no buttons or navigation.
- **AI paste helper:** paste a scene list in any layout (an email, a breakdown or a chat message), and an AI model on Groq turns it into scenes with numbers and 24-hour times. It lists anything it couldn't place instead of dropping it. Without an API key, or if the AI is unreachable, a built-in rule-based parser takes over, so the feature always works.
- **Layouts:** on phones, a bottom tab bar switches between Shoot day, Scenes and cast, and Call sheet. On desktop (1024 px and wider), the editor sits beside a live preview of the sheet.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add GROQ_API_KEY for the AI helper
npm run dev                  # http://localhost:3000
npm test                     # 28 tests (Vitest + Testing Library)
npm run lint && npm run build
```

**Deploy:** import the repository on Vercel, and add `GROQ_API_KEY` under Environment Variables if you want the AI helper (a free key from [console.groq.com/keys](https://console.groq.com/keys)). GitHub Actions runs lint, tests and a build on every push (`.github/workflows/ci.yml`).
