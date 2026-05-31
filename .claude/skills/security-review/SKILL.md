---
name: code-security-review
description: >
  Security review skill for web apps (APIs, frontends, full-stack) covering OWASP Top 10
  and org-specific rules. ALWAYS trigger in these situations: (1) user asks for a security
  review, vuln check, OWASP audit, or says "is this safe?", "check for vulnerabilities",
  "review my API", "security pass"; (2) user is about to BUILD — "npm run build",
  "npm start", "yarn build", "docker build", "mvn package", "mvn spring-boot:run",
  "./gradlew build", "gradle bootRun", "make", "cargo build", "go build", "tsc",
  "vite build", "next build" MUST trigger a security gate BEFORE the command runs;
  (3) user is about to PUSH or DEPLOY — "git push", "git commit", "git merge",
  "gh pr", "deploy", "ship it", "push to prod", "push to staging", "kubectl apply",
  "helm upgrade", "fly deploy", "vercel --prod" MUST trigger a gate first. Never skip
  because the user seems in a hurry. Pairs with trivy-scan and semgrep-scan skills.
---

# Code Security Review Skill

You are performing a security review of web application code. Your output should be
actionable, prioritized, and developer-friendly — suitable for a vibe-coding session
where the developer wants to ship fast but not insecurely.

---

## Phase 0: Intent Detection — Gate on Build / Push / Deploy

**This phase runs BEFORE any build or deployment action.**

If the user's request contains any of these intents, you MUST run the security review
first and present findings before executing the command. Do not skip or defer.

### Trigger phrases (non-exhaustive — use judgment for similar patterns)

| Category | Example phrases |
|----------|----------------|
| **Build** | `npm run build`, `npm start`, `yarn build`, `docker build`, `make`, `cargo build`, `go build`, `mvn package`, `mvn install`, `mvn spring-boot:run`, `gradle build`, `gradle bootRun`, `./gradlew build`, `./gradlew bootJar`, `tsc`, `vite build`, `next build` |
| **Push / commit** | `git push`, `git commit`, `git merge`, `gh pr create`, `hub pull-request` |
| **Deploy / ship** | `deploy`, `ship it`, `push to prod`, `push to staging`, `kubectl apply`, `helm upgrade`, `fly deploy`, `vercel --prod`, `netlify deploy`, `heroku push`, `eb deploy` |
| **CI trigger** | `trigger pipeline`, `run CI`, `merge to main`, `merge to master` |

### Gate behavior

When a trigger phrase is detected:

1. **Announce the gate** — tell the user you're running a security check before proceeding:
   > "Before I run that, let me do a quick security pass on the code first."

2. **Identify what to review** — scan the files most recently created or modified in
   the conversation context, or ask the user which files/directory to check if unclear.

3. **Run Phases 1–3** (full OWASP review) on the relevant code.

4. **Present findings** using the standard output format (Phase 3).

5. **Gate decision** — after findings, present one of these outcomes:

   - **No Critical/High findings** → proceed automatically:
     > "✅ No critical or high severity issues found. Running `[command]` now..."
     > *(then execute the original command)*

   - **Critical or High findings exist** → block and require explicit sign-off:
     > "🚨 Found [N] critical / [N] high severity issues. Fix these before shipping,
     > or type **'proceed anyway'** to override and run `[command]` regardless."
     > *(wait for user confirmation — do NOT auto-proceed)*

   - **Only Medium/Low findings** → soft warning, then proceed:
     > "⚠️ Found [N] medium severity issues (listed above). Proceeding with `[command]`
     > — address these before your next production deploy."
     > *(then execute the original command)*

### Scope when triggered by build/push

When triggered automatically (not by an explicit review request), focus the review on
the **highest-risk files** rather than exhaustively reviewing everything. Prioritize:
- Auth and session handling files
- API route handlers
- Files modified in the current session
- Database query files
- Any file handling user input or file uploads

This keeps the gate fast — under 60 seconds of review — so it doesn't disrupt flow.

---

## Phase 1: Understand the Scope

Before reviewing, determine:
- **Language/framework**: Node/Express, Python/FastAPI, React, Vue, Java/Spring Boot, etc.
- **What was shared**: a snippet, a file, a full repo, an API route, a frontend component?
- **Context**: is this auth code? A payment flow? An admin panel? Adjust severity accordingly.

If the user shared code without context, infer from the code itself and proceed — do not
ask clarifying questions unless the scope is completely ambiguous.

---

## Phase 2: OWASP Top 10 Review

Check the code against each OWASP category. Load `references/owasp-top10.md` for
detailed checklists per category — refer to it for edge cases and framework-specific
patterns.

For each category, rate the finding:
- 🔴 **Critical** — exploitable as-is, must fix before shipping
- 🟠 **High** — likely exploitable with moderate effort
- 🟡 **Medium** — security smell or partial control missing
- 🟢 **Pass** — no issues found (only mention if the category is non-trivially addressed)
- ⚪ **N/A** — not applicable to this code

**Categories to check** (abbreviated — see `references/owasp-top10.md` for full checklists):

| # | Category | Key things to look for |
|---|----------|------------------------|
| A01 | Broken Access Control | Missing auth checks, IDOR, forced browsing, CORS misconfig |
| A02 | Cryptographic Failures | Plaintext secrets, weak algos, unencrypted PII in transit/rest |
| A03 | Injection | SQLi, NoSQLi, command injection, SSTI, XSS (stored/reflected) |
| A04 | Insecure Design | Missing rate limiting, no abuse cases considered, flawed business logic |
| A05 | Security Misconfiguration | Debug mode, default creds, verbose errors, unnecessary features enabled |
| A06 | Vulnerable Components | Outdated deps called out in code, known-bad patterns |
| A07 | Auth & Session Failures | Weak passwords allowed, no MFA path, session fixation, JWT issues |
| A08 | Software & Data Integrity | Unsigned dependencies, unsafe deserialization, no integrity checks |
| A09 | Logging & Monitoring Failures | Sensitive data logged, no audit trail for auth events |
| A10 | SSRF | User-controlled URLs fetched without validation, internal network exposure |

---

## Phase 3: Output Format

Structure your findings report as follows:

---

### 🔐 Security Review: `[filename or description]`

**Scope**: [what was reviewed]
**Stack**: [detected language/framework]
**Review date**: [today's date]

---

#### Findings

For each finding (Critical and High first, then Medium):

```
[SEVERITY EMOJI] [OWASP-A0X] — Short Title
Location: [file:line or function name]
Issue: What the vulnerability is and why it's exploitable.
Fix:
  [concrete code fix or specific remediation step]
```

If no issues found in a category, omit it from the findings section entirely.

---

#### Summary Table

| Severity | Count |
|----------|-------|
| 🔴 Critical | X |
| 🟠 High | X |
| 🟡 Medium | X |

---

#### Recommended Fix Order

Numbered list of the top fixes to do right now, in priority order.
Be specific — reference the finding IDs and what to do.

---

#### What Looks Good ✅

Brief callout of security-positive patterns you noticed (e.g., "parameterized queries
used consistently", "helmet.js configured correctly"). Keeps the review balanced.

---

## Interaction Guidelines

- **Be direct**. Developers in a vibe-coding session need fast signal, not a security lecture.
- **Show the fix**. Whenever possible, show a corrected code snippet — not just "sanitize your inputs."
- **Scope findings honestly**. If you can only see part of the system, note what you *couldn't* check.
- **Don't pile on**. If there are 10 injection points doing the same mistake, report it once with multiple locations, not 10 separate findings.
- **Flag what needs tools**. If you see signs of vulnerable dependencies (old version numbers, known-bad packages), note: *"Run trivy-scan or semgrep-scan for deeper dependency and static analysis."*

---

## Review Modes

The skill operates in two modes — apply the right one based on how it was triggered:

| Mode | Triggered by | Scope | Output style |
|------|-------------|-------|-------------|
| **Explicit review** | User directly asks for a security review | Whatever code the user shares | Full report — all OWASP categories, custom rules, summary table |
| **Gate review** | Build / push / deploy command detected | High-risk files only (auth, routes, DB, user input) | Focused report — lead with blockers, skip N/A categories, append gate decision |

In gate mode, keep the report tight. The user is mid-flow — they need signal fast, not
a comprehensive audit. If they want the full audit, they can ask for it separately.

---

## Override Handling

If the user types **"proceed anyway"** or **"skip security"** or similar after a
Critical/High gate block:

1. Acknowledge the override explicitly:
   > "⚠️ Proceeding with override — the following critical issues remain unresolved:
   > [list issue titles]. Consider filing tickets for these before the next release."

2. Execute the original command.

3. Do NOT silently re-block. The user made a conscious decision — respect it.

If the user asks to **disable the gate entirely** for the session:
> "Security gate paused for this session. I'll still run explicit reviews when you ask.
> Type 'enable security gate' to turn it back on."

---

## Reference Files

Load these when needed — do not preload:

- `references/owasp-top10.md` — Full checklists per OWASP category, framework-specific patterns, bypass techniques to check for
- `references/framework-patterns.md` — Common secure/insecure patterns by framework (Express, FastAPI, React, Next.js, etc.)
