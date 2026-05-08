# translation-chat-mvp

MVP 1.0 for a 2-person translation chat app.

## Project Structure

```text
translation-chat-mvp/
  backend/
  frontend/
  README.md
```

## Requirements

- Node.js 18+
- Python 3.11+
- MongoDB Atlas or a MongoDB server you can reach from the backend
- Expo Go app or an Android/iOS simulator

## One-Command Local Test

On Windows, you can bootstrap and start everything with:

```powershell
.\run-local.ps1
```

The script will:

- create `backend/.venv` if it does not exist
- install backend dependencies from `backend/requirements.txt`
- install frontend dependencies if `frontend/node_modules` is missing
- start the FastAPI backend on `http://localhost:8000`
- open the Expo frontend in a new PowerShell window

If PowerShell blocks the script, run this once in the current terminal:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
```

## Backend Setup

1. Go to the backend folder:

```bash
cd backend
```

2. Create and activate a Python virtual environment, then install dependencies:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

3. Create a `.env` file from `.env.example` and replace `<db_password>` with your real Atlas password:

```env
MONGODB_URI=mongodb+srv://hiendd:<db_password>@cluster0.sonebr7.mongodb.net/translation_chat_mvp?retryWrites=true&w=majority&appName=Cluster0
MONGODB_DB=translation_chat_mvp
CORS_ORIGINS=*
TRANSLATOR_API_URL=https://libretranslate.com/translate
TRANSLATOR_API_KEY=
TRANSLATOR_TIMEOUT_SECONDS=8
```

4. Run the FastAPI server:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

If MongoDB Atlas is not reachable or the password is wrong, `/join` will return a clear `503` or connection error until the URI is fixed.

## Frontend Setup

1. Go to the frontend folder:

```bash
cd frontend
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file from `.env.example`:

```env
EXPO_PUBLIC_API_URL=http://localhost:8000
```

4. Start the Expo app:

```bash
npm run start
```

## MongoDB

The backend uses two collections:

- `rooms`
- `messages`

Make sure your MongoDB connection string is correct in `backend/.env`. For this project, the configured default is the Atlas URI template above.

## API Summary

- `POST /join`
- `GET /rooms/{roomCode}/messages`
- `WebSocket /ws/{roomCode}?name=Hien&language=vi`

## Notes

- The app is designed for exactly 2 users per room.
- If the room is full, the backend returns `Room is full`.
- Translation now uses LibreTranslate in `backend/app/translation.py`, with a hardcoded fallback if the API is unreachable.
- For Android emulator, you may need to change `EXPO_PUBLIC_API_URL` from `localhost` to your machine IP or `10.0.2.2` depending on your setup.
# translate_project
