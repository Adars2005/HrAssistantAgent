const AVATARS = [
  {
    id: "lucy",
    name: "Lucy",
    role: "Warm HR Interviewer",
    image: "https://images.pexels.com/photos/30479361/pexels-photo-30479361.jpeg?cs=srgb&dl=pexels-augustocarneirojr-30479361.jpg&fm=jpg",
    voiceHints: ["female", "woman", "jenny", "aria", "zira", "sara"],
    palette: {
      frame: "linear-gradient(180deg, #d7d0c2, #ebe7de)",
      hair: "#1b1412",
      skinA: "#f3cbb6",
      skinB: "#efbea5",
      shirtA: "#86a8d8",
      shirtB: "#5c85c0",
      stripeA: "#87a9db",
      stripeB: "#9cc0ef",
    },
  },
  {
    id: "sofia",
    name: "Sofia",
    role: "Structured Talent Partner",
    image: "https://images.pexels.com/photos/30479371/pexels-photo-30479371.jpeg?cs=srgb&dl=pexels-augustocarneirojr-30479371.jpg&fm=jpg",
    voiceHints: ["female", "woman", "jenny", "aria", "zira", "sara"],
    palette: {
      frame: "linear-gradient(180deg, #ddd7cb, #f0ebe3)",
      hair: "#271916",
      skinA: "#efc6ac",
      skinB: "#e6b598",
      shirtA: "#26282f",
      shirtB: "#15171d",
      stripeA: "#2f323b",
      stripeB: "#20242c",
    },
  },
  {
    id: "jason",
    name: "Jason",
    role: "Technical Hiring Lead",
    image: "https://images.pexels.com/photos/14391922/pexels-photo-14391922.jpeg?cs=srgb&dl=pexels-sandro-tavares-260503371-14391922.jpg&fm=jpg",
    voiceHints: ["male", "man", "guy", "davis", "brian", "david"],
    palette: {
      frame: "linear-gradient(180deg, #ccd4da, #e7edf2)",
      hair: "#3b2a1e",
      skinA: "#eec8af",
      skinB: "#ddb292",
      shirtA: "#23334f",
      shirtB: "#121d2f",
      stripeA: "#29405c",
      stripeB: "#1d2f45",
    },
  },
  {
    id: "jennifer",
    name: "Jennifer",
    role: "Senior People Partner",
    image: "https://images.pexels.com/photos/30479358/pexels-photo-30479358.jpeg?cs=srgb&dl=pexels-augustocarneirojr-30479358.jpg&fm=jpg",
    voiceHints: ["female", "woman", "jenny", "aria", "zira", "sara"],
    palette: {
      frame: "linear-gradient(180deg, #d7d6d6, #efefef)",
      hair: "#d8c8a4",
      skinA: "#efc7b1",
      skinB: "#e5b296",
      shirtA: "#505c72",
      shirtB: "#364155",
      stripeA: "#56637b",
      stripeB: "#49556d",
    },
  },
  {
    id: "marcus",
    name: "Marcus",
    role: "Operations Hiring Manager",
    image: "https://images.pexels.com/photos/15930860/pexels-photo-15930860.jpeg?cs=srgb&dl=pexels-welclick-nepal-477332081-15930860.jpg&fm=jpg",
    voiceHints: ["male", "man", "guy", "davis", "brian", "david"],
    palette: {
      frame: "linear-gradient(180deg, #d9dfdf, #eef3f4)",
      hair: "#1d1c1b",
      skinA: "#dfb290",
      skinB: "#c98d69",
      shirtA: "#5f7285",
      shirtB: "#2e3741",
      stripeA: "#8895a1",
      stripeB: "#5a6571",
    },
  },
  {
    id: "clara",
    name: "Clara",
    role: "Leadership Interviewer",
    image: "https://images.pexels.com/photos/30479371/pexels-photo-30479371.jpeg?cs=srgb&dl=pexels-augustocarneirojr-30479371.jpg&fm=jpg",
    voiceHints: ["female", "woman", "jenny", "aria", "zira", "sara"],
    palette: {
      frame: "linear-gradient(180deg, #ddd7cf, #f1ebe3)",
      hair: "#b38a68",
      skinA: "#f0c3aa",
      skinB: "#dfaa8d",
      shirtA: "#d7e2eb",
      shirtB: "#9eb1c2",
      stripeA: "#edf4fa",
      stripeB: "#cbd9e6",
    },
  },
];

const state = {
  token: localStorage.getItem("token") || "",
  user: JSON.parse(localStorage.getItem("user") || "null"),
  session: null,
  interviewToken: location.pathname.startsWith("/candidate/interview/") ? location.pathname.split("/").pop() : null,
  mediaStream: null,
  recognition: null,
  speaking: false,
  listening: false,
  autoListen: true,
  pendingMicRestart: false,
  availableVoices: [],
  selectedAvatarId: localStorage.getItem("selectedAvatarId") || AVATARS[0].id,
  currentExpression: "neutral",
};

const app = document.querySelector("#app");
const authHeaders = () => (state.token ? { Authorization: `Bearer ${state.token}` } : {});

function selectedAvatar() {
  return AVATARS.find((avatar) => avatar.id === state.selectedAvatarId) || AVATARS[0];
}

function loadVoices() {
  if (!("speechSynthesis" in window)) return;
  state.availableVoices = window.speechSynthesis.getVoices();
}

loadVoices();
if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...authHeaders(), ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    const text = await response.text();
    if (response.status === 401) {
      localStorage.clear();
      state.token = "";
      state.user = null;
      if (!location.pathname.startsWith("/candidate/interview/")) {
        location.href = "/";
      }
    }
    throw new Error(text || "Request failed");
  }
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json") ? response.json() : response.text();
}

function shell(title, body) {
  app.innerHTML = `
    <div class="nav">
      <strong>${title}</strong>
      ${state.user ? `<div class="row"><span class="muted">${state.user.name}</span><button class="secondary" id="logoutBtn">Logout</button></div>` : ""}
    </div>
    ${body}
  `;
  const logout = document.querySelector("#logoutBtn");
  if (logout) {
    logout.addEventListener("click", () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      stopListening();
      localStorage.clear();
      location.href = "/";
    });
  }
}

function setVoiceState(message) {
  const indicator = document.querySelector("#voiceState");
  if (indicator) indicator.textContent = message;
}

function setAvatarExpression(expression = "neutral") {
  state.currentExpression = expression;
  const avatarNode = document.querySelector("#avatarHuman");
  if (avatarNode) {
    avatarNode.setAttribute("data-expression", expression);
  }
  const expressionNode = document.querySelector("#expressionState");
  if (expressionNode) {
    const labels = {
      warm: "Warm and welcoming",
      focused: "Focused follow-up",
      encouraging: "Encouraging close",
      neutral: "Professional listening",
    };
    expressionNode.textContent = labels[expression] || labels.neutral;
  }
}

function expressionForQuestion(session) {
  const type = session?.current_question_type || "";
  const text = (session?.current_question || "").toLowerCase();
  if (type === "opening" || text.includes("thanks for applying")) return "warm";
  if (type === "followup" || text.includes("what did you personally own") || text.includes("tradeoffs")) return "focused";
  if (type === "closing" || text.includes("day one") || text.includes("nearing the end")) return "encouraging";
  return "neutral";
}

function updateMicButton() {
  const button = document.querySelector("#startMic");
  if (!button) return;
  button.textContent = state.listening ? "Stop Mic" : "Mic";
  button.classList.toggle("active", state.listening);
}

function updateSendButton(working = false) {
  const button = document.querySelector("#submitAnswer");
  if (!button) return;
  button.disabled = working;
  button.textContent = working ? "Sending..." : "Send";
}

function avatarStyles(avatar) {
  const palette = avatar.palette;
  return [
    `--avatar-frame:${palette.frame}`,
    `--avatar-hair:${palette.hair}`,
    `--avatar-skin-a:${palette.skinA}`,
    `--avatar-skin-b:${palette.skinB}`,
    `--avatar-shirt-a:${palette.shirtA}`,
    `--avatar-shirt-b:${palette.shirtB}`,
    `--avatar-stripe-a:${palette.stripeA}`,
    `--avatar-stripe-b:${palette.stripeB}`,
  ].join(";");
}

function chooseVoice(avatar) {
  if (!state.availableVoices.length) return null;
  const preferredNames = avatar.voiceHints || ["female", "woman"];
  const lowered = state.availableVoices.map((voice) => ({ voice, name: `${voice.name} ${voice.lang}`.toLowerCase() }));
  return (
    lowered.find((entry) => preferredNames.some((term) => entry.name.includes(term)))?.voice ||
    lowered.find((entry) => entry.voice.lang.toLowerCase().startsWith("en"))?.voice ||
    state.availableVoices[0]
  );
}

function speak(text, options = {}) {
  if (!("speechSynthesis" in window)) return Promise.resolve();
  const avatar = selectedAvatar();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const chosenVoice = chooseVoice(avatar);
    if (chosenVoice) utterance.voice = chosenVoice;
    utterance.rate = avatar.id === "jason" || avatar.id === "marcus" ? 0.98 : 0.94;
    utterance.pitch = avatar.id === "jason" || avatar.id === "marcus" ? 0.92 : 1.04;
    utterance.onstart = () => {
      state.speaking = true;
      state.pendingMicRestart = false;
      setAvatarExpression(options.expression || state.currentExpression || "neutral");
      document.querySelector("#avatarHuman")?.classList.add("speaking");
      setVoiceState(`${avatar.name} is speaking`);
    };
    utterance.onend = () => {
      state.speaking = false;
      document.querySelector("#avatarHuman")?.classList.remove("speaking");
      setAvatarExpression("neutral");
      setVoiceState("Waiting for your answer");
      if (options.autoListen !== false && state.autoListen) {
        queueAutoListen();
      }
      resolve();
    };
    utterance.onerror = () => {
      state.speaking = false;
      document.querySelector("#avatarHuman")?.classList.remove("speaking");
      setVoiceState("Voice output unavailable");
      resolve();
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

function ensureTranscriptBottom() {
  const transcript = document.querySelector("#transcript");
  if (transcript) transcript.scrollTop = transcript.scrollHeight;
}

function transcriptHtml(turns = []) {
  return turns.map((turn) => `
    <div class="turn ai"><strong>AI:</strong> ${turn.question}</div>
    <div class="turn candidate"><strong>You:</strong> ${turn.answer}</div>
  `).join("");
}

function hrDeliveryHint(session) {
  const type = session?.current_question_type || "";
  if (type === "opening") return "Opening calmly like a professional recruiter";
  if (type === "followup") return "Probing for depth and ownership";
  if (type === "closing") return "Wrapping up on a supportive note";
  return "Listening and assessing";
}

function formatTimestamp(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}

function avatarVisual(avatar, compact = false) {
  if (avatar.image) {
    return `<div class="${compact ? "avatar-thumb compact" : "avatar-thumb"}" style="background-image:url('${avatar.image}')"></div>`;
  }
  return `
    <div class="${compact ? "avatar-thumb compact generated" : "avatar-thumb generated"}" style="${avatarStyles(avatar)}">
      <div class="avatar-thumb-head"></div>
      <div class="avatar-thumb-body"></div>
    </div>
  `;
}

async function downloadCandidateReport(candidateId, fileName) {
  const response = await fetch(`/api/candidates/${candidateId}/report`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Report download failed");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || `candidate-report-${candidateId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createRecognizer() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    state.listening = true;
    setVoiceState("Listening...");
    updateMicButton();
  };

  recognition.onresult = (event) => {
    let finalText = "";
    let interimText = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const chunk = event.results[index][0].transcript;
      if (event.results[index].isFinal) {
        finalText += `${chunk} `;
      } else {
        interimText += `${chunk} `;
      }
    }
    const answerText = document.querySelector("#answerText");
    if (answerText) {
      const finalValue = answerText.dataset.finalValue || "";
      if (finalText.trim()) {
        answerText.dataset.finalValue = `${finalValue} ${finalText}`.trim();
      }
      answerText.value = `${answerText.dataset.finalValue || ""} ${interimText}`.trim();
    }
  };

  recognition.onerror = () => {
    state.listening = false;
    updateMicButton();
    setVoiceState("Mic issue detected. You can type and send your answer.");
  };

  recognition.onend = () => {
    state.listening = false;
    updateMicButton();
    const answerText = document.querySelector("#answerText");
    if (answerText && answerText.dataset.finalValue) {
      answerText.value = answerText.dataset.finalValue.trim();
    }
    if (state.pendingMicRestart && !state.speaking && state.autoListen) {
      state.pendingMicRestart = false;
      setTimeout(() => startListening(), 250);
      return;
    }
    if (!state.speaking) {
      setVoiceState("Waiting for your answer");
    }
  };

  return recognition;
}

function stopListening() {
  state.pendingMicRestart = false;
  if (state.recognition && state.listening) {
    state.recognition.stop();
  }
}

function startListening() {
  if (!state.recognition) {
    state.recognition = createRecognizer();
  }
  if (!state.recognition) {
    alert("Speech recognition is not available in this browser. Please use Chrome or Edge, or type your answer.");
    return;
  }
  if (state.speaking) {
    state.pendingMicRestart = true;
    return;
  }
  const answerText = document.querySelector("#answerText");
  if (answerText) {
    answerText.dataset.finalValue = answerText.value.trim();
  }
  try {
    state.recognition.start();
  } catch {
    setVoiceState("Mic is already active");
  }
}

function queueAutoListen() {
  state.pendingMicRestart = true;
  if (!state.listening) {
    setTimeout(() => startListening(), 300);
  }
}

async function attachCamera(videoNode) {
  if (!navigator.mediaDevices?.getUserMedia || !videoNode) return;
  try {
    state.mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    videoNode.srcObject = state.mediaStream;
  } catch {
    videoNode.replaceWith(
      Object.assign(document.createElement("div"), {
        className: "candidate-video candidate-video-fallback",
        textContent: "Camera unavailable",
      }),
    );
  }
}

function startTimer(deadlineIso) {
  const timer = document.querySelector("#sessionTimer");
  if (!timer) return;
  let interval = null;
  const tick = () => {
    const diff = Math.max(0, new Date(deadlineIso).getTime() - Date.now());
    const minutes = String(Math.floor(diff / 60000)).padStart(2, "0");
    const seconds = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
    timer.textContent = `${minutes}:${seconds}`;
    if (diff <= 0 && interval) clearInterval(interval);
  };
  tick();
  interval = setInterval(tick, 1000);
}

function loginView() {
  shell("HR Screening Agent", `
    <div class="hero">
      <h1>Autonomous AI HR Screening</h1>
      <p>HR login, candidate login, browser interview, and AI evaluation in one runnable local app.</p>
    </div>
    <div class="card" style="margin-bottom:20px;">
      <h2>Demo Access</h2>
      <div class="grid two">
        <div class="demo-box">
          <strong>HR Demo</strong>
          <div>Email: hr@chiacon.local</div>
          <div>Password: hr123</div>
          <div class="row" style="margin-top:10px;"><button id="quickHrLogin">Enter HR Demo</button></div>
        </div>
        <div class="demo-box">
          <strong>Candidate Demo</strong>
          <div>Email: candidate@chiacon.local</div>
          <div>Password: candidate123</div>
          <div class="row" style="margin-top:10px;"><button id="quickCandidateLogin">Enter Candidate Demo</button></div>
        </div>
      </div>
      <div class="row" style="margin-top:12px;">
        <button id="seedDemoBatch">Seed Demo Batch</button>
        <div id="seedResult" class="muted"></div>
      </div>
    </div>
    <div class="grid two">
      <div class="card">
        <h2>HR Login</h2>
        <p class="muted">Demo account: hr@chiacon.local / hr123</p>
        <div class="stack">
          <input id="hrEmail" value="hr@chiacon.local" />
          <input id="hrPassword" type="password" value="hr123" />
          <div id="hrError" class="muted"></div>
          <button id="hrLogin">Login as HR</button>
        </div>
      </div>
      <div class="card">
        <h2>Candidate Login</h2>
        <p class="muted">Use candidate email from uploaded CV and default password candidate123.</p>
        <div class="stack">
          <input id="candidateEmail" placeholder="candidate email" />
          <input id="candidatePassword" type="password" value="candidate123" />
          <div id="candidateError" class="muted"></div>
          <button id="candidateLogin">Login as Candidate</button>
        </div>
      </div>
    </div>
  `);

  document.querySelector("#hrLogin").addEventListener("click", () => handleLogin("hr"));
  document.querySelector("#candidateLogin").addEventListener("click", () => handleLogin("candidate"));
  document.querySelector("#seedDemoBatch").addEventListener("click", seedDemoBatch);
  document.querySelector("#quickHrLogin").addEventListener("click", async () => {
    document.querySelector("#hrEmail").value = "hr@chiacon.local";
    document.querySelector("#hrPassword").value = "hr123";
    await handleLogin("hr");
  });
  document.querySelector("#quickCandidateLogin").addEventListener("click", async () => {
    document.querySelector("#candidateEmail").value = "candidate@chiacon.local";
    document.querySelector("#candidatePassword").value = "candidate123";
    await handleLogin("candidate");
  });
}

async function seedDemoBatch() {
  const resultNode = document.querySelector("#seedResult");
  resultNode.textContent = "Seeding demo batch...";
  try {
    const payload = await request("/api/demo/seed", {
      method: "POST",
      headers: { Authorization: "Bearer dev-secret" },
    });
    resultNode.textContent = `Demo ready. Candidate login: ${payload.candidate_email} / candidate123`;
    resultNode.classList.add("success");
    const candidateInput = document.querySelector("#candidateEmail");
    if (candidateInput) candidateInput.value = payload.candidate_email;
  } catch {
    resultNode.textContent = "Demo seed failed.";
  }
}

async function handleLogin(role) {
  const email = document.querySelector(role === "hr" ? "#hrEmail" : "#candidateEmail").value;
  const password = document.querySelector(role === "hr" ? "#hrPassword" : "#candidatePassword").value;
  const errorNode = document.querySelector(role === "hr" ? "#hrError" : "#candidateError");
  errorNode.textContent = "";
  try {
    const payload = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, role }),
    });
    state.token = payload.token;
    state.user = payload.user;
    localStorage.setItem("token", state.token);
    localStorage.setItem("user", JSON.stringify(state.user));
    render();
  } catch {
    errorNode.textContent = role === "hr"
      ? "HR login failed. Use hr@chiacon.local / hr123."
      : "Candidate login failed. Use the uploaded candidate email and password candidate123.";
  }
}

async function hrDashboard() {
  const data = await request("/api/hr/dashboard");
  const jobsById = Object.fromEntries((data.jobs || []).map((job) => [job.job_id, job]));
  const sessionsByCandidate = {};
  for (const session of data.sessions || []) {
    const existing = sessionsByCandidate[session.candidate_id];
    if (!existing) {
      sessionsByCandidate[session.candidate_id] = session;
      continue;
    }
    const existingStarted = new Date(existing.started_at || 0).getTime();
    const nextStarted = new Date(session.started_at || 0).getTime();
    if (nextStarted >= existingStarted) {
      sessionsByCandidate[session.candidate_id] = session;
    }
  }
  shell("HR Dashboard", `
    <div class="grid two">
      <div class="card">
        <h2>Upload Job and CVs</h2>
        <div class="stack">
          <input id="companyName" placeholder="Company name" value="Chiacon Consulting" />
          <input id="jobTitle" placeholder="Role title" />
          <textarea id="jobText" rows="6" placeholder="Paste the JD here, or upload a PDF/DOCX/TXT file below..."></textarea>
          <input id="jobFile" type="file" accept=".txt,.pdf,.docx" />
          <input id="cvFiles" type="file" multiple accept=".txt,.pdf,.docx" />
          <textarea id="candidateEmails" rows="4" placeholder="Optional candidate emails, one per line, in the same order as the CV uploads..."></textarea>
          <input id="candidateEmailFile" type="file" accept=".txt,.pdf,.docx" />
          <div class="row">
            <button id="createTextJob">Create Job From Text</button>
            <button id="uploadBatch">Upload Files</button>
          </div>
          <div class="muted" id="uploadResult"></div>
        </div>
      </div>
      <div class="card">
        <h2>Outbox</h2>
        <div class="list">${(data.outbox || []).filter((item) => item.to).map((item) => `
          <div class="card">
            <div class="row"><strong>${item.subject || "Stored email"}</strong><span class="pill">${item.sent_at ? formatTimestamp(item.sent_at) : "Saved locally"}</span></div>
            <div class="muted">From: ${item.from || "noreply@gmail.com"}</div>
            <div class="muted">To: ${item.to || "-"}</div>
          </div>
        `).join("") || '<p class="muted">Emails will be written locally when SMTP is not configured.</p>'}</div>
      </div>
    </div>
    <div class="card" style="margin-top:20px;">
      <h2>Jobs</h2>
      <div class="list">
        ${(data.jobs || []).map((job) => `
          <div class="card">
            <div class="row"><strong>${job.title}</strong><span class="pill">${job.company_name || "Chiacon Consulting"}</span><span class="pill">${job.job_id}</span></div>
            <p class="muted">${job.candidates.length} candidates</p>
            <table class="table">
              <thead><tr><th>Name</th><th>Status</th><th>Interview Timeline</th><th>Interview Link</th><th>Report</th></tr></thead>
              <tbody id="job-${job.job_id}"></tbody>
            </table>
          </div>`).join("") || '<p class="muted">No jobs uploaded yet.</p>'}
      </div>
    </div>
    <div class="card" style="margin-top:20px;">
      <h2>Completed Interviews</h2>
      <div class="list">
        ${(data.candidates || []).filter((candidate) => (candidate.interview_transcript || []).length).map((candidate) => {
          const session = sessionsByCandidate[candidate.candidate_id] || {};
          const job = jobsById[candidate.job_id] || {};
          return `
            <details class="completed-card">
              <summary>
                <div>
                  <strong>${candidate.name}</strong>
                  <div class="muted">${candidate.email || "-"}</div>
                </div>
                <div class="summary-meta">
                  <span class="pill">${job.title || "Role"}</span>
                  <span class="pill">${formatTimestamp(session.completed_at || candidate.updated_at)}</span>
                </div>
              </summary>
              <div class="completed-body">
                <div class="completed-column">
                  <h3>Transcript</h3>
                  <div class="transcript compact">${(candidate.interview_transcript || []).map((turn) => `
                    <div class="turn ${turn.role === "ai" ? "ai" : "candidate"}">
                      <strong>${turn.role === "ai" ? "AI" : "Candidate"}:</strong> ${turn.text}
                      <div class="muted">${formatTimestamp(turn.timestamp)}</div>
                    </div>
                  `).join("")}</div>
                </div>
                <div class="completed-column">
                  <h3>Interview Notes</h3>
                  <div class="list">
                    ${(candidate.interview_notes || []).map((note, index) => `
                      <div class="note-card">
                        <strong>Note ${index + 1}</strong>
                        <div>${note.summary || "-"}</div>
                        <div class="muted">Ownership: ${note.ownership_signal ? "Yes" : "No"} | Metrics: ${note.metric_signal ? "Yes" : "No"} | Tradeoffs: ${note.tradeoff_signal ? "Yes" : "No"}</div>
                      </div>
                    `).join("") || '<div class="muted">No notes captured.</div>'}
                  </div>
                </div>
              </div>
            </details>
          `;
        }).join("") || '<p class="muted">Completed interview transcripts and notes will appear here.</p>'}
      </div>
    </div>
  `);

  for (const job of data.jobs || []) {
    const status = await request(`/api/jobs/${job.job_id}/status`);
    const tbody = document.querySelector(`#job-${job.job_id}`);
    tbody.innerHTML = (status.candidates || []).map((candidate) => `
      <tr>
        <td>${candidate.name}<div class="muted">${candidate.email || ""}</div></td>
        <td>${candidate.status}</td>
        <td>
          <div class="timestamp-stack">
            <div><strong>Created:</strong> ${formatTimestamp(candidate.created_at)}</div>
            <div><strong>Started:</strong> ${formatTimestamp((sessionsByCandidate[candidate.candidate_id] || {}).started_at)}</div>
            <div><strong>Completed:</strong> ${formatTimestamp((sessionsByCandidate[candidate.candidate_id] || {}).completed_at)}</div>
          </div>
        </td>
        <td><a href="/candidate/interview/${candidate.interview_token}" target="_blank">Open interview</a></td>
        <td>${candidate.report_pdf_path ? `<button class="secondary report-download" data-candidate-id="${candidate.candidate_id}" data-report-name="${candidate.name.replace(/"/g, "&quot;")}-report.pdf">Download PDF</button>` : "-"}</td>
      </tr>
    `).join("");
  }

  document.querySelectorAll(".report-download").forEach((button) => {
    button.addEventListener("click", async () => {
      const original = button.textContent;
      button.disabled = true;
      button.textContent = "Preparing...";
      try {
        await downloadCandidateReport(button.dataset.candidateId, button.dataset.reportName);
      } catch {
        alert("Report download failed. Please try again.");
      } finally {
        button.disabled = false;
        button.textContent = original;
      }
    });
  });

  document.querySelector("#uploadBatch").addEventListener("click", uploadBatch);
  document.querySelector("#createTextJob").addEventListener("click", createTextJob);
}

async function uploadBatch() {
  const jobFile = document.querySelector("#jobFile").files[0];
  const cvFiles = [...document.querySelector("#cvFiles").files];
  const emailFile = document.querySelector("#candidateEmailFile").files[0];
  const emailText = document.querySelector("#candidateEmails").value.trim();
  const resultNode = document.querySelector("#uploadResult");
  let jobId = resultNode.dataset.jobId || "";
  if (!jobId && !jobFile) {
    resultNode.textContent = "Upload a JD file or create a job from pasted JD text first.";
    return;
  }
  if (!cvFiles.length) {
    resultNode.textContent = "Upload at least one candidate CV.";
    return;
  }
  if (!jobId) {
    const jobForm = new FormData();
    jobForm.append("file", jobFile);
    const jobResponse = await fetch("/api/jobs", { method: "POST", headers: authHeaders(), body: jobForm });
    if (!jobResponse.ok) {
      resultNode.textContent = await jobResponse.text();
      return;
    }
    const job = await jobResponse.json();
    jobId = job.job_id;
  }
  const cvForm = new FormData();
  cvFiles.forEach((file) => cvForm.append("files", file));
  if (emailText) cvForm.append("email_text", emailText);
  if (emailFile) cvForm.append("email_file", emailFile);
  const candidateResponse = await fetch(`/api/jobs/${jobId}/candidates`, {
    method: "POST",
    headers: authHeaders(),
    body: cvForm,
  });
  if (!candidateResponse.ok) {
    resultNode.textContent = await candidateResponse.text();
    return;
  }
  const result = await candidateResponse.json();
  resultNode.textContent = `Uploaded ${result.candidates.length} candidates.`;
  hrDashboard();
}

async function createTextJob() {
  const companyName = document.querySelector("#companyName").value.trim();
  const title = document.querySelector("#jobTitle").value.trim();
  const jdText = document.querySelector("#jobText").value.trim();
  const resultNode = document.querySelector("#uploadResult");
  if (!jdText) {
    resultNode.textContent = "Paste a job description first.";
    return;
  }
  const job = await request("/api/jobs/text", {
    method: "POST",
    body: JSON.stringify({ title, jd_text: jdText, company_name: companyName }),
  });
  resultNode.textContent = `Job created: ${job.title} at ${job.company_name}. Now upload candidate CVs.`;
  resultNode.dataset.jobId = job.job_id;
}

async function candidateDashboard() {
  const dashboard = await request(`/api/candidate/dashboard/${state.user.candidate_id}`);
  const candidate = dashboard.candidate;
  if (!candidate) {
    shell("Candidate Dashboard", `
      <div class="card">
        <h2>No Candidate Session Found</h2>
        <p class="muted">This candidate login is only available after HR uploads a CV or after you seed the demo batch from the login page.</p>
        <div class="row">
          <button id="backToLogin">Back to Login</button>
        </div>
      </div>
    `);
    document.querySelector("#backToLogin").addEventListener("click", () => {
      localStorage.clear();
      location.href = "/";
    });
    return;
  }
  const activeSession = (dashboard.sessions || []).find((item) => item.status === "ACTIVE");
  shell("Candidate Dashboard", `
    <div class="grid two">
      <div class="card">
        <h2>Welcome ${candidate.name}</h2>
        <p class="muted">Role interview link available until ${new Date(candidate.interview_deadline_iso).toLocaleString()}.</p>
        <div class="stack">
          <div><strong>Status:</strong> ${candidate.status}</div>
          <div><strong>Interview Link:</strong> <a href="/candidate/interview/${candidate.interview_token}">Join Interview</a></div>
          <div><strong>Meeting URL:</strong> ${candidate.meeting_url || "-"}</div>
        </div>
      </div>
      <div class="card">
        <h2>Latest Result</h2>
        ${candidate.scorecard && candidate.scorecard.verdict ? `
          <div class="pill">${candidate.scorecard.verdict}</div>
          <p>Confidence: ${candidate.scorecard.confidence_score}</p>
          <p>${candidate.scorecard.executive_summary || ""}</p>` : '<p class="muted">Complete the interview to generate evaluation.</p>'}
      </div>
    </div>
    <div class="card" style="margin-top:20px;">
      <h2>Interview Session</h2>
      <p class="muted">Choose an interviewer avatar, then join a two-way voice session.</p>
      <div class="avatar-picker" id="dashboardAvatarPicker">
        ${AVATARS.map((avatar) => `
          <button class="avatar-option ${avatar.id === state.selectedAvatarId ? "selected" : ""}" data-avatar-id="${avatar.id}">
            ${avatarVisual(avatar, true)}
            <span class="avatar-option-name">${avatar.name}</span>
            <span class="avatar-option-role">${avatar.role}</span>
          </button>
        `).join("")}
      </div>
      ${activeSession ? `<p class="muted">Resume your active session.</p><button id="resumeSession">Resume Interview</button>` : `<button id="startSession">Start Interview</button>`}
    </div>
  `);

  document.querySelectorAll("[data-avatar-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedAvatarId = button.dataset.avatarId;
      localStorage.setItem("selectedAvatarId", state.selectedAvatarId);
      candidateDashboard();
    });
  });

  const start = document.querySelector("#startSession");
  if (start) start.addEventListener("click", async () => {
    const session = await request(`/api/interviews/${candidate.candidate_id}/start`, { method: "POST" });
    location.href = `/candidate/interview/${candidate.interview_token}?session=${session.session_id}`;
  });
  const resume = document.querySelector("#resumeSession");
  if (resume) resume.addEventListener("click", () => {
    location.href = `/candidate/interview/${candidate.interview_token}?session=${activeSession.session_id}`;
  });
}

async function interviewView() {
  const token = state.interviewToken;
  const candidate = await request(`/api/candidate/by-token/${token}`);
  if (!candidate) {
    shell("Candidate Interview", `
      <div class="card">
        <h2>Interview Link Not Found</h2>
        <p class="muted">This interview token is invalid or the candidate record has not been created yet.</p>
      </div>
    `);
    return;
  }
  let sessionId = new URLSearchParams(location.search).get("session");
  if (!sessionId) {
    const session = await fetch(`/api/interviews/${candidate.candidate_id}/start`, {
      method: "POST",
      headers: authHeaders(),
    }).then((response) => response.json());
    sessionId = session.session_id;
    history.replaceState({}, "", `${location.pathname}?session=${sessionId}`);
  }
  const sessionBundle = await request(`/api/candidate/dashboard/${candidate.candidate_id}`);
  const active = (sessionBundle.sessions || []).find((item) => item.session_id === sessionId) || (sessionBundle.sessions || [])[0];
  const avatar = selectedAvatar();
  document.body.classList.add("interview-shell");

  shell("Candidate Interview", `
    <div class="interview-stage">
      <div class="stage-topbar">
        <div class="timer-badge">Remaining - <strong id="sessionTimer">00:00</strong></div>
        <div class="timer-badge"><span class="status-dot"></span><span id="voiceState">Preparing interview</span></div>
        <div class="timer-badge"><span id="expressionState">${hrDeliveryHint(active)}</span></div>
      </div>
      <div class="avatar-stage">
        <div class="avatar-frame" id="avatarFrame" style="${avatarStyles(avatar)}">
          ${avatar.image ? `
            <div class="avatar-photo" id="avatarHuman" style="background-image:url('${avatar.image}')">
              <div class="avatar-photo-mouth"></div>
            </div>
          ` : `
            <div class="avatar-human" id="avatarHuman">
              <div class="avatar-hair"></div>
              <div class="avatar-head">
                <div class="avatar-brow left"></div>
                <div class="avatar-brow right"></div>
                <div class="avatar-eye left"></div>
                <div class="avatar-eye right"></div>
                <div class="avatar-nose"></div>
                <div class="avatar-mouth"></div>
              </div>
              <div class="avatar-neck"></div>
              <div class="avatar-body"></div>
              <div class="avatar-shirt"></div>
            </div>
          `}
          <div class="avatar-caption">
            <strong>${avatar.name}</strong>
            <span>${avatar.role}</span>
          </div>
        </div>
      </div>
      <div class="candidate-tile">
        <video id="candidateVideo" class="candidate-video" autoplay playsinline muted></video>
        <div class="candidate-label">${candidate.name}</div>
      </div>
      <div class="control-dock">
        <button class="control-btn" id="playQuestion">Replay</button>
        <button class="control-btn" id="startMic">Mic</button>
        <button class="control-btn secondary wide" id="submitAnswer">Send</button>
        <button class="control-btn end" id="finishInterview">End Interview</button>
      </div>
    </div>
    <div class="question-panel">
      <div class="question-card">
        <h2>Live Interview</h2>
        <p class="muted">The agent opens like a recruiter, asks JD-based questions, and saves your transcript for final evaluation.</p>
        <div class="session-meta">
          <div class="pill">${active.company_name || "Chiacon Consulting"}</div>
          <div class="pill">${active.job_title || "Role Assessment"}</div>
          <div class="pill">${active.duration_minutes || 15} minute session</div>
        </div>
        <div class="avatar-picker compact">
          ${AVATARS.map((item) => `
            <button class="avatar-option ${item.id === state.selectedAvatarId ? "selected" : ""}" data-avatar-id="${item.id}">
              ${avatarVisual(item, true)}
              <span class="avatar-option-name">${item.name}</span>
            </button>
          `).join("")}
        </div>
        <h3>Current Question</h3>
        <p id="questionText">${active.current_question}</p>
        <textarea id="answerText" rows="7" placeholder="Speak or type your answer here..."></textarea>
        <div class="answer-actions">
          <div class="pill">Two-way voice enabled</div>
          <div class="pill">Transcript stored</div>
          <div class="pill">JD follow-ups active</div>
        </div>
        <p class="muted">Tip: click Mic once and the app will keep listening after each AI question. You can still type and press Send any time.</p>
      </div>
      <div class="question-card">
        <h2>Interview Notes</h2>
        <div id="transcript" class="transcript">${transcriptHtml(active.turns || [])}</div>
      </div>
    </div>
  `);

  attachCamera(document.querySelector("#candidateVideo"));
  startTimer(active.deadline_at);
  ensureTranscriptBottom();
  state.session = active;
  setAvatarExpression(expressionForQuestion(active));
  if (!state.recognition) {
    state.recognition = createRecognizer();
  }

  document.querySelectorAll("[data-avatar-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedAvatarId = button.dataset.avatarId;
      localStorage.setItem("selectedAvatarId", state.selectedAvatarId);
      interviewView();
    });
  });

  document.querySelector("#playQuestion").addEventListener("click", () => {
    speak(document.querySelector("#questionText").textContent, { expression: expressionForQuestion(state.session) });
  });

  document.querySelector("#startMic").addEventListener("click", () => {
    if (state.listening) {
      stopListening();
      return;
    }
    startListening();
  });

  document.querySelector("#submitAnswer").addEventListener("click", async () => {
    const answerNode = document.querySelector("#answerText");
    const answer = answerNode.value.trim();
    if (!answer) return;
    stopListening();
    updateSendButton(true);
    setVoiceState("Reviewing your answer");
    try {
      const next = await request(`/api/interviews/${sessionId}/answer`, {
        method: "POST",
        body: JSON.stringify({ answer }),
      });
      state.session = next;
      document.querySelector("#transcript").innerHTML = transcriptHtml(next.turns || []);
      document.querySelector("#questionText").textContent = next.current_question;
      setAvatarExpression(expressionForQuestion(next));
      const expressionNode = document.querySelector("#expressionState");
      if (expressionNode) expressionNode.textContent = hrDeliveryHint(next);
      answerNode.value = "";
      answerNode.dataset.finalValue = "";
      ensureTranscriptBottom();
      await speak(next.current_question, { expression: expressionForQuestion(next) });
    } finally {
      updateSendButton(false);
    }
  });

  document.querySelector("#finishInterview").addEventListener("click", async () => {
    if (!confirm("Are you sure you want to end the interview and submit it for evaluation?")) return;
    stopListening();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    await request(`/api/interviews/${sessionId}/complete`, { method: "POST" });
    alert("Interview submitted. Your report has been generated for HR.");
    location.href = "/candidate";
  });

  updateMicButton();
  updateSendButton(false);
  await speak(active.current_question, { expression: expressionForQuestion(active) });
}

async function render() {
  if (!location.pathname.startsWith("/candidate/interview/")) {
    document.body.classList.remove("interview-shell");
  }
  if (state.interviewToken) return interviewView();
  if (!state.user) return loginView();
  if (state.user.role === "hr") return hrDashboard();
  return candidateDashboard();
}

render().catch((error) => {
  app.innerHTML = `<div class="card"><h2>App Error</h2><pre>${error.message}</pre></div>`;
});
