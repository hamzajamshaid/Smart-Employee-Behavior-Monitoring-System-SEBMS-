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

# Public tunnel: ngrok. Starts ngrok and reads its public address from ngrok's local status page.
pkill -f "ngrok http" 2>/dev/null
nohup ngrok http 5173 --log=stdout > "$LOGS/tunnel.log" 2>&1 &
URL=""
for i in {1..30}; do
  URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | "$PY" -c 'import sys, json; t = [x["public_url"] for x in json.load(sys.stdin).get("tunnels", []) if x.get("public_url", "").startswith("https://")]; print(t[0] if t else "")' 2>/dev/null)
  [ -n "$URL" ] && break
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
