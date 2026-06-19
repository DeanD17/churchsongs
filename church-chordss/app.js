let songs = getStoredSongs();
const songList = document.getElementById("songList");
const search = document.getElementById("search");
const categoryFilters = document.getElementById("categoryFilters");
const emptyState = document.getElementById("emptyState");
const songView = document.getElementById("songView");
const lyricsArea = document.getElementById("lyricsArea");
const songWorkspace = document.querySelector(".song-workspace");
const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteAliases = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

let favorites = JSON.parse(localStorage.getItem("favorites") || "[]");
let sets = JSON.parse(localStorage.getItem("churchChordsSets") || "[]");
let selectedSongId = null;
let activeCategory = "all";
let activeSetId = localStorage.getItem("churchChordsActiveSet") || null;
let editingSetId = null;
let transposeAmount = 0;
let scrollTimer = null;
let lastSongsJson = JSON.stringify(songs);

// Migrate favorites from the old array-index format.
favorites = favorites.map(item => typeof item === "number" ? songs[item]?.id : item).filter(Boolean);
saveFavorites();

function saveFavorites() {
  localStorage.setItem("favorites", JSON.stringify([...new Set(favorites)]));
}

function saveSets() {
  localStorage.setItem("churchChordsSets", JSON.stringify(sets));
  if (activeSetId) {
    localStorage.setItem("churchChordsActiveSet", activeSetId);
  } else {
    localStorage.removeItem("churchChordsActiveSet");
  }
}

async function refreshSharedSongs() {
  try {
    const sharedSongs = await getSharedSongs();
    const nextSongsJson = JSON.stringify(sharedSongs);
    if (nextSongsJson === lastSongsJson) return;
    songs = sharedSongs;
    lastSongsJson = nextSongsJson;
    if (!["all", "favorites", "set", ...getCategories()].includes(activeCategory)) activeCategory = "all";
    renderCategoryFilters();
    renderSongList();
    if (selectedSongId) renderSelectedSong();
  } catch (error) {
    console.warn(error.message);
  }
}

function getActiveSet() {
  return sets.find(set => set.id === activeSetId) || null;
}

function getCategories() {
  return [...new Set(songs.map(song => song.category).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second));
}

function renderCategoryFilters() {
  categoryFilters.querySelectorAll(".category-filter").forEach(button => button.remove());
  const favoritesFilter = categoryFilters.querySelector('[data-category="favorites"]');
  getCategories().forEach(category => {
    const button = document.createElement("button");
    button.className = "filter category-filter";
    button.type = "button";
    button.dataset.category = category;
    button.textContent = category;
    categoryFilters.insertBefore(button, favoritesFilter);
  });
  categoryFilters.querySelectorAll(".filter").forEach(button => {
    button.classList.toggle("active", button.dataset.category === activeCategory || (activeCategory === "set" && button.id === "setsButton"));
  });
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function transposeChord(chord, steps) {
  const match = chord.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!match) return chord;
  const note = noteAliases[match[1]] || match[1];
  const index = noteNames.indexOf(note);
  return index < 0 ? chord : `${noteNames[(index + steps + 120) % 12]}${match[2]}`;
}

function transposeKey(key) {
  return transposeChord(key || "C", transposeAmount);
}

function formatLyrics(lyrics) {
  return escapeHtml(lyrics)
    .replace(/\[([A-G](?:#|b)?[^\]]*)\]/g, (_, chord) => `<span class="chord">[${transposeChord(chord, transposeAmount)}]</span>`)
    .replace(/\n/g, "<br>");
}

function filteredSongs() {
  const query = search.value.trim().toLowerCase();
  const activeSet = getActiveSet();
  const visibleSongs = songs.filter(song => {
    const categoryMatch = activeCategory === "all"
      || (activeCategory === "favorites" && favorites.includes(song.id))
      || (activeCategory === "set" && activeSet?.songIds.includes(song.id))
      || song.category === activeCategory;
    const textMatch = !query || `${song.title} ${song.category}`.toLowerCase().includes(query);
    return categoryMatch && textMatch;
  });
  return activeCategory === "set"
    ? visibleSongs.sort((first, second) => activeSet.songIds.indexOf(first.id) - activeSet.songIds.indexOf(second.id))
    : visibleSongs;
}

function renderSongList() {
  const visibleSongs = filteredSongs();
  songList.innerHTML = "";
  document.getElementById("songCount").textContent = visibleSongs.length;
  document.getElementById("libraryTitle").textContent = activeCategory === "all"
    ? "All songs"
    : activeCategory === "favorites" ? "Favorites"
    : activeCategory === "set" ? getActiveSet()?.name || "Set"
    : activeCategory;

  if (!visibleSongs.length) {
    songList.innerHTML = '<li class="empty-list">No songs found. Try another search.</li>';
    return;
  }

  visibleSongs.forEach(song => {
    const item = document.createElement("li");
    item.className = `song-item${song.id === selectedSongId ? " active" : ""}`;
    item.innerHTML = `
      <button type="button">
        <span class="song-number">${String(songs.indexOf(song) + 1).padStart(2, "0")}</span>
        <span class="song-summary">
          <strong>${escapeHtml(song.title)}</strong>
          <small>${escapeHtml(song.category)} <i>•</i> Key of ${escapeHtml(song.key)}</small>
        </span>
        <span class="song-arrow">›</span>
      </button>`;
    item.querySelector("button").addEventListener("click", () => selectSong(song.id));
    songList.appendChild(item);
  });
}

function renderSelectedSong() {
  const song = songs.find(item => item.id === selectedSongId);
  if (!song) {
    selectedSongId = null;
    stopScroll();
    emptyState.hidden = false;
    songView.hidden = true;
    return;
  }
  document.getElementById("songTitle").textContent = song.title;
  document.getElementById("songCategory").textContent = song.category;
  document.getElementById("originalKey").textContent = song.key;
  document.getElementById("playingKey").textContent = transposeKey(song.key);
  document.getElementById("songTempo").textContent = `${song.tempo || 72} BPM`;
  document.getElementById("transposeLabel").textContent = transposeAmount > 0 ? `+${transposeAmount}` : transposeAmount;
  lyricsArea.innerHTML = formatLyrics(song.lyrics);

  const favoriteButton = document.getElementById("favoriteButton");
  const isFavorite = favorites.includes(song.id);
  favoriteButton.textContent = isFavorite ? "♥" : "♡";
  favoriteButton.classList.toggle("active", isFavorite);
  favoriteButton.setAttribute("aria-label", isFavorite ? "Remove song from favorites" : "Add song to favorites");

  const activeSet = getActiveSet();
  const setSongButton = document.getElementById("setSongButton");
  const songIsInSet = activeSet?.songIds.includes(song.id);
  setSongButton.textContent = !activeSet ? "+ Add to set" : songIsInSet ? "✓ In set" : "+ Add to set";
  setSongButton.classList.toggle("active", Boolean(songIsInSet));
}

function selectSong(id) {
  selectedSongId = id;
  transposeAmount = 0;
  stopScroll();
  emptyState.hidden = true;
  songView.hidden = false;
  renderSongList();
  renderSelectedSong();
  if (window.innerWidth < 860) songView.scrollIntoView({ behavior: "smooth", block: "start" });
}

function toggleFavorite() {
  if (!selectedSongId) return;
  favorites = favorites.includes(selectedSongId)
    ? favorites.filter(id => id !== selectedSongId)
    : [...favorites, selectedSongId];
  saveFavorites();
  renderSelectedSong();
  renderSongList();
}

function openSets() {
  renderSets();
  document.getElementById("setsModal").hidden = false;
  document.body.classList.add("modal-open");
}

function closeSets() {
  document.getElementById("setsModal").hidden = true;
  document.body.classList.remove("modal-open");
}

function renderSets() {
  const setsList = document.getElementById("setsList");
  setsList.innerHTML = "";
  if (!sets.length) {
    setsList.innerHTML = '<p class="empty-list">Create your first set and add songs for your next service.</p>';
    return;
  }

  sets.forEach(set => {
    const item = document.createElement("article");
    item.className = `set-item${set.id === activeSetId ? " active" : ""}`;
    item.innerHTML = `
      <div>
        <h3>${escapeHtml(set.name)}</h3>
        <p>${set.songIds.length} song${set.songIds.length === 1 ? "" : "s"}</p>
      </div>
      <div class="set-item-actions">
        <button class="secondary-button open-set" type="button">${set.id === activeSetId ? "Opened" : "Open"}</button>
        <button class="secondary-button edit-set-songs" type="button">Songs</button>
        <button class="delete-button delete-set" type="button" aria-label="Delete ${escapeHtml(set.name)}">×</button>
      </div>`;
    item.querySelector(".open-set").addEventListener("click", () => loadSet(set.id));
    item.querySelector(".edit-set-songs").addEventListener("click", () => editSetSongs(set.id));
    item.querySelector(".delete-set").addEventListener("click", () => deleteSet(set.id));
    setsList.appendChild(item);
  });
  renderSetSongChecklist();
}

function editSetSongs(id) {
  activeSetId = id;
  editingSetId = id;
  document.getElementById("setSongSearch").value = "";
  saveSets();
  renderSets();
  if (selectedSongId) renderSelectedSong();
}

function renderSetSongChecklist() {
  const editor = document.getElementById("setSongsEditor");
  const checklist = document.getElementById("setSongChecklist");
  const set = sets.find(item => item.id === editingSetId);
  if (!set) {
    editor.hidden = true;
    return;
  }

  editor.hidden = false;
  document.getElementById("setSongsEditorTitle").textContent = set.name;
  renderSetOrder(set);
  checklist.innerHTML = "";
  const query = document.getElementById("setSongSearch").value.trim().toLowerCase();
  const visibleSongs = songs.filter(song => `${song.title} ${song.category} ${song.key}`.toLowerCase().includes(query));
  if (!visibleSongs.length) {
    checklist.innerHTML = '<p class="empty-list">No songs match your search.</p>';
    return;
  }
  visibleSongs.forEach(song => {
    const label = document.createElement("label");
    label.className = "set-song-option";
    label.innerHTML = `
      <input type="checkbox" ${set.songIds.includes(song.id) ? "checked" : ""} />
      <span>
        <strong>${escapeHtml(song.title)}</strong>
        <small>${escapeHtml(song.category)} • Key of ${escapeHtml(song.key)}</small>
      </span>`;
    label.querySelector("input").addEventListener("change", event => {
      set.songIds = event.target.checked
        ? [...new Set([...set.songIds, song.id])]
        : set.songIds.filter(id => id !== song.id);
      saveSets();
      renderSongList();
      renderSets();
      if (selectedSongId) renderSelectedSong();
    });
    checklist.appendChild(label);
  });
}

function renderSetOrder(set) {
  const panel = document.getElementById("setOrderPanel");
  const list = document.getElementById("setOrderList");
  const selectedSongs = set.songIds.map(id => songs.find(song => song.id === id)).filter(Boolean);
  panel.hidden = !selectedSongs.length;
  list.innerHTML = "";

  selectedSongs.forEach((song, index) => {
    const item = document.createElement("div");
    item.className = "set-order-item";
    item.dataset.songId = song.id;
    item.innerHTML = `
      <span class="drag-handle">☷</span>
      <span class="set-order-number">${index + 1}</span>
      <strong>${escapeHtml(song.title)}</strong>
      <span class="set-order-actions">
        <button class="order-button move-up" type="button" aria-label="Move ${escapeHtml(song.title)} up" ${index === 0 ? "disabled" : ""}>↑</button>
        <button class="order-button move-down" type="button" aria-label="Move ${escapeHtml(song.title)} down" ${index === selectedSongs.length - 1 ? "disabled" : ""}>↓</button>
      </span>`;
    item.querySelector(".move-up").addEventListener("click", () => moveSetSong(set, song.id, -1));
    item.querySelector(".move-down").addEventListener("click", () => moveSetSong(set, song.id, 1));
    enableLongPressDrag(item, set);
    list.appendChild(item);
  });
}

function moveSetSong(set, songId, direction) {
  const currentIndex = set.songIds.indexOf(songId);
  const nextIndex = currentIndex + direction;
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= set.songIds.length) return;
  [set.songIds[currentIndex], set.songIds[nextIndex]] = [set.songIds[nextIndex], set.songIds[currentIndex]];
  saveSets();
  renderSetSongChecklist();
  renderSongList();
}

function enableLongPressDrag(item, set) {
  let holdTimer = null;
  let dragging = false;
  let pointerId = null;

  item.addEventListener("pointerdown", event => {
    if (event.target.closest("button")) return;
    pointerId = event.pointerId;
    item.classList.add("holding");
    holdTimer = setTimeout(() => {
      dragging = true;
      item.classList.remove("holding");
      item.classList.add("dragging");
      item.setPointerCapture(pointerId);
    }, 320);
  });

  item.addEventListener("pointermove", event => {
    if (!dragging) return;
    event.preventDefault();
    const hovered = [...item.parentElement.querySelectorAll(".set-order-item")].find(row => {
      const rect = row.getBoundingClientRect();
      return row !== item && event.clientY >= rect.top && event.clientY <= rect.bottom;
    });
    if (!hovered || hovered === item || hovered.parentElement !== item.parentElement) return;
    const rect = hovered.getBoundingClientRect();
    hovered.parentElement.insertBefore(item, event.clientY < rect.top + rect.height / 2 ? hovered : hovered.nextSibling);
  });

  const finishDrag = () => {
    clearTimeout(holdTimer);
    item.classList.remove("holding");
    if (!dragging) return;
    dragging = false;
    item.classList.remove("dragging");
    set.songIds = [...document.querySelectorAll(".set-order-item")].map(row => row.dataset.songId);
    saveSets();
    renderSetSongChecklist();
    renderSongList();
  };
  item.addEventListener("pointerup", finishDrag);
  item.addEventListener("pointercancel", finishDrag);
}

function loadSet(id) {
  activeSetId = id;
  activeCategory = "set";
  search.value = "";
  saveSets();
  document.querySelectorAll(".filter").forEach(button => button.classList.remove("active"));
  document.getElementById("setsButton").classList.add("active");
  renderSongList();
  renderSets();
  closeSets();
}

function deleteSet(id) {
  const set = sets.find(item => item.id === id);
  if (!set || !confirm(`Delete "${set.name}"?`)) return;
  sets = sets.filter(item => item.id !== id);
  if (editingSetId === id) editingSetId = null;
  if (activeSetId === id) {
    activeSetId = null;
    activeCategory = "all";
    document.querySelector('[data-category="all"]').classList.add("active");
    document.getElementById("setsButton").classList.remove("active");
  }
  saveSets();
  renderSets();
  renderSongList();
  if (selectedSongId) renderSelectedSong();
}

function toggleSongInSet() {
  if (!selectedSongId) return;
  const activeSet = getActiveSet();
  if (!activeSet) {
    openSets();
    return;
  }
  activeSet.songIds = activeSet.songIds.includes(selectedSongId)
    ? activeSet.songIds.filter(id => id !== selectedSongId)
    : [...activeSet.songIds, selectedSongId];
  saveSets();
  renderSelectedSong();
  renderSongList();
}

function stopScroll() {
  clearInterval(scrollTimer);
  scrollTimer = null;
  const button = document.getElementById("scrollToggle");
  button.innerHTML = "<span>▶</span> Start";
  button.classList.remove("active");
}

function toggleScroll() {
  if (scrollTimer) {
    stopScroll();
    return;
  }
  const speed = Number(document.getElementById("scrollSpeed").value);
  scrollTimer = setInterval(() => lyricsArea.scrollTop += 1, Math.max(18, 100 - speed * 10));
  this.innerHTML = "<span>Ⅱ</span> Pause";
  this.classList.add("active");
}

function printSong() {
  const song = songs.find(item => item.id === selectedSongId);
  if (!song) return;
  document.getElementById("printPreviewTitle").textContent = song.title;
  document.getElementById("printSongMeta").textContent = `${song.category} • Key of ${transposeKey(song.key)} • ${song.tempo || 72} BPM`;
  document.getElementById("printLyrics").innerHTML = formatLyrics(song.lyrics);
  document.getElementById("printModal").hidden = false;
  document.body.classList.add("modal-open");
}

function closePrintPreview() {
  document.getElementById("printModal").hidden = true;
  document.body.classList.remove("modal-open");
}

function toggleFullscreen() {
  if (!selectedSongId) return;
  const isFullscreen = songWorkspace.classList.toggle("fullscreen-workspace");
  document.body.classList.toggle("performance-mode", isFullscreen);
  document.getElementById("fullscreenButton").textContent = isFullscreen ? "Exit full screen" : "Full screen";
}

categoryFilters.addEventListener("click", event => {
  const filter = event.target.closest(".filter");
  if (!filter?.dataset.category) return;
  activeCategory = filter.dataset.category;
  document.querySelectorAll(".filter").forEach(button => button.classList.toggle("active", button === filter));
  renderSongList();
});
document.getElementById("setsButton").addEventListener("click", openSets);
document.getElementById("closeSetsButton").addEventListener("click", closeSets);
document.getElementById("setSongButton").addEventListener("click", toggleSongInSet);
document.getElementById("hideSetSongsButton").addEventListener("click", () => {
  editingSetId = null;
  renderSets();
});
document.getElementById("setSongSearch").addEventListener("input", renderSetSongChecklist);
document.getElementById("newSetForm").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("newSetName");
  const set = { id: `set-${Date.now().toString(36)}`, name: input.value.trim(), songIds: [] };
  sets.push(set);
  activeSetId = set.id;
  editingSetId = set.id;
  input.value = "";
  saveSets();
  renderSets();
});
document.getElementById("setsModal").addEventListener("click", event => {
  if (event.target.id === "setsModal") closeSets();
});
document.querySelectorAll("[data-transpose]").forEach(button => button.addEventListener("click", () => {
  transposeAmount += Number(button.dataset.transpose);
  renderSelectedSong();
}));
document.getElementById("favoriteButton").addEventListener("click", toggleFavorite);
document.getElementById("scrollToggle").addEventListener("click", toggleScroll);
document.getElementById("printSongButton").addEventListener("click", printSong);
document.getElementById("fullscreenButton").addEventListener("click", toggleFullscreen);
document.getElementById("closePrintButton").addEventListener("click", closePrintPreview);
document.getElementById("confirmPrintButton").addEventListener("click", () => window.print());
document.getElementById("printModal").addEventListener("click", event => {
  if (event.target.id === "printModal") closePrintPreview();
});
document.getElementById("scrollSpeed").addEventListener("input", event => {
  document.getElementById("speedLabel").textContent = event.target.value;
  if (scrollTimer) {
    stopScroll();
    document.getElementById("scrollToggle").click();
  }
});
search.addEventListener("input", renderSongList);
window.addEventListener("storage", event => {
  if (!["favorites", "churchChordsSets", "churchChordsActiveSet"].includes(event.key)) return;
  favorites = JSON.parse(localStorage.getItem("favorites") || "[]");
  sets = JSON.parse(localStorage.getItem("churchChordsSets") || "[]");
  activeSetId = localStorage.getItem("churchChordsActiveSet") || null;
  if (!getActiveSet()) activeSetId = null;
  if (!["all", "favorites", "set", ...getCategories()].includes(activeCategory)) activeCategory = "all";
  renderCategoryFilters();
  renderSongList();
  if (selectedSongId) renderSelectedSong();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.getElementById("setsModal").hidden) closeSets();
  if (event.key === "Escape" && !document.getElementById("printModal").hidden) closePrintPreview();
  if (event.key === "Escape" && songWorkspace.classList.contains("fullscreen-workspace")) toggleFullscreen();
  if (event.key === "/" && document.activeElement !== search) {
    event.preventDefault();
    search.focus();
  }
});

if (!getActiveSet()) activeSetId = null;
renderCategoryFilters();
renderSongList();
refreshSharedSongs();
setInterval(refreshSharedSongs, 10000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshSharedSongs();
});
