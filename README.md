# Notion AutoLang

Sets the language of Notion code blocks automatically while you write.

![AutoLang in Notion: a Python snippet is typed into a Plain Text code block, then AutoLang sets its language to Python](docs/autolang-demo.gif)

▶ **[Watch the full demo](https://notion-autolang.vercel.app/#demo)** on the website.

## Install

Get AutoLang from the **[Chrome Web Store](https://chromewebstore.google.com/detail/nnmaabjpgbadihiihdillmfnefjdfheh)**, pin it to your toolbar, then click its icon and choose **Connect Notion**. Pick the pages AutoLang may use, and code blocks on those pages get their language set as you write.

The rest of this README is for running AutoLang from source.

The repo is an npm workspace with three parts:

| Folder | What it is |
|---|---|
| `backend/` | Express API: Notion sign-in (OAuth), language detection, `POST /pages/:pageId/sync`, which sets the language of new and edited code blocks, and the public `POST /detect` behind the website's playground |
| `extension/` | Chrome extension: watches Notion pages and asks the backend to sync when you pause typing |
| `frontend/` | The website (React + Vite), deployed on Vercel |

## Run it locally

You need Node.js 22 or newer, Chrome, and a Notion account.

### 1. Install

From the repo root:

```bash
npm install
```

This installs all three parts.

### 2. Create your own Notion integration

Each developer uses their own integration, so you never need anyone else's secrets.

1. Go to <https://www.notion.so/profile/integrations> and click **New integration**.
2. Choose a **Public** integration (Public is what enables OAuth sign-in).
3. Under capabilities, allow **Read content** and **Update content**.
4. Add this **redirect URI**: `http://localhost:3000/auth/notion/callback`
5. Copy the **OAuth client ID** and **OAuth client secret**.

### 3. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Fill in `backend/.env`:

- `NOTION_CLIENT_ID` and `NOTION_CLIENT_SECRET`: from step 2.
- `SESSION_SECRET`: any long random string, for example the output of
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- Leave the rest as they are. `NOTION_API_KEY` and `NOTION_PAGE_ID` are only for the dev scripts.

`backend/.env` is ignored by git. Never commit it.

### 4. Start the backend

```bash
npm start --prefix backend
```

It runs on <http://localhost:3000>. Check <http://localhost:3000/health>.

### 5. Load the extension

If you also have AutoLang from the Chrome Web Store, turn that copy off while you test, so only one copy watches your pages. To make this copy use your local backend, set `API_URL` in `extension/src/config.js` to `http://localhost:3000` (it points at the deployed backend by default) and don't commit that change.

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension/` folder.
3. Pin it from Chrome's puzzle-piece menu so its icon stays visible.

### 6. Connect your Notion workspace

Click the AutoLang icon, then **Connect Notion**. Choose the pages AutoLang may use and approve. The popup and the icon's badge show whether you're connected; a `!` on the icon means something needs you.

You stay connected as long as you use AutoLang at least once every 7 days. Running locally, the backend keeps sessions in memory, so **connect again after every backend restart**: the popup will show **Not connected**. (The deployed backend keeps them in DynamoDB.)

### 7. Try it

On a Notion page you shared in step 6, add a code block and type some code. About 2 seconds after you stop, its language changes.

To see what the extension is doing, click **service worker** on its card in `chrome://extensions`. Changes and errors are logged as `[AutoLang] …`.

More detail: [extension/README.md](extension/README.md).

### The website (optional)

```bash
npm run dev --prefix frontend
```

It runs on <http://localhost:5173>. Its **Try again** link (shown after a failed Notion sign-in) uses the local backend unless `VITE_API_URL` is set. Signing in itself happens from the extension. It has a FAQ page at `/faq`; `frontend/vercel.json` sends every path to the app so `/faq` also works when deployed. The demo video in its "See how it works!" section is rendered from `demo-video/` (see its README).

## Tests

Each part has its own tests, written before the code:

```bash
npm test --prefix backend
npm test --prefix extension
npm test --prefix frontend
```

What each test checks: [backend/tests.md](backend/tests.md).

## Deploy the backend to AWS Lambda

```bash
npm run package:lambda --prefix backend
```

This writes `backend/dist/autolang-backend.zip` (git-ignored). It copies the app's code, pins every dependency to the version installed in this repo, installs production dependencies, and checks that the handler loads. `backend/` is an npm workspace, so zipping the folder by hand would leave most packages out.

Then, in the Lambda console (`ap-southeast-2`): open the function, **Upload from → .zip file**, choose the zip and **Save**. The handler is `lambda.handler` on Node.js 22. Check `GET <api-url>/health` afterwards; errors show in the function's CloudWatch logs.

## Known limitations

- **7 days without use signs you out.** Each request renews the 7 days, so this only happens after a week of not using AutoLang. Then click **Connect Notion** again.
- **Running locally, restarting the backend signs you out** and forgets which code blocks it has already seen, because both are kept in memory. The deployed backend keeps them in DynamoDB.
- **The confidence threshold** (`CONFIDENCE_THRESHOLD`, default 0.4) hasn't been tuned. Short snippets can be skipped.
- **The extension points at the deployed backend** (`API_URL` in `extension/src/config.js`). To use a local backend, change it as described in step 5.
- **The AWS setup isn't in the repo as code.** The Lambda, API Gateway and DynamoDB tables were set up in the console.
