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
  - `PROXY_NETWORK` (optional): name of the existing external Docker network shared with your TLS reverse proxy. Defaults to `proxy`.
- **Repository variable** (optional)
  - `JELLYQUIZ_PORT`: host port to publish the container on. Defaults to `9014`.

The Docker Hub image (`<DOCKERHUB_USER>/jellyquiz`) must be public so the server can pull it without storing registry credentials there. The `prod` runner must be registered for this repository and have Docker Engine with the Compose plugin installed. The external Docker network named by `PROXY_NETWORK` (or `proxy` if unset) must already exist on the server and be shared with the TLS reverse proxy. The container restarts automatically after server reboots, serves HTTP on port 80 inside Docker, and publishes the selected host port on all server interfaces. You can reach it from the LAN at `http://<server-ip>:<JELLYQUIZ_PORT>` (port `9014` by default); allow that port through the server firewall if necessary.

Configure the TLS reverse proxy to route to the `jellyquiz` container on port 80 so the PWA is available over HTTPS. The build runs on GitHub-hosted infrastructure; the production server only pulls and runs the image. No SSH key or application credential is required by this workflow.

## Issue to Copilot pull request

The issue workflow first assigns new issues opened by the repository owner to the custom `issue-refiner` Copilot agent in `.github/agents/issue-refiner.agent.md`. It comments on the issue with a refined summary, acceptance criteria, assumptions, and validation plan.

- If details are missing, the refiner asks focused questions and pauses. Your reply to that issue starts the coding-agent handoff with the full comment history.
- If the task is clear, the refiner marks it ready and the coding agent starts immediately.
- The coding agent creates a pull request targeting `main`; it never merges. Issues opened by other authors are ignored.

The handoff is handled by `.github/workflows/copilot-refinement-handoff.yml`. It removes the refiner assignment and starts the standard Copilot coding agent when the refiner marks the issue ready or after you respond to its clarification questions.

Add a fine-grained personal access token as the repository Actions secret `COPILOT_AGENT_TOKEN`. Limit it to this repository, and grant the permissions required by GitHub's [Copilot issue assignment API](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api): metadata read, and Actions, Contents, Issues, and Pull requests read/write. Use an expiration and rotate the token when needed. GitHub's built-in `GITHUB_TOKEN` is not supported by this API.

Copilot coding agent must be enabled and available for the repository owner. No repository visibility change is needed: native Copilot Automations are unavailable for public repositories, but this custom Actions/API flow works with a public repository. The issue-assignment API is in public preview and may change.

## Issue project board

The `project-board.yml` workflow adds every newly opened repository issue to a GitHub Projects board and updates its **Status** field through the agent lifecycle:

1. **Backlog** — new issue, before the refiner starts.
2. **Refining** — the refiner has been assigned.
3. **Needs input** — the refiner has asked for clarification.
4. **Implementing** — Copilot coding agent has started.
5. **PR ready** — a pull request that closes the issue has been opened.
6. **Done** — the issue is closed.

Create a **user-owned GitHub Project** under your GitHub account, set its layout to **Board**, and group the view by the built-in **Status** field. Add or rename its Status options to the exact names above, keeping them in that order. The workflow adds future issues automatically; add any existing issues to the project manually.

Set the project URL's number (for example, `/users/tstelzle/projects/3` means `3`) as the repository Actions variable `PROJECT_NUMBER`. Create a dedicated **classic personal access token** with the `project` scope and save it as the Actions secret `PROJECT_BOARD_TOKEN`. Projects v2 GraphQL mutations require this scope; it is separate from the fine-grained `COPILOT_AGENT_TOKEN` used by the Copilot workflow. Keep the token private and rotate it if exposed.

The coding agent is instructed to include `Closes #<issue-number>` in its PR description. GitHub then closes the issue and moves it to **Done** when the PR is merged. Closing a PR without merging will not close the issue.
