# Deploying Recall

Two services:
- **Backend** (FastAPI) on **Railway**.
- **Frontend** (Vite + React) on **Vercel**.

Deploy the backend first so the frontend knows its URL.

## 1. Backend on Railway

1. Go to [railway.com](https://railway.com) and sign in with GitHub.
2. **New Project → Deploy from GitHub repo → `rayyanshk03/recall-payment-agent`**.
3. After the first build, open the service → **Settings**.
   - **Root Directory**: `backend`.
   - **Start Command**: leave blank (Railway reads `backend/Procfile`).
4. Open **Variables** and add:
   - `HINDSIGHT_URL` = your Hindsight base URL.
   - `HINDSIGHT_API_KEY` = your Hindsight API key.
   - `GROQ_API_KEY` = your Groq key.
   - `GROQ_MODEL` = `openai/gpt-oss-120b` (or whichever model you want).
   - `GROQ_BACKUP_MODELS` = leave unset to use `qwen/qwen3.8-27b,openai/gpt-oss-20b` when the first model hits its daily limit.
   - `HINDSIGHT_BANK` = `recall-desk` (or any name; one per business).
   - `ALLOWED_ORIGINS` = leave unset for now; set it later to your Vercel URL.
5. Open **Settings → Networking** and click **Generate Domain**.
   - You now have something like `https://recall-backend-production.up.railway.app`. Copy it.
6. Test it in the browser: `https://<your-backend>.up.railway.app/api/health` should return `{"memory": true, "ai": true}`.

## 2. Frontend on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. **Add New → Project → Import `rayyanshk03/recall-payment-agent`**.
3. On the import screen:
   - **Root Directory**: `frontend`.
   - **Framework Preset**: Vite (should be auto-detected).
4. Expand **Environment Variables** and add one:
   - Name: `VITE_API_URL`
   - Value: your Railway URL from step 1 (no trailing slash), e.g. `https://recall-backend-production.up.railway.app`.
5. Click **Deploy**.
6. After deploy finishes, copy your Vercel URL (e.g. `https://recall-xyz.vercel.app`).

## 3. Tell the backend about the frontend

Go back to Railway → your backend → **Variables**:
- Set `ALLOWED_ORIGINS` = `https://recall-xyz.vercel.app` (your Vercel URL).
- Railway will restart the service.

That's it. Open your Vercel URL. The bottom-left of the desk should say **Hindsight connected**.

## Re-deploying later

Push to `main` → both Railway and Vercel redeploy automatically.

## Troubleshooting

- `Hindsight offline` in the sidebar: the frontend cannot reach the backend. Check `VITE_API_URL` on Vercel, and that `https://<backend>/api/health` returns 200.
- CORS error in the browser console: `ALLOWED_ORIGINS` on Railway doesn't match the Vercel URL. They must match exactly, with the `https://` prefix and no trailing slash.
- Railway build fails: check logs. If it's missing `python-multipart` or similar, add it to `backend/requirements.txt` and push.
- Vercel build fails: check it's using `frontend` as the root directory.
