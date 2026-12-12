# AI Conversation Exports

This folder contains the **complete, unedited** exports of the AI conversations used while
building this project. The assessment requires full transparency about AI assistance, so
these files are treated as evidence rather than notes.

---

## What goes here

- The full conversation history with the AI assistant for each working session.
- Planning discussions, prompts, assistant responses, corrections, and dead ends.
- Any review exchanges where design or tests were challenged and changed.

## What must not happen

- Do not fabricate, reconstruct, auto-generate, or summarize a transcript. Only the
  developer's actual export from the AI tool is acceptable evidence.
- Do not summarise, paraphrase, trim, or "clean up" an export.
- Do not remove failed attempts, mistaken suggestions, or rework.
- Do not merge multiple sessions into one document.
- Do not edit exported transcripts after saving them.
- Do not include secrets, API keys, passwords, tokens, or personal data belonging to
  others. If a real secret ever appears, rotate it rather than relying on redaction; if
  personal data must be removed for privacy, note the removal explicitly at the top of
  the file so the edit is transparent.

---

## Naming convention

```
YYYY-MM-DD-phase-N-short-topic.md
```

Examples:

- `2026-12-12-phase-0-planning.md`
- `2026-12-13-phase-1-backend-foundation.md`
- `2026-12-15-phase-2-auth-tdd.md`

If more than one session happens on the same day and phase, add a suffix:

```
2026-12-15-phase-2-auth-tdd-part-2.md
```

---

## Recommended header (added before the transcript, not instead of it)

Each export should begin with a short factual header, followed by the transcript exactly
as exported:

```markdown
# AI Session — Phase 2: Authentication TDD

- Date: 2026-12-15
- Tool: OpenCode CLI agent
- Model: Big Pickle
- Scope: Registration/login tests and implementation
- Related commits: <commit hashes>
```

The header describes the session; it does not replace or alter the conversation content.

---

## How to export

1. Use the AI tool's own export or copy feature to capture the entire conversation.
2. Save it as a Markdown (or original JSON) file in this folder.
3. Confirm the export starts at the first prompt and ends at the last response.
4. Commit the file with the work it relates to, or immediately afterwards.
5. Reference the file in the commit body when practical.

This is a developer-owned manual step. The assistant does not write, recreate, or fill in
transcript files, because an AI-generated "transcript" would not be authentic evidence.

---

## Phase 0 and Phase 1 status

- **The Phase 0 and Phase 1 conversations have not yet been exported.** The developer will
  save each complete conversation separately before submission, then commit the files here.
  They are intentionally absent from the repository right now.
- No placeholder or summarized transcript has been created, and none will be.
- No other session transcripts exist yet.

---

## Why this matters

Transparent AI usage is part of the assessment. A reviewer should be able to see what was
asked, what the AI proposed, what was accepted, what was rejected, and how the developer
verified the result. The commit trailers and this folder together provide that trail.
