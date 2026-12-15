# No Context

An original, private-room browser party card game for 3–10 friends. The server owns room membership, hands, prompts, submissions, judging, and scoring. The browser only stores a short-lived reconnect identity in `sessionStorage` so a dropped connection can reclaim the same seat.

## Run locally

1. Install Node.js 18 or newer.
2. From this directory run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`. For friends on your local network, share your computer's LAN address on port 3000.

## Play

Create a room, choose 3/6/9/12 rounds, then send the five-character room code to friends. Three or more players must join and all players must mark ready before the host can start. Each round the judge sits out, everyone else secretly plays one card, then the judge picks a winner. The judge rotates and the host can deal another game when the final round ends.

The lobby supports up to ten participants. A host disconnect hands hosting to the next connected player. A reconnecting player reclaims their seat while the Node process remains alive. If the judge disconnects during judging, the server chooses randomly among the submitted cards to keep the table moving.

## Deploy

Deploy the directory to any Node host that supports persistent WebSocket connections (for example, a small VPS or a WebSocket-enabled app host). Set `PORT` if required by the provider, expose it publicly, and use HTTPS/WSS through the host's proxy. Room state lives in process memory, so run one server instance or add a shared store/adaptor before horizontal scaling. No credentials are required for local play.

## Original content and presentation

All prompt and answer text is original. The interface uses DM Sans, DM Mono, and Fraunces, loaded from Google Fonts. For an offline or production bundle, self-host properly licensed font files and update `public/index.html` / `public/style.css`.
