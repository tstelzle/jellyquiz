# Jellyquiz

A mobile-first shared-device music party game powered by Jellyfin.

## Run locally

```bash
npm install
npm run dev
```

Open the displayed local URL. Use **Try demo mode** to play through the full game without a Jellyfin server.

## Jellyfin

Enter an HTTPS Jellyfin server address, username, and password on the connection screen. Jellyquiz authenticates directly with Jellyfin and fetches audio items with usable production years.

The browser origin must be allowed by your Jellyfin reverse proxy/CORS configuration. Audio requires a browser-compatible format or the Jellyfin stream endpoint must provide one.

## Build

```bash
npm run build
npm run preview
```
