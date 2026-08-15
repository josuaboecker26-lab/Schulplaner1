# SchulPlaner

Eine einfache Schul-App mit React/Vite im Frontend und FastAPI + SQLite im Backend.

## Was wurde geändert?

- Eigene FastAPI-REST-API.
- SQLite statt externer Datenbank.
- Login/Registrierung mit sicherem PBKDF2-Passwort-Hashing und signierten Sitzungstokens.
- Auth-Token wird im Browser gespeichert und nach einem Neustart wieder geprüft.
- Fächer, Noten, Termine und Stundenplan laufen über die eigene API.
- Frontend und Backend können in Produktion als **ein Render-Webservice** laufen.
- Die ursprüngliche Oberfläche und Funktionen wurden weitgehend beibehalten.

## Lokal starten

### Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

### Frontend

In einem zweiten Terminal im Projektordner:

```bash
npm install
npm run dev
```

Die Vite-Entwicklungsumgebung leitet `/api` automatisch an `http://localhost:8000` weiter.

## Produktion mit Render

Die Datei `render.yaml` ist bereits vorbereitet.

Render baut:

1. Python-Abhängigkeiten
2. Frontend
3. FastAPI startet auf `$PORT`
4. FastAPI liefert anschließend auch das React-Frontend aus

Die SQLite-Datei liegt auf dem konfigurierten persistenten Render-Datenträger.

### Wichtiger Punkt

Für eine dauerhaft gespeicherte Datenbank in einer Cloud-Umgebung muss der verwendete Speicher persistent sein. `render.yaml` verwendet dafür einen 1-GB-Persistent-Disk-Mount unter `/var/data`.

## Environment Variablen

`APP_SECRET` wird bei Render automatisch erzeugt.

Für lokale Entwicklung kann `.env.example` als Vorlage verwendet werden.

`VITE_API_URL` bleibt leer, wenn Frontend und Backend gemeinsam über denselben Server laufen.
