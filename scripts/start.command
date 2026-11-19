#!/bin/zsh
PROJECT=/Users/mac/Documents/FYP/sebms_final
LOGS="$PROJECT/logs"
PY="$PROJECT/venv/bin/python"
ENVFILE="$PROJECT/frontend/.env"
mkdir -p "$LOGS"
touch "$ENVFILE"

# .env.local overrides .env in Vite. Remove it so a Wi-Fi address can't replace the public URL.
rm -f "$PROJECT/frontend/.env.local"

brew services start mysql >/dev/null 2>&1
brew services start redis >/dev/null 2>&1

pkill -f "celery -A celery_worker" 2>/dev/null
pkill -f "tools/ultrasonic_bridge.py" 2>/dev/null
pkill -f "python run.py" 2>/dev/null
pkill -f "node.*vite" 2>/dev/null
pkill -f "cloudflared tunnel" 2>/dev/null
lsof -ti :5173 | xargs kill 2>/dev/null
sleep 2

cd "$PROJECT/backend"
nohup "$PY" run.py > "$LOGS/backend.log" 2>&1 &
nohup "$PY" -m celery -A celery_worker worker --loglevel=info --pool=solo > "$LOGS/worker.log" 2>&1 &
SENSOR_PORT=$(ls /dev/cu.usbserial* 2>/dev/null | head -1) nohup "$PY" -u tools/ultrasonic_bridge.py > "$LOGS/sensor.log" 2>&1 &

# Public tunnel: up to 5 tries. Skip api.trycloudflare.com (Cloudflare's API host, not a tunnel).
URL=""
for attempt in 1 2 3 4 5; do
  nohup cloudflared tunnel --url http://localhost:5173 > "$LOGS/tunnel.log" 2>&1 &
  for i in {1..20}; do
    URL=$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$LOGS/tunnel.log" | grep -v '^https://api\.trycloudflare\.com$' | head -1)
    [ -n "$URL" ] && break
    sleep 1
  done
  [ -n "$URL" ] && break
  pkill -f "cloudflared tunnel" 2>/dev/null
  sleep 1
done

# Save the address for the QR codes. Empty means the QR shows "Public link not set".
grep -v '^VITE_PUBLIC_URL=' "$ENVFILE" > "$ENVFILE.tmp"
echo "VITE_PUBLIC_URL=$URL" >> "$ENVFILE.tmp"
mv "$ENVFILE.tmp" "$ENVFILE"

if [ -n "$URL" ]; then
  echo "Public QR address: $URL"
else
  echo "Tunnel failed after 5 tries. See $LOGS/tunnel.log. QR codes will show 'Public link not set'."
fi

# Frontend runs in the background. The script waits until it responds, then opens the browser.
cd "$PROJECT/frontend"
nohup npm run dev -- --strictPort > "$LOGS/frontend.log" 2>&1 &
for i in {1..30}; do
  curl -s -o /dev/null http://localhost:5173 && break
  sleep 1
done
open http://localhost:5173
echo "SEBMS started. Logs are in $LOGS"
