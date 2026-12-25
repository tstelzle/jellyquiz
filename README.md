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

Issue triage is implemented as a [GitHub Agentic Workflow](https://docs.github.com/en/copilot/how-tos/github-agentic-workflows/creating-github-agentic-workflows). The source is `.github/workflows/copilot-issue-pipeline.md`; its compiled Actions workflow is `.github/workflows/copilot-issue-pipeline.lock.yml`.

- An owner-created issue starts the refiner workflow. Issues opened by other authors are ignored.
- The refiner posts a **Refining** status comment, then a task summary, acceptance criteria, assumptions, and validation plan.
- If details are missing, it asks focused questions and waits. Reply to the issue; if another refinement pass is needed, include `/refine`.
- When ready, the workflow uses its `assign-to-agent` safe output to start a Copilot cloud-agent session on the issue. The coding agent reads the full discussion, runs `npm run lint` and `npm run build`, and opens a PR targeting `main`; it never merges.

The refiner runs as an AI job in GitHub Actions, so its run appears under Actions (and can be inspected with `gh aw logs` or `gh aw sessions`). The implementation worker is a separate Copilot cloud-agent session and appears in **Agents → Sessions**.

Install the GitHub CLI and Agentic Workflows extension locally with `gh extension install github/gh-aw`. Compile after editing the workflow using `gh aw compile copilot-issue-pipeline`; commit both the Markdown source and generated `.lock.yml`.

To test Copilot inference without creating issues, push the connection-test workflow to the default branch and run `gh aw run copilot-connection-test`. It has no issue-creation safe output. The result is available in the Actions run logs. This tests `COPILOT_GITHUB_TOKEN` model access, not the separate `COPILOT_AGENT_TOKEN` assignment permission.

Configure these repository Actions secrets:

- `COPILOT_GITHUB_TOKEN`: fine-grained PAT owned by your GitHub user with **Account → Copilot Requests: Read**. This authenticates the Copilot model used by the refiner workflow.
- `COPILOT_AGENT_TOKEN`: user-owned fine-grained PAT scoped to this repository, with metadata read and Actions, Contents, Issues, and Pull requests read/write. It authorizes the `assign-to-agent` safe output. The GitHub Actions `GITHUB_TOKEN` cannot assign issues to Copilot.

The same PAT can be used for both secrets if it includes both the **Copilot Requests** account permission and the required repository permissions. If assignment still returns 403, verify Copilot cloud agent is enabled for this repository/account and check the `gh aw` run diagnostics; the safe output uses GitHub's Copilot issue-assignment API.

## Issue project board

The `project-board.yml` workflow updates the **Status** field for issues already on your GitHub Projects board. It does not add issues to the board; add each issue to the project manually:

1. **Backlog** — new issue, before the refiner starts.
2. **Refining** — the refiner workflow is processing the issue.
3. **Needs input** — the refiner has asked for clarification.
4. **Implementing** — the issue has been assigned to the Copilot coding agent.
5. **PR ready** — a pull request that closes the issue has been opened.
6. **Done** — the issue is closed.

Create a **user-owned GitHub Project** under your GitHub account, set its layout to **Board**, and group the view by the built-in **Status** field. Add or rename its Status options to the exact names above, keeping them in that order. Add issues to the project manually; the workflow will update the status only for issues that are already on the board.

Set the project URL's number (for example, `/users/tstelzle/projects/3` means `3`) as the repository Actions variable `PROJECT_NUMBER`. Create a dedicated **classic personal access token** with the `project` scope and save it as the Actions secret `PROJECT_BOARD_TOKEN`. Projects v2 GraphQL mutations require this scope; it is separate from the fine-grained `COPILOT_AGENT_TOKEN` used by the Copilot workflow. Keep the token private and rotate it if exposed.

The coding agent is instructed to include `Closes #<issue-number>` in its PR description. GitHub then closes the issue and moves it to **Done** when the PR is merged. Closing a PR without merging will not close the issue.
