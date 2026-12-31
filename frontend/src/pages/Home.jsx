import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Landing from "../components/Landing";

function Home() {
  const navigate = useNavigate();
  const [sessionMsg, setSessionMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth    = params.get("auth");
    const token   = params.get("token");
    const role    = params.get("role");
    const name    = params.get("name");
    const session = params.get("session");

    if (auth === "success" && token) {
      localStorage.setItem("token", token);
      localStorage.setItem("role",  role);
      localStorage.setItem("name",  name);
      window.history.replaceState({}, "", "/");
      navigate(role === "student" ? "/student" : "/organizer");
    } else if (auth === "error") {
      window.history.replaceState({}, "", "/");
    } else if (session === "expired") {
      setSessionMsg("Your session expired. Please log in again.");
      window.history.replaceState({}, "", "/");
    }
  }, []);

  return (
    <div>
      {sessionMsg && (
        <div style={{
          position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)",
          background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)",
          color: "#fca5a5", padding: "12px 24px", borderRadius: 12,
          fontSize: 14, fontWeight: 600, zIndex: 99999,
          fontFamily: "'Inter',sans-serif", display: "flex", alignItems: "center", gap: 8,
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        }}>
          ⚠️ {sessionMsg}
          <button onClick={() => setSessionMsg("")} style={{ background: "none", border: "none", color: "#fca5a5", cursor: "pointer", fontSize: 16, padding: 0, marginLeft: 8 }}>✕</button>
        </div>
      )}
      <Landing />
    </div>
  );
}

export default Home;
