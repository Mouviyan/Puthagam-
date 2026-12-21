# PUTHAGAM standalone application foundation

This is a separate migration workspace. The existing production website and its deployment configuration are intentionally unchanged.

## Projects

- `frontend/`: React + TypeScript + Vite interface.
- `frontend/src-tauri/`: Tauri 2 desktop wrapper for native Windows installers.
- Capacitor configuration in `frontend/`: Android native packaging foundation.
- `backend/`: Python FastAPI service foundation.

## Local development

Frontend:

```sh
cd frontend
npm install
npm run dev
```

Frontend production build:

```sh
cd frontend
npm run build
```

Backend:

```sh
cd backend
python -m venv .venv
# Activate the environment, then:
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check: `http://127.0.0.1:8000/health`.

## Native builds

Windows desktop builds require Rust, the Tauri prerequisites for Windows, and Node.js. From `frontend/`, run `npm run tauri -- build`.

Android builds require Android Studio, the Android SDK, and a configured Capacitor Android project. After installing dependencies, run `npm run build`, `npx cap add android` (once), then `npm run android:sync`.

## Important migration boundary

This is a foundation, not a feature-complete replacement. Existing Firebase/Supabase integrations, authentication, catalogue, checkout, rentals, publishing, admin permissions, notifications, localization, and AI manager have not yet been migrated. Do not point production traffic at this frontend until feature parity, security review, and device/browser QA are complete.

Netlify deployment configuration is deliberately not changed in this commit. Production deployment requires explicit approval.
