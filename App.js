import { useEffect, useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

const API = "http://localhost:5000";

const isTextFile = (name) =>
  /\.(js|ts|json|txt|md|py|html|css)$/i.test(name);

function App() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(localStorage.getItem("token") || "");

  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [projects, setProjects] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContent, setFileContent] = useState("");

  const [aiResponse, setAiResponse] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);

  // ================= AUTH =================

  const login = async () => {
    try {
      const r = await fetch(`${API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const d = await r.json();

      if (!r.ok) {
        alert(d.error || "Login failed");
        return;
      }

      localStorage.setItem("token", d.token);
      setToken(d.token);
      alert("Login successful");

    } catch (err) {
      alert("Server not reachable");
    }
  };

  const signup = async () => {
    try {
      if (!email || !password) {
        alert("Email and password required");
        return;
      }

      const r = await fetch(`${API}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }) // ✅ FIXED
      });

      const d = await r.json();

      if (!r.ok) {
        alert(d.error || "Signup failed");
        return;
      }

      alert("Signup successful. Now login.");

    } catch {
      alert("Signup failed");
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken("");
    setProjects([]);
    setFileContent("");
    setAiResponse("");
  };

  // ================= PROJECT =================

  const fetchProjects = async () => {
    try {
      const r = await fetch(`${API}/projects`, {
        headers: { Authorization: token }
      });

      if (!r.ok) return;

      const data = await r.json();
      setProjects(data);

    } catch {
      console.log("Error fetching projects");
    }
  };

  useEffect(() => {
    if (token) fetchProjects();
  }, [token]);

  const createProject = async () => {
    if (!projectName) return alert("Enter project name");

    const r = await fetch(`${API}/create-project`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token
      },
      body: JSON.stringify({ name: projectName, description })
    });

    if (!r.ok) {
      alert("Project creation failed");
      return;
    }

    setProjectName("");
    setDescription("");
    fetchProjects();
  };

  const deleteProject = async (id) => {
    if (!window.confirm("Delete project?")) return;

    const r = await fetch(`${API}/delete-project/${id}`, {
      method: "DELETE",
      headers: { Authorization: token }
    });

    if (!r.ok) {
      alert("Delete failed");
      return;
    }

    setFileContent("");
    setAiResponse("");
    fetchProjects();
  };

  // ================= FILE =================

  const uploadFile = async (projectId) => {
    if (!selectedFile) return alert("Select a file");

    const fd = new FormData();
    fd.append("file", selectedFile);

    const r = await fetch(`${API}/upload-file/${projectId}`, {
      method: "POST",
      headers: { Authorization: token },
      body: fd
    });

    if (!r.ok) {
      alert("Upload failed");
      return;
    }

    setSelectedFile(null);
    fetchProjects();
  };

  const viewFile = async (storedName, originalName) => {
  if (!isTextFile(originalName)) {
    alert("Binary file cannot be previewed");
    return;
  }

  const r = await fetch(
    `${API}/file/${encodeURIComponent(storedName)}`
  );

  if (!r.ok) {
    alert("File not found on server");
    return;
  }

  const text = await r.text();
  setFileContent(text);
  setAiResponse("");
  };


  const deleteFile = async (pid, storedName) => {
    if (!window.confirm("Delete this file?")) return;

    const r = await fetch(
      `${API}/delete-file/${pid}/${encodeURIComponent(storedName)}`,
      {
        method: "DELETE",
        headers: { Authorization: token }
      }
    );

    if (!r.ok) {
      alert("Delete failed");
      return;
    }

    setFileContent("");
    setAiResponse("");
    fetchProjects();
  };

  // ================= AI =================

  const explainAI = async () => {
    if (!fileContent) return alert("Select a file first");

    setLoadingAI(true);

    try {
      const r = await fetch(`${API}/ai-explain`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token
        },
        body: JSON.stringify({ code: fileContent })
      });

      const d = await r.json();
      setAiResponse(d.explanation || "No response");

    } catch {
      setAiResponse("AI request failed");
    }

    setLoadingAI(false);
  };

  // ================= UI =================

  return (
    <div style={{ padding: 30 }}>
      <h1>🚀 DevFlow AI</h1>

      {!token && (
        <>
          <input
            placeholder="Name"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <input
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />

          <button onClick={login}>Login</button>
          <button onClick={signup}>Signup</button>
        </>
      )}

      {token && (
        <>
          <button onClick={logout}>Logout</button>

          <h2>Create Project</h2>
          <input
            placeholder="Project Name"
            value={projectName}
            onChange={e => setProjectName(e.target.value)}
          />

          <input
            placeholder="Description"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />

          <button onClick={createProject}>Create</button>

          {projects.map(p => (
            <div
              key={p._id}
              style={{
                border: "1px solid gray",
                padding: 15,
                marginTop: 15
              }}
            >
              <h3>{p.name}</h3>
              <p>{p.description}</p>

              <button onClick={() => deleteProject(p._id)}>
                🗑 Delete Project
              </button>

              <br /><br />

              <input
                type="file"
                onChange={e => setSelectedFile(e.target.files[0])}
              />

              <button onClick={() => uploadFile(p._id)}>
                Upload
              </button>

              <h4>Files</h4>
              {p.files.map(f => {

              const displayName =
                f.originalName || f.filename || "unknown";

              const stored =
                f.storedName || f.filename;

              return (
                <div key={stored}>
                <span
                    style={{ cursor: "pointer", color: "blue" }}
                    onClick={() => viewFile(stored, displayName)}
                  >
                    📄 {displayName}
                  </span>

                  <button onClick={() => deleteFile(p._id, stored)}>
                    ❌
                  </button>
                </div>
              );
            })}
            
                </div>
              ))}
            
        

          <h2>File Viewer</h2>
          <SyntaxHighlighter style={oneDark}>
            {fileContent}
          </SyntaxHighlighter>

          <button onClick={explainAI}>
            🤖 Explain with AI
          </button>

          <pre>
            {loadingAI ? "AI thinking..." : aiResponse}
          </pre>
        </>
      )}
    </div>
  );
}

export default App;
