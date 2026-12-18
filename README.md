# SBA Tayyorgarlik

React/Vite frontend with a Django REST API and SQLite database.

## Backend setup (Windows PowerShell)

From the project root:

```powershell
py -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
& .\.venv\Scripts\python.exe backend\manage.py migrate
& .\.venv\Scripts\python.exe backend\manage.py seed_data
& .\.venv\Scripts\python.exe backend\manage.py createsuperuser
& .\.venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:8000
```

`seed_data` adds the initial subjects, planned 2027 news, and sample tests. The
development database is stored in `backend\db.sqlite3`.

## Frontend

In another terminal, from the project root:

```powershell
npm install
npm run dev
```

Vite proxies `/api` requests to Django at `127.0.0.1:8000`.

## Checks

```powershell
& .\.venv\Scripts\python.exe backend\manage.py test api
npm run lint
npm run build
```
