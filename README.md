# Scratch API Proxy for Vercel

A small GET-only proxy for public Scratch API endpoints. It uses Vercel Functions and does not forward cookies, login sessions, or credentials.

## Files

- `api/index.js` — Vercel Function
- `vercel.json` — rewrites every `/api/...` request to the single function
- `package.json` — enables native ES modules

## Deploy

1. Put these files in the root of the Vercel project.
2. Keep the `api` folder at the project root.
3. Commit and push to the GitHub repository connected to Vercel.
4. Wait for the deployment to finish.
5. Open `https://YOUR-PROJECT.vercel.app/api` in a browser.
6. You should see a JSON status object with `"status": "ok"`.

## Test URLs

Replace `YOUR-PROJECT` with your Vercel domain.

```text
https://YOUR-PROJECT.vercel.app/api/studios/52118039
https://YOUR-PROJECT.vercel.app/api/studios/52118039/managers?limit=40&offset=0
https://YOUR-PROJECT.vercel.app/api/studios/52118039/curators?limit=40&offset=0
https://YOUR-PROJECT.vercel.app/api/users/griffpatch
```

Other upstream hosts are selected by a path prefix:

```text
/api/_site/site-api/comments/user/griffpatch/?page=1
/api/_projects/PROJECT_ID?token=
/api/_cloud/logs?projectid=PROJECT_ID
/api/_uploads/projects/thumbnails/PROJECT_ID.png
```

The proxy maps these prefixes to:
- no prefix: `api.scratch.mit.edu`
- `_site/`: `scratch.mit.edu`
- `_projects/`: `projects.scratch.mit.edu`
- `_cloud/`: `clouddata.scratch.mit.edu`
- `_uploads/`: `uploads.scratch.mit.edu`

## Frontend

For the studio members HTML, set:

```js
const API_BASE = "https://YOUR-PROJECT.vercel.app/api";
```

Then request:

```js
fetch(`${API_BASE}/studios/52118039/managers?limit=40&offset=0`)
```

For the API Explorer HTML, its endpoint builder must map each upstream hostname to the prefixes above. The proxy does not make direct third-party fetches from the browser.

## Optional CORS restriction

By default, `Access-Control-Allow-Origin` is `*` so local testing and multiple frontends can work. For a deployed frontend, you can set a Vercel Environment Variable:

`ALLOWED_ORIGIN=https://YOUR-FRONTEND-DOMAIN`

Use the exact origin (scheme + hostname, no trailing path). If the frontend is opened as `file://`, its origin is `null`; host the HTML on a website instead.

## Notes

- Only GET and OPTIONS are accepted.
- No cookies or authentication headers are forwarded.
- Session/login/message endpoints are blocked.
- This is a public proxy; use it only for public Scratch data and avoid excessive polling.

## ぜろばんちの統計

トップページと GET /api/stats でスタジオ 52170064 の統計を確認できます。
comments は親コメント数、commentsWithReplies は各親の reply_count を加えた合計です。
正常時は CDN で120秒キャッシュします。取得失敗時は該当値が null になります。
親コメントが8,000件以上の場合や24秒以内に集計できない場合、途中の合計は表示しません。
