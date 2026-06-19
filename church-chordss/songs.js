const defaultSongs = [
  {
    id: "amazing-grace",
    title: "Amazing Grace",
    category: "Worship",
    key: "G",
    tempo: 76,
    lyrics: "[G]Amazing grace, how [C]sweet the [G]sound\nThat saved a wretch like [D]me\nI [G]once was lost, but [C]now am [G]found\nWas blind, but [D]now I [G]see\n\n[G]'Twas grace that taught my [C]heart to [G]fear\nAnd grace my fears re[D]lieved\nHow [G]precious did that [C]grace ap[G]pear\nThe hour I [D]first be[G]lieved"
  },
  {
    id: "goodness-of-god",
    title: "Goodness of God",
    category: "Worship",
    key: "G",
    tempo: 63,
    lyrics: "[G]I love You, Lord\nOh, Your [C]mercy never [G]fails me\nAll my [D]days, I've been [Em]held in Your [C]hands\nFrom the moment that I [G]wake up\nUntil I [D]lay my [Em]head\nI will [C]sing of the [D]goodness of [G]God"
  },
  {
    id: "how-great-is-our-god",
    title: "How Great Is Our God",
    category: "Praise",
    key: "C",
    tempo: 78,
    lyrics: "[C]How great is our God, sing with me\n[Am]How great is our God, and all will see\nHow [F]great, how [G]great is our [C]God"
  },
  {
    id: "holy-spirit",
    title: "Holy Spirit",
    category: "Holy Spirit",
    key: "D",
    tempo: 72,
    lyrics: "[D]Holy Spirit, You are welcome here\nCome [G]flood this place and fill the atmos[Bm]phere\nYour [D]glory, God, is what our hearts long for\nTo be [G]overcome by Your presence, [Bm]Lord"
  },
  {
    id: "what-a-beautiful-name",
    title: "What a Beautiful Name",
    category: "Worship",
    key: "D",
    tempo: 68,
    lyrics: "[D]What a beautiful name it is\nWhat a beautiful name it is\nThe [G]name of Jesus [Bm]Christ my [A]King\n[D]What a beautiful name it is\nNothing compares to this\nWhat a [G]beautiful name it [A]is\nThe name of [D]Jesus"
  }
];

function makeSongId(title) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "song";
  return `${base}-${Date.now().toString(36)}`;
}

function getStoredSongs() {
  return defaultSongs.map(song => ({ ...song }));
}

async function getSharedSongs() {
  const response = await fetch("/api/songs", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load the shared song library.");
  return response.json();
}

async function saveSharedSongs(songs, adminToken) {
  const response = await fetch("/api/songs", {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${adminToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(songs)
  });
  if (!response.ok) throw new Error("Could not save the shared song library.");
  return response.json();
}
