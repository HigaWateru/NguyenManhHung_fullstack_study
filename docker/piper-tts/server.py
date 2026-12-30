import io
import json
import os
import subprocess
import tempfile
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

VOICES_DIR = os.environ.get("PIPER_VOICES_DIR", "/data/voices")
PORT = int(os.environ.get("PIPER_PORT", "8002"))
VOICE_VI = os.environ.get("PIPER_VOICE_VI", "vi_VN-vais1000-medium")
VOICE_EN = os.environ.get("PIPER_VOICE_EN", "en_US-lessac-medium")

VOICE_URLS = {
    "vi_VN-vais1000-medium": (
        "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx",
        "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx.json",
    ),
    "en_US-lessac-medium": (
        "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
        "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    ),
}


def ensure_voice_model(voice_name: str) -> str:
    os.makedirs(VOICES_DIR, exist_ok=True)
    onnx_path = os.path.join(VOICES_DIR, f"{voice_name}.onnx")
    json_path = os.path.join(VOICES_DIR, f"{voice_name}.onnx.json")
    if os.path.exists(onnx_path) and os.path.exists(json_path):
        return onnx_path
    urls = VOICE_URLS.get(voice_name)
    if not urls:
        raise FileNotFoundError(f"Unsupported Piper voice: {voice_name}")
    onnx_url, json_url = urls
    print(f"[piper-tts] Downloading voice model: {voice_name}", flush=True)
    urllib.request.urlretrieve(onnx_url, onnx_path)
    urllib.request.urlretrieve(json_url, json_path)
    return onnx_path


def synthesize_wav(text: str, voice_name: str, speed: float = 1.0) -> bytes:
    model_path = ensure_voice_model(voice_name)
    length_scale = max(0.7, min(1.4, 1.0 / max(0.7, min(1.4, speed))))
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        out_path = tmp.name
    try:
        proc = subprocess.run(
            [
                "piper",
                "--model", model_path,
                "--length_scale", f"{length_scale:.2f}",
                "--output_file", out_path,
            ],
            input=text.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=25,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr.decode("utf-8", errors="ignore"))
        with open(out_path, "rb") as f:
            return f.read()
    finally:
        if os.path.exists(out_path):
            os.remove(out_path)


class PiperHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        print(f"[piper-tts] {format % args}", flush=True)

    def _send_json(self, status: int, payload: dict) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path.startswith("/health"):
            cached = [f[:-5] for f in os.listdir(VOICES_DIR) if f.endswith(".onnx")] if os.path.isdir(VOICES_DIR) else []
            self._send_json(200, {"status": "ok", "engine": "piper-tts", "cachedVoices": cached})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        if not self.path.startswith("/v1/audio/speech"):
            self._send_json(404, {"error": "Not found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        text = str(payload.get("input", "")).strip()
        if not text:
            self._send_json(400, {"error": "Empty input text"})
            return

        lang = str(payload.get("language", "vi")).lower()
        requested_voice = str(payload.get("voice", "")).strip()
        voice = requested_voice if requested_voice in VOICE_URLS else (VOICE_EN if lang.startswith("en") else VOICE_VI)
        try:
            speed = float(payload.get("speed", 1.0))
        except Exception:
            speed = 1.0

        try:
            wav_bytes = synthesize_wav(text[:1500], voice, speed)
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(wav_bytes)))
            self.send_header("X-TTS-Voice", voice)
            self.end_headers()
            self.wfile.write(wav_bytes)
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})


if __name__ == "__main__":
    print(f"[piper-tts] Starting HTTP server on :{PORT}", flush=True)
    server = HTTPServer(("0.0.0.0", PORT), PiperHandler)
    server.serve_forever()
