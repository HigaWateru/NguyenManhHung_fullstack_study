# Khởi chạy bộ giọng nói cục bộ Combo 2 (miễn phí, chạy bằng Docker):
#   - Faster-Whisper STT (cổng 8000)
#   - Piper TTS (cổng 8002)
# Toàn bộ tác vụ AI (chat, chấm Rubric JSON, embeddings) sử dụng Google Gemini 2.5 Flash qua GEMINI_API_KEY trong .env.

Write-Host "==> Khoi chay container voice-local (Faster-Whisper STT & Piper TTS)..." -ForegroundColor Cyan
docker compose --profile ai-local up -d --build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Khong the khoi chay docker compose --profile ai-local."
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Hoan tat! Cac cong cuc bo:" -ForegroundColor Green
Write-Host "  - Faster-Whisper STT : http://localhost:8000"
Write-Host "  - Piper TTS          : http://localhost:8002"
Write-Host ""
Write-Host "AI Engine (Cloud Free Tier): Google Gemini 2.5 Flash" -ForegroundColor Yellow
Write-Host "  Hay kiem tra GEMINI_API_KEY trong file .env va dat AI_PROVIDER=gemini."
Write-Host "  Luu y: Piper TTS tu tai voice model (vi_VN / en_US) o lan doc dau tien va luu vao volume piper_voices."
