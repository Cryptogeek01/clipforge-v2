import os
import uuid
import json
import subprocess
import asyncio
from pathlib import Path
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import httpx
import yt_dlp

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

ASSEMBLYAI_API_KEY = os.environ.get("ASSEMBLYAI_API_KEY", "")
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
WORK_DIR = Path("/tmp/clipforge")
WORK_DIR.mkdir(exist_ok=True)

# Mount output clips as static files
OUTPUT_DIR = WORK_DIR / "outputs"
OUTPUT_DIR.mkdir(exist_ok=True)
app.mount("/clips", StaticFiles(directory=str(OUTPUT_DIR)), name="clips")

# In-memory job store
jobs = {}

class JobRequest(BaseModel):
    url: str

class JobStatus(BaseModel):
    job_id: str
    status: str  # queued | downloading | transcribing | analyzing | clipping | done | error
    clips: list = []
    error: str = ""

# ── Routes ──────────────────────────────────────────────────────────────────

@app.post("/process")
async def process_video(req: JobRequest, background_tasks: BackgroundTasks):
    job_id = str(uuid.uuid4())[:8]
    jobs[job_id] = {"status": "queued", "clips": [], "error": ""}
    background_tasks.add_task(run_pipeline, job_id, req.url)
    return {"job_id": job_id}

@app.get("/status/{job_id}")
async def get_status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    return jobs[job_id]

# ── Pipeline ─────────────────────────────────────────────────────────────────

async def run_pipeline(job_id: str, url: str):
    job_dir = WORK_DIR / job_id
    job_dir.mkdir(exist_ok=True)

    try:
        # 1. Download
        jobs[job_id]["status"] = "downloading"
        video_path = await download_video(url, job_dir)

        # 2. Extract audio
        audio_path = job_dir / "audio.mp3"
        subprocess.run([
            "ffmpeg", "-i", str(video_path),
            "-q:a", "0", "-map", "a", str(audio_path), "-y"
        ], check=True, capture_output=True)

        # 3. Transcribe with AssemblyAI
        jobs[job_id]["status"] = "transcribing"
        transcript = await transcribe(str(audio_path))

        # 4. Analyze with Claude
        jobs[job_id]["status"] = "analyzing"
        moments = await analyze_moments(transcript)

        # 5. Cut clips with FFmpeg
        jobs[job_id]["status"] = "clipping"
        clips = await cut_clips(video_path, moments, job_id)

        jobs[job_id]["status"] = "done"
        jobs[job_id]["clips"] = clips

    except Exception as e:
        jobs[job_id]["status"] = "error"
        jobs[job_id]["error"] = str(e)

async def download_video(url: str, job_dir: Path) -> Path:
    out_path = str(job_dir / "video.%(ext)s")
    ydl_opts = {
        "outtmpl": out_path,
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "quiet": True,
    }
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, lambda: _yt_download(url, ydl_opts))
    # Find the downloaded file
    for f in job_dir.iterdir():
        if f.name.startswith("video"):
            return f
    raise FileNotFoundError("Video download failed")

def _yt_download(url, opts):
    with yt_dlp.YoutubeDL(opts) as ydl:
        ydl.download([url])

async def transcribe(audio_path: str) -> list:
    """Upload to AssemblyAI, poll until done, return utterances."""
    async with httpx.AsyncClient(timeout=300) as client:
        # Upload
        with open(audio_path, "rb") as f:
            upload_resp = await client.post(
                "https://api.assemblyai.com/v2/upload",
                headers={"authorization": ASSEMBLYAI_API_KEY},
                content=f.read()
            )
        upload_url = upload_resp.json()["upload_url"]

        # Submit transcript request
        transcript_resp = await client.post(
            "https://api.assemblyai.com/v2/transcript",
            headers={"authorization": ASSEMBLYAI_API_KEY, "content-type": "application/json"},
            json={"audio_url": upload_url, "auto_highlights": True}
        )
        transcript_id = transcript_resp.json()["id"]

        # Poll
        while True:
            await asyncio.sleep(5)
            poll = await client.get(
                f"https://api.assemblyai.com/v2/transcript/{transcript_id}",
                headers={"authorization": ASSEMBLYAI_API_KEY}
            )
            data = poll.json()
            if data["status"] == "completed":
                return data.get("words", [])
            elif data["status"] == "error":
                raise Exception(f"AssemblyAI error: {data.get('error')}")

async def analyze_moments(words: list) -> list:
    """Send transcript to Claude, get back viral moment timestamps."""
    if not words:
        return []

    # Build readable transcript with timestamps
    transcript_text = ""
    for w in words:
        start_sec = w["start"] / 1000
        transcript_text += f"[{start_sec:.1f}s] {w['text']} "

    prompt = f"""You are a viral content expert. Analyze this transcript and identify the 3 most viral-worthy moments.

Transcript:
{transcript_text[:6000]}

Return ONLY a JSON array, no other text. Each item:
{{
  "title": "short clip title",
  "start_ms": <start millisecond>,
  "end_ms": <end millisecond>,
  "hook": <1-10 score>,
  "retention": <1-10 score>,
  "shareability": <1-10 score>,
  "reason": "why this moment is viral"
}}

Rules:
- Each clip must be 20-60 seconds
- Pick moments with strong hooks, emotional peaks, or key insights
- Ensure clips make sense on their own"""

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json"
            },
            json={
                "model": "claude-sonnet-4-20250514",
                "max_tokens": 1000,
                "messages": [{"role": "user", "content": prompt}]
            }
        )
        text = resp.json()["content"][0]["text"]
        # Strip markdown if present
        text = text.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
        return json.loads(text)

async def cut_clips(video_path: Path, moments: list, job_id: str) -> list:
    clips = []
    for i, moment in enumerate(moments):
        start_sec = moment["start_ms"] / 1000
        duration_sec = (moment["end_ms"] - moment["start_ms"]) / 1000
        out_filename = f"clip_{i+1}.mp4"
        out_path = OUTPUT_DIR / f"{job_id}_{out_filename}"

        # Cut + add burned subtitles via FFmpeg
        subprocess.run([
            "ffmpeg",
            "-ss", str(start_sec),
            "-i", str(video_path),
            "-t", str(duration_sec),
            "-vf", "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2",
            "-c:v", "libx264", "-preset", "fast", "-crf", "23",
            "-c:a", "aac",
            str(out_path), "-y"
        ], check=True, capture_output=True)

        clips.append({
            "title": moment["title"],
            "start": _fmt_time(start_sec),
            "end": _fmt_time(start_sec + duration_sec),
            "duration": f"{int(duration_sec)}s",
            "hook": moment["hook"],
            "retention": moment["retention"],
            "shareability": moment["shareability"],
            "download_url": f"/clips/{job_id}_{out_filename}"
        })

    return clips

def _fmt_time(seconds: float) -> str:
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m}:{s:02d}"
