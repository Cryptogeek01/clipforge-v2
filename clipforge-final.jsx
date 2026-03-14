import { useState, useRef, useEffect } from "react";

// ← Replace with your Railway URL after deploying backend
const API_BASE = "https://your-backend.up.railway.app";

function ScoreBar({ value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ display: "flex", gap: 3 }}>
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} style={{
            width: 5, height: 14, borderRadius: 2,
            background: i < value ? "#111" : "#e5e5e5",
            transition: "background 0.3s"
          }} />
        ))}
      </div>
      <span style={{ fontSize: 12, color: "#111", fontWeight: 700 }}>{value}/10</span>
    </div>
  );
}

function ClipCard({ clip, index }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    const a = document.createElement("a");
    a.href = `${API_BASE}${clip.download_url}`;
    a.download = `${clip.title}.mp4`;
    a.click();
    setTimeout(() => setDownloading(false), 1500);
  };

  return (
    <div style={{
      background: "#fff", border: "1.5px solid #ebebeb",
      borderRadius: 16, padding: "24px",
      animation: `fadeUp 0.4s ease ${index * 0.12}s both`,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: "#f4f4f4",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13, fontWeight: 800, color: "#999"
          }}>
            {String(index + 1).padStart(2, "0")}
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#111" }}>{clip.title}</div>
            <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>{clip.start} → {clip.end}</div>
          </div>
        </div>
        <span style={{
          background: "#f4f4f4", color: "#555",
          borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 600
        }}>{clip.duration}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 22, paddingTop: 16, borderTop: "1px solid #f0f0f0" }}>
        {[["hook", clip.hook], ["retention", clip.retention], ["shareability", clip.shareability]].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: 10, color: "#bbb", textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 8, fontWeight: 600 }}>{label}</div>
            <ScoreBar value={val} />
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={handleDownload} style={{
          flex: 1, padding: "11px 0", borderRadius: 10,
          background: downloading ? "#333" : "#111",
          color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer",
          border: "none", transition: "background 0.2s", fontFamily: "inherit"
        }}>
          {downloading ? "Downloading…" : "⬇ Download"}
        </button>
        <button style={{
          padding: "11px 16px", borderRadius: 10, background: "#f4f4f4",
          border: "none", color: "#888", fontSize: 15, cursor: "pointer"
        }}>↗</button>
      </div>
    </div>
  );
}

function Loader({ stage }) {
  const steps = [
    { key: "downloading", label: "Downloading video" },
    { key: "transcribing", label: "Transcribing audio" },
    { key: "analyzing", label: "Detecting viral moments" },
    { key: "clipping", label: "Cutting & rendering clips" },
  ];
  const current = steps.findIndex(s => s.key === stage);

  return (
    <div style={{ textAlign: "center", padding: "64px 0" }}>
      <div style={{
        width: 56, height: 56, borderRadius: "50%",
        border: "2px solid #ebebeb", borderTop: "2px solid #111",
        animation: "spin 0.8s linear infinite", margin: "0 auto 32px"
      }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
        {steps.map((s, i) => (
          <div key={s.key} style={{
            display: "flex", alignItems: "center", gap: 10,
            opacity: i <= current ? 1 : 0.3, transition: "opacity 0.4s"
          }}>
            <div style={{
              width: 20, height: 20, borderRadius: "50%",
              background: i < current ? "#111" : i === current ? "#fff" : "#f0f0f0",
              border: i === current ? "2px solid #111" : i < current ? "none" : "1.5px solid #ddd",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 10, color: i < current ? "#fff" : "#111", flexShrink: 0
            }}>
              {i < current ? "✓" : ""}
            </div>
            <span style={{ fontSize: 14, fontWeight: i === current ? 600 : 400, color: i === current ? "#111" : "#888" }}>
              {s.label}
            </span>
          </div>
        ))}
      </div>
      <p style={{ color: "#bbb", fontSize: 12, marginTop: 28 }}>This takes 1–3 minutes depending on video length</p>
    </div>
  );
}

export default function App() {
  const [url, setUrl] = useState("");
  const [stage, setStage] = useState("idle");
  const [clips, setClips] = useState([]);
  const [error, setError] = useState("");
  const [jobId, setJobId] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();
  const pollRef = useRef();

  const handleGenerate = async () => {
    if (!url.trim()) return;
    setError("");
    setStage("downloading");

    try {
      const resp = await fetch(`${API_BASE}/process`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url })
      });
      const { job_id } = await resp.json();
      setJobId(job_id);
    } catch (e) {
      setError("Could not reach backend. Is Railway deployed?");
      setStage("idle");
    }
  };

  // Poll job status
  useEffect(() => {
    if (!jobId) return;
    pollRef.current = setInterval(async () => {
      try {
        const resp = await fetch(`${API_BASE}/status/${jobId}`);
        const data = await resp.json();
        setStage(data.status);
        if (data.status === "done") {
          setClips(data.clips);
          clearInterval(pollRef.current);
        }
        if (data.status === "error") {
          setError(data.error);
          clearInterval(pollRef.current);
        }
      } catch (_) {}
    }, 3000);
    return () => clearInterval(pollRef.current);
  }, [jobId]);

  const reset = () => { setStage("idle"); setClips([]); setUrl(""); setJobId(null); setError(""); };

  const isProcessing = ["downloading", "transcribing", "analyzing", "clipping"].includes(stage);

  return (
    <div style={{ minHeight: "100vh", background: "#fafafa", fontFamily: "'DM Sans', system-ui, sans-serif", color: "#111" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Instrument+Serif:ital@0;1&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:none; } }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input::placeholder { color: #bbb; }
        input:focus { outline: none; }
        button { border: none; cursor: pointer; font-family: inherit; }
      `}</style>

      {/* Nav */}
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "18px 32px", background: "#fff", borderBottom: "1px solid #ebebeb",
        position: "sticky", top: 0, zIndex: 10
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: "#111", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: "#fff" }}>✂</div>
          <span style={{ fontFamily: "Instrument Serif", fontSize: 20 }}>ClipForge</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={{ padding: "8px 16px", borderRadius: 8, background: "transparent", color: "#777", fontSize: 14 }}>Log in</button>
          <button style={{ padding: "9px 18px", borderRadius: 8, background: "#111", color: "#fff", fontSize: 14, fontWeight: 600 }}>Get started</button>
        </div>
      </nav>

      <div style={{ maxWidth: 660, margin: "0 auto", padding: "0 24px" }}>

        {/* Hero */}
        {stage === "idle" && (
          <div style={{ textAlign: "center", padding: "80px 0 48px", animation: "fadeIn 0.5s ease" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: "#fff", border: "1.5px solid #ebebeb",
              borderRadius: 100, padding: "6px 14px", marginBottom: 32,
              fontSize: 12, color: "#555", fontWeight: 500
            }}>
              <span>😀😎🤩😏</span>&nbsp; Trusted by 2.2M creators
            </div>
            <h1 style={{ fontFamily: "Instrument Serif", fontSize: "clamp(44px,9vw,72px)", fontWeight: 400, lineHeight: 1.08, letterSpacing: -2, marginBottom: 8 }}>
              Turn videos into
            </h1>
            <h1 style={{ fontFamily: "Instrument Serif", fontSize: "clamp(44px,9vw,72px)", fontWeight: 400, lineHeight: 1.08, letterSpacing: -2, fontStyle: "italic" }}>
              viral shorts
            </h1>
            <p style={{ color: "#888", fontSize: 16, lineHeight: 1.65, marginTop: 20, maxWidth: 420, margin: "20px auto 0" }}>
              Create TikToks, Reels & Shorts from your long videos in just one click.
            </p>
          </div>
        )}

        {/* Done header */}
        {stage === "done" && (
          <div style={{ padding: "40px 0 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#111", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13 }}>✓</span>
                Clips Ready
              </div>
              <div style={{ color: "#aaa", fontSize: 13, marginTop: 6 }}>{clips.length} clips · subtitles included</div>
            </div>
            <button onClick={reset} style={{ padding: "9px 18px", borderRadius: 10, background: "#fff", color: "#555", fontSize: 13, fontWeight: 600, border: "1.5px solid #ebebeb" }}>
              Process another
            </button>
          </div>
        )}

        {/* Input */}
        {(stage === "idle" || stage === "done") && (
          <div style={{ marginBottom: 40 }}>
            <div style={{
              background: "#fff", border: dragOver ? "1.5px solid #111" : "1.5px solid #e0e0e0",
              borderRadius: 14, overflow: "hidden", transition: "border 0.2s",
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
            }}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); }}
            >
              <div style={{ display: "flex", alignItems: "center", padding: "14px 18px", gap: 10 }}>
                <span style={{ fontSize: 16, color: "#ccc" }}>↑</span>
                <input
                  value={url} onChange={e => setUrl(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleGenerate()}
                  placeholder="Paste YouTube or TikTok link…"
                  style={{ flex: 1, background: "transparent", border: "none", color: "#111", fontSize: 15 }}
                />
                <button onClick={() => fileRef.current?.click()} style={{ padding: "7px 14px", borderRadius: 8, background: "#f4f4f4", color: "#777", fontSize: 13 }}>Upload</button>
              </div>
              <div style={{ padding: "0 8px 8px" }}>
                <button onClick={handleGenerate} disabled={!url.trim()} style={{
                  width: "100%", padding: "13px 0", borderRadius: 10,
                  background: url.trim() ? "#111" : "#e8e8e8",
                  color: url.trim() ? "#fff" : "#bbb",
                  fontWeight: 600, fontSize: 15, transition: "all 0.2s",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8
                }}>
                  <span style={{ fontSize: 13 }}>✦</span> Generate
                </button>
              </div>
            </div>
            <input ref={fileRef} type="file" accept="video/*" style={{ display: "none" }} />
            {error && <p style={{ color: "#e53e3e", fontSize: 13, marginTop: 10, textAlign: "center" }}>{error}</p>}
          </div>
        )}

        {/* Platform pills */}
        {stage === "idle" && (
          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", paddingBottom: 80 }}>
            {[["▶", "YouTube Shorts"], ["♪", "TikTok"], ["◈", "Reels"], ["𝕏", "Twitter/X"]].map(([icon, p]) => (
              <span key={p} style={{ padding: "7px 14px", borderRadius: 100, background: "#fff", border: "1.5px solid #ebebeb", color: "#888", fontSize: 12, fontWeight: 500, display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ fontSize: 10 }}>{icon}</span>{p}
              </span>
            ))}
          </div>
        )}

        {/* Loader */}
        {isProcessing && <Loader stage={stage} />}

        {/* Clips */}
        {stage === "done" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingBottom: 72 }}>
            {clips.map((clip, i) => <ClipCard key={i} clip={clip} index={i} />)}
          </div>
        )}
      </div>
    </div>
  );
}
