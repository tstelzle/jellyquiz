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

## Automatic deployment

`.github/workflows/deploy.yml` runs lint and a production build on pushes to `main`, builds a Docker image, pushes it to Docker Hub, then pulls and restarts the container on the self-hosted GitHub Actions runner labeled `prod`. It can also be started manually from the Actions tab while on `main`.

Configure these in the Jellyquiz GitHub repository under **Settings → Secrets and variables → Actions**:

- **Repository secrets**
  - `DOCKERHUB_USER`: Docker Hub username.
  - `DOCKERHUB_TOKEN`: Docker Hub access token with permission to push the `jellyquiz` image. Prefer a scoped access token over your account password.
- **Repository variable** (optional)
  - `JELLYQUIZ_PORT`: host port to publish the container on. Defaults to `9014`.

The Docker Hub image (`<DOCKERHUB_USER>/jellyquiz`) must be public so the server can pull it without storing registry credentials there. The `prod` runner must be registered for this repository and have Docker Engine with the Compose plugin installed. The container restarts automatically after server reboots and serves HTTP on the configured host port.

If you use a TLS reverse proxy, route it to the server's configured Jellyquiz port so the PWA is available over HTTPS. The build runs on GitHub-hosted infrastructure; the production server only pulls and runs the image. No SSH key or application credential is required by this workflow.
