FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIPER_VOICES_DIR=/data/voices \
    PIPER_PORT=8002

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir piper-tts==1.2.0

WORKDIR /app
COPY server.py /app/server.py

RUN mkdir -p /data/voices
VOLUME ["/data/voices"]

EXPOSE 8002

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8002/health || exit 1

CMD ["python", "/app/server.py"]
