let songs = getStoredSongs();
let editingId = null;
let adminToken = null;

const list = document.getElementById("songAdminList");
const modal = document.getElementById("editorModal");
const form = document.getElementById("songForm");
const adminSearch = document.getElementById("adminSearch");
const loginPage = document.getElementById("adminLogin");
const dashboard = document.getElementById("adminDashboard");
const chordButtons = document.getElementById("chordButtons");
const lyricsInput = document.getElementById("lyrics");
const categoryOptions = document.getElementById("categoryOptions");
const chordRoots = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const chordTypes = {
  major: chordRoots,
  minor: chordRoots.map(root => `${root}m`),
  seventh: chordRoots.flatMap(root => [`${root}7`, `${root}maj7`, `${root}m7`])
};

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function renderCategoryOptions() {
  const categories = [...new Set(songs.map(song => song.category).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second));
  categoryOptions.innerHTML = "";
  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    categoryOptions.appendChild(option);
  });
}

function renderSongs() {
  const query = adminSearch.value.trim().toLowerCase();
  const visibleSongs = songs.filter(song => `${song.title} ${song.category} ${song.key}`.toLowerCase().includes(query));
  document.getElementById("adminSongCount").textContent = songs.length;
  renderCategoryOptions();
  list.innerHTML = "";

  if (!visibleSongs.length) {
    list.innerHTML = '<div class="empty-list">No songs found. Add a new one or try another search.</div>';
    return;
  }

  visibleSongs.forEach(song => {
    const item = document.createElement("article");
    item.className = "admin-song-item";
    item.innerHTML = `
      <span class="admin-song-key">${escapeHtml(song.key)}</span>
      <div>
        <h3>${escapeHtml(song.title)}</h3>
        <p>${escapeHtml(song.category)} <span>•</span> ${song.tempo || 72} BPM <span>•</span> ${song.lyrics.split("\n").length} lines</p>
      </div>
      <div class="admin-item-actions">
        <button class="secondary-button edit-song" type="button">Edit</button>
        <button class="delete-button delete-song" type="button" aria-label="Delete ${escapeHtml(song.title)}">×</button>
      </div>`;
    item.querySelector(".edit-song").addEventListener("click", () => openEditor(song.id));
    item.querySelector(".delete-song").addEventListener("click", () => deleteSong(song.id));
    list.appendChild(item);
  });
}

function openEditor(id = null) {
  editingId = id;
  const song = songs.find(item => item.id === id);
  document.getElementById("editorTitle").textContent = song ? "Edit song" : "Add a new song";
  document.getElementById("title").value = song?.title || "";
  document.getElementById("category").value = song?.category || "";
  document.getElementById("key").value = song?.key || "";
  document.getElementById("tempo").value = song?.tempo || 72;
  document.getElementById("lyrics").value = song?.lyrics || "";
  modal.hidden = false;
  document.body.classList.add("modal-open");
  document.getElementById("title").focus();
}

function closeEditor() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  form.reset();
  editingId = null;
}

function showDashboard() {
  loginPage.hidden = true;
  dashboard.hidden = false;
  renderSongs();
}

function logout() {
  closeEditor();
  dashboard.hidden = true;
  loginPage.hidden = false;
  document.getElementById("adminPassword").value = "";
  document.getElementById("loginError").hidden = true;
  adminToken = null;
}

async function deleteSong(id) {
  const song = songs.find(item => item.id === id);
  if (!song || !confirm(`Delete "${song.title}"?`)) return;
  songs = songs.filter(item => item.id !== id);
  try {
    songs = await saveSharedSongs(songs, adminToken);
    renderSongs();
  } catch (error) {
    alert(error.message);
    songs = await getSharedSongs();
    renderSongs();
  }
}

function insertChord(chord) {
  const start = lyricsInput.selectionStart;
  const end = lyricsInput.selectionEnd;
  const insertion = `[${chord}]`;
  lyricsInput.setRangeText(insertion, start, end, "end");
  lyricsInput.focus();
}

function renderChordButtons(type = "major") {
  chordButtons.innerHTML = "";
  chordTypes[type].forEach(chord => {
    const button = document.createElement("button");
    button.className = "chord-button";
    button.type = "button";
    button.textContent = chord;
    button.addEventListener("click", () => insertChord(chord));
    chordButtons.appendChild(button);
  });
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const title = document.getElementById("title").value.trim();
  const song = {
    id: editingId || makeSongId(title),
    title,
    category: document.getElementById("category").value,
    key: document.getElementById("key").value,
    tempo: Number(document.getElementById("tempo").value),
    lyrics: document.getElementById("lyrics").value.trim()
  };
  songs = editingId ? songs.map(item => item.id === editingId ? song : item) : [...songs, song];
  try {
    songs = await saveSharedSongs(songs, adminToken);
    closeEditor();
    renderSongs();
  } catch (error) {
    alert(error.message);
    songs = await getSharedSongs();
    renderSongs();
  }
});
document.getElementById("addSongButton").addEventListener("click", () => openEditor());
document.getElementById("logoutButton").addEventListener("click", logout);
document.getElementById("closeEditorButton").addEventListener("click", closeEditor);
document.getElementById("cancelEditorButton").addEventListener("click", closeEditor);
adminSearch.addEventListener("input", renderSongs);
document.querySelectorAll(".chord-tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".chord-tab").forEach(button => button.classList.toggle("active", button === tab));
  renderChordButtons(tab.dataset.chordType);
}));
modal.addEventListener("click", event => {
  if (event.target === modal) closeEditor();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !modal.hidden) closeEditor();
});

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const password = document.getElementById("adminPassword");
  const loginError = document.getElementById("loginError");
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: password.value })
    });
    if (response.ok) {
      adminToken = (await response.json()).token;
      songs = await getSharedSongs();
      showDashboard();
      return;
    }
    loginError.textContent = "That password is incorrect. Please try again.";
  } catch (error) {
    loginError.textContent = "The shared server is unavailable. Start it and try again.";
  }
  loginError.hidden = false;
  password.select();
});

document.getElementById("adminPassword").focus();

renderChordButtons();
