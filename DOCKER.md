# Running SEBMS in Docker

Works on Mac and Windows (Docker Desktop with the WSL2 backend).

## First run
1. Copy `.env.example` to `.env` and set `MYSQL_ROOT_PASSWORD`.
2. Build and start everything: `docker compose up -d --build`. The first build takes a long time because TensorFlow is large.
3. Restore the database (Mac/Linux/Git Bash):
   `docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" sebms_db' < sebms_db_dump.sql`
   Windows PowerShell:
   `Get-Content sebms_db_dump.sql | docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" sebms_db'`
4. Open http://localhost:8080.

## Public link for QR codes (ngrok)
Point ngrok at the frontend port: `ngrok http 8080`. Set `VITE_PUBLIC_URL` in `.env` to the ngrok address, then run `docker compose up -d --build frontend`.

## Sensor bridge
`tools/ultrasonic_bridge.py` needs the USB serial port, so run it natively on the host, not in Docker.

## Useful commands
- Logs: `docker compose logs -f backend worker`
- Stop: `docker compose down` (data is kept in volumes and `backend/storage`)
- Rebuild after code changes: `docker compose up -d --build`
