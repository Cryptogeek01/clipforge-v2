import { useState, useRef } from "react";

const STAGES = ["idle", "uploading", "transcribing", "clipping", "done"];

const mockClips = [
  { id: 1, title: "Clip 1", start: "0:00", end: "0:28", hook: 8, retention: 7, shareability: 9, duration: "28s" },
  { id: 2, title: "Clip 2", start: "1:12", end: "1:44", hook: 9, retention: 8, shareability: 8, duration: "32s" },
  { id: 3, title: "Clip 3", start: "2:30", end: "3:01", hook: 7, retention: 9, shareability: 7, duration: "31s" },
];

function ScoreBar({ value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{ display: "flex", gap: 2 }}>
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} style={{
            width: 4, height: 12, borderRadius: 2,
            background: i < value ? "#a3e635" : "rgba(255,255,255,0.1)",
            transition: "background 0.3s"
          }} />
        ))}
      </div>
      <span style={{ fontSize: 12, color: "#a3e635", fontWeight: 700 }}>{value}/10</span>
    </div>
  );
}

function ClipCard({ clip, index }) {
  const [downloading, setDownloading] = useState(false);
  const handleDownload = () => {
    setDownloading(true);
    setTimeout(() => setDownloading(false), 1500);
  };
  return (
    <div style={{
      background: "rgba(255,255,255,0.04)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 16,
      padding: "24px",
      animation: `fadeUp 0.4s ease ${index * 0.1}s both`,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontFamily: "monospace", marginBottom: 4 }}>
            {String(index + 1).padStart(2, "0")}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#fff" }}>{clip.title}</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{
            background: "rgba(163,230,53,0.1)", color: "#a3e635",
            border: "1px solid rgba(163,230,53,0.2)",
            borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600
          }}>{clip.duration}</span>
          <span style={{
            background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)",
            borderRadius: 8, padding: "4px 10px", fontSize: 12
          }}>{clip.start} → {clip.end}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
        {[["hook", clip.hook], ["retention", clip.retention], ["shareability", clip.shareability]].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>{label}</div>
            <ScoreBar value={val} />
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleDownload} style={{
          flex: 1, padding: "11px 0", borderRadius: 10,
          background: downloading ? "rgba(163,230,53,0.2)" : "rgba(163,230,53,0.12)",
          border: "1px solid rgba(163,230,53,0.3)",
          color: "#a3e635", fontWeight: 600, fontSize: 14, cursor: "pointer",
          transition: "all 0.2s"
        }}>
          {downloading ? "Downloading…" : "⬇ Download"}
        </button>
        <button style={{
          padding: "11px 16px", borderRadius: 10,
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.5)", fontSize: 14, cursor: "pointer"
        }}>✂</button>
      </div>
    </div>
  );
}

function Loader({ stage }) {
  const labels = {
    uploading: "Uploading video…",
    transcribing: "Transcribing audio with AI…",
    clipping: "Detecting viral moments…",
  };
  return (
    <div style={{ textAlign: "center", padding: "60px 0" }}>
      <div style={{ position: "relative", width: 72, height: 72, margin: "0 auto 24px" }}>
        <div style={{
          width: 72, height: 72, borderRadius: "50%",
          border: "2px solid rgba(255,255,255,0.06)",
          borderTop: "2px solid #a3e635",
          animation: "spin 1s linear infinite"
        }} />
      </div>
      <div style={{ color: "#fff", fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{labels[stage]}</div>
      <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>This takes a minute — sit tight</div>
    </div>
  );
}

export default function App() {
  const [url, setUrl] = useState("");
  const [stage, setStage] = useState("idle");
  const [clips, setClips] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const handleGenerate = () => {
    if (!url.trim()) return;
    setStage("uploading");
    setTimeout(() => setStage("transcribing"), 1500);
    setTimeout(() => setStage("clipping"), 3500);
    setTimeout(() => { setClips(mockClips); setStage("done"); }, 5500);
  };

  const handleKey = (e) => { if (e.key === "Enter") handleGenerate(); };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0a0a",
      fontFamily: "'DM Sans', system-ui, sans-serif",
      color: "#fff",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:none; } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input::placeholder { color: rgba(255,255,255,0.25); }
        input:focus { outline: none; }
        button { border: none; cursor: pointer; font-family: inherit; }
      `}</style>

      {/* Nav */}
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 32px", borderBottom: "1px solid rgba(255,255,255,0.06)"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: "linear-gradient(135deg, #a3e635, #65a30d)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16
          }}>✂</div>
          <span style={{ fontFamily: "Syne", fontSize: 18, fontWeight: 800, letterSpacing: -0.5 }}>ClipForge</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={{ padding: "8px 18px", borderRadius: 8, background: "transparent", color: "rgba(255,255,255,0.5)", fontSize: 14 }}>Log in</button>
          <button style={{ padding: "8px 18px", borderRadius: 8, background: "#a3e635", color: "#0a0a0a", fontSize: 14, fontWeight: 700 }}>Get started</button>
        </div>
      </nav>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "0 24px" }}>

        {/* Hero */}
        {stage === "idle" && (
          <div style={{ textAlign: "center", padding: "72px 0 48px" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: "rgba(163,230,53,0.08)", border: "1px solid rgba(163,230,53,0.2)",
              borderRadius: 100, padding: "6px 14px", marginBottom: 28
            }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#a3e635", animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: 12, color: "#a3e635", fontWeight: 600 }}>Trusted by 2.2M creators</span>
            </div>

            <h1 style={{
              fontFamily: "Syne", fontSize: "clamp(40px, 8vw, 64px)",
              fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, marginBottom: 20
            }}>
              Turn videos into<br />
              <span style={{ color: "#a3e635" }}>viral shorts</span>
            </h1>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 16, lineHeight: 1.6 }}>
              Drop a YouTube link. Get TikToks, Reels & Shorts — with subtitles, hooks scored, ready to post.
            </p>
          </div>
        )}

        {stage === "done" && (
          <div style={{ padding: "40px 0 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "Syne" }}>✅ Clips Ready</div>
              <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginTop: 4 }}>{clips.length} clips · subtitles included</div>
            </div>
            <button onClick={() => { setStage("idle"); setClips([]); setUrl(""); }} style={{
              padding: "9px 18px", borderRadius: 10, background: "rgba(255,255,255,0.06)",
              color: "rgba(255,255,255,0.6)", fontSize: 13, fontWeight: 600
            }}>Process another</button>
          </div>
        )}

        {/* Input box */}
        {(stage === "idle" || stage === "done") && (
          <div style={{
            background: "rgba(255,255,255,0.04)",
            border: dragOver ? "1px solid rgba(163,230,53,0.5)" : "1px solid rgba(255,255,255,0.08)",
            borderRadius: 16, padding: "6px 6px 6px 18px",
            display: "flex", gap: 10, alignItems: "center",
            marginBottom: 32, transition: "border 0.2s"
          }}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); }}
          >
            <span style={{ fontSize: 18, opacity: 0.4 }}>🔗</span>
            <input
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Paste YouTube or TikTok link…"
              style={{
                flex: 1, background: "transparent", border: "none",
                color: "#fff", fontSize: 15, padding: "10px 0"
              }}
            />
            <button
              onClick={() => fileRef.current?.click()}
              style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)", fontSize: 13 }}
            >Upload</button>
            <button
              onClick={handleGenerate}
              disabled={!url.trim()}
              style={{
                padding: "12px 24px", borderRadius: 10,
                background: url.trim() ? "#a3e635" : "rgba(255,255,255,0.08)",
                color: url.trim() ? "#0a0a0a" : "rgba(255,255,255,0.2)",
                fontWeight: 700, fontSize: 14, transition: "all 0.2s"
              }}
            >Generate ✦</button>
            <input ref={fileRef} type="file" accept="video/*" style={{ display: "none" }} />
          </div>
        )}

        {/* Loader */}
        {["uploading", "transcribing", "clipping"].includes(stage) && <Loader stage={stage} />}

        {/* Clips */}
        {stage === "done" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingBottom: 60 }}>
            {clips.map((clip, i) => <ClipCard key={clip.id} clip={clip} index={i} />)}
          </div>
        )}

        {/* Platform badges */}
        {stage === "idle" && (
          <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap", paddingBottom: 60 }}>
            {["TikTok", "YouTube Shorts", "Instagram Reels", "Twitter/X"].map(p => (
              <span key={p} style={{
                padding: "7px 14px", borderRadius: 100,
                background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.4)", fontSize: 12
              }}>{p}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
