FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DEFAULT_TIMEOUT=300

# OpenCV/mediapipe need libGL and glib; sounddevice needs PortAudio; ffmpeg is used by the pipelines.
RUN apt-get update && apt-get install -y --no-install-recommends \
        libgl1 libglib2.0-0 libportaudio2 ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Same layout as the Mac project, so paths like ROOT/storage and venv-* resolve unchanged.
WORKDIR /srv/sebms

COPY backend/requirements.txt backend/docker/ /tmp/reqs/

RUN pip install --upgrade pip \
 && pip install -r /tmp/reqs/requirements.txt -r /tmp/reqs/req-main-extra.txt \
 && python -m venv /srv/sebms/venv-voice \
 && /srv/sebms/venv-voice/bin/pip install --upgrade pip \
 && /srv/sebms/venv-voice/bin/pip install -r /tmp/reqs/req-voice.txt \
 && python -m venv /srv/sebms/venv-llm \
 && /srv/sebms/venv-llm/bin/pip install --upgrade pip \
 && /srv/sebms/venv-llm/bin/pip install -r /tmp/reqs/req-llm.txt \
 && python -m venv /srv/sebms/venv-presence \
 && /srv/sebms/venv-presence/bin/pip install --upgrade pip \
 && /srv/sebms/venv-presence/bin/pip install -r /tmp/reqs/req-presence.txt \
 && rm -rf /tmp/reqs

COPY backend/ /srv/sebms/backend/
WORKDIR /srv/sebms/backend

EXPOSE 5000
CMD ["gunicorn", "-w", "1", "--threads", "8", "--timeout", "600", "-b", "0.0.0.0:5000", "app:create_app()"]
