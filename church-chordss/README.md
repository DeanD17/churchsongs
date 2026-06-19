# ChurchChords

Run the shared song library with:

```bash
ADMIN_PASSWORD=your-password npm start
```

Open `http://localhost:3100` on the server computer. Other devices on the same
network can open `http://SERVER_IP_ADDRESS:3100`.

Songs are saved centrally in `data/songs.json`. Favorites and service sets stay
personal to each browser. For access outside the local network, deploy this
folder to a Node.js host with persistent disk storage and set `ADMIN_PASSWORD`
in the host environment.
