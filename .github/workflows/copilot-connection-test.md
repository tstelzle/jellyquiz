---
description: Test Copilot model access without changing repository content.
on:
  workflow_dispatch:
permissions:
  contents: read
engine: copilot
model: claude-haiku-5.5
safe-outputs:
  create-issue: false
---

Confirm that Copilot inference is available by replying with exactly:
`COPILOT_CONNECTION_OK`

Do not call tools or create, edit, or comment on any GitHub resources.
