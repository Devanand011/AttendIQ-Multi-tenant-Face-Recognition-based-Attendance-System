# AttendIQ

Face recognition based attendance system for organizations. Employees look at the camera, get recognized, and mark attendance only when they are physically inside the office radius.

Each organization gets its own isolated data and a shareable kiosk link that works in any browser.

## Screenshots

| Landing | Register with geofence map |
|---|---|
| ![Landing](docs/landing.png) | ![Register](docs/register.png) |

| Employees | Attendance logs |
|---|---|
| ![Employees](docs/dashboard-employees.png) | ![Logs](docs/dashboard-logs.png) |

**Kiosk: live recognition with location check**

![Kiosk](docs/kiosk.png)

## Features

- Multi-tenant: each organization registers separately with isolated employees and logs
- Real-time face recognition: MTCNN detects the face and FaceNet512 produces a 512-dimensional embedding
- Similarity matching: new faces are compared against stored embeddings with cosine similarity, so there is no retraining step and a single employee works
- GPS geofencing: the Haversine formula checks the distance from the office, and the kiosk always shows whether you are inside or outside the radius
- Live webcam enrollment: 30 frames are captured per employee
- One attendance entry per employee per day (IST day boundary)
- JWT authentication with bcrypt password hashing
- Attendance table with CSV export

## How recognition works

```
Browser camera frame
  -> FastAPI
  -> MTCNN (detect and crop face, 160x160)
  -> FaceNet512 (512-d embedding)
  -> cosine similarity against the organization's stored embeddings
  -> best match above threshold -> employee identified
  -> GPS distance check (Haversine) -> attendance logged in PostgreSQL
```

## Tech stack

- **Backend:** Python, FastAPI, SQLAlchemy, PostgreSQL
- **ML / CV:** MTCNN, FaceNet512 (via DeepFace), OpenCV, NumPy
- **Frontend:** React, React Router, Axios, Leaflet
- **Auth:** JWT (python-jose), bcrypt (passlib)

## Run locally

Requirements: Python 3.10, Node.js, PostgreSQL.

```bash
# 1. Backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt

# 2. Create the database "attendiq" in PostgreSQL, then:
copy .env.example .env         # fill in your DATABASE_URL and SECRET_KEY

uvicorn backend.app.main:app --reload

# 3. Frontend (second terminal)
cd frontend
npm install
npm start
```

The first recognition request downloads the FaceNet512 weights (about 95 MB) automatically.

Browsers only allow camera and GPS on `localhost` or HTTPS.

## Known limitations

- **GPS is reported by the client**, so a determined user could spoof it. The geofence is a deterrent, not fraud-proof. A native app with location attestation would be the stronger fix.
- **No liveness detection**, so a printed photo could fool the camera. Blink or depth checks would be the next step.
- **Embeddings are biometric data.** Camera frames are processed in memory and not saved, but a production deployment would need encryption at rest and consent flows.
- Not deployed yet. TensorFlow-based inference needs more RAM than most free hosting tiers provide.

## Roadmap

- Check-in and check-out shifts
- Liveness detection
- Face alignment using MTCNN keypoints
- Docker setup and CI/CD
- Public deployment
