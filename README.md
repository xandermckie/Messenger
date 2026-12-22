# Music Messenger 🎵

A small, secure chat app for meeting people with similar music taste. Real
accounts, end-to-end encrypted chat, and music compatibility/recommendations
computed from what people actually listen to.

<p align="center">
  <img src="docs/media/demo.gif" alt="Two browsers chatting: maya and leo share a room passphrase" width="820">
</p>

*Two separate browsers, side by side. The chat server in between only relays ciphertext.*

<p align="center">
  <img src="docs/media/app.png" alt="The app: music taste, a 71% match, and a recommendation on the left, chat on the right" width="820">
</p>

The sidebar compares your artists and genres with everyone who has an account. Here it found a 71% match and recommended Massive Attack.

**Built with:** vanilla JavaScript, the browser's Web Crypto API, Node.js, and SQLite. The server has one dependency, `ws`.

## Run

Needs a recent Node.js (22.13 or newer), because it uses the built-in `node:sqlite`.

```bash
git clone https://github.com/xandermckie/Messenger.git
cd Messenger/server
npm install
npm start          # ws on port 3000 (no TLS)
```

Then open `client/index.html` in a browser. Register a username + password and a
**room passphrase**, set your top artists/genres, and chat.

To see both sides, open it again in a private window and register a second user with the same room passphrase.

`npm test` checks passwords and music matching, then starts a real server and tests the
login limit and that a malformed message cannot crash it.

## How it works

- **Accounts** — username + scrypt-hashed password, persisted in SQLite
  (`server/messenger.db`, via Node's built-in `node:sqlite`).
- **Encryption** — chat messages are AES-GCM encrypted in the browser. The key
  is derived from the room passphrase with PBKDF2; the passphrase never leaves
  your browser, so the server relays ciphertext it cannot read. Everyone using
  the same room passphrase can read each other.
- **Safety** — text from other users is never rendered as HTML, song links are
  built in your own browser instead of trusted from the sender, and one bad
  message cannot take the server down. After 10 wrong passwords, an address has to
  wait up to 15 minutes.
- **Reconnecting** — if the connection drops, the app logs back in by itself and
  keeps whatever you were typing. Messages sent while you were away are not replayed.
- **Compatibility** — Jaccard similarity over each user's artists + genres.
- **Recommendations** — artists liked by your most-compatible peers that you
  don't already list.

### TLS

Drop `key.pem` and `cert.pem` into `server/` and the server upgrades to `wss`
automatically. For local testing:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout server/key.pem -out server/cert.pem -days 365 -subj "/CN=localhost"
```

## Not built (on purpose)

- **Listen-together (synced playback)** — needs real Spotify/Apple Music player
  SDK + OAuth; large feature, deferred.
- **Now-playing is manual** — you type the song. Auto-detection needs a streaming
  service OAuth integration.
- Music metadata (artists/genres/now-playing) is intentionally server-visible —
  it has to be for compatibility/recommendations. Only *chat* is end-to-end encrypted.
