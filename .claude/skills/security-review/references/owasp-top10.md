# OWASP Top 10 (2021) — Detailed Review Checklists

Reference file for `code-security-review` skill. Load this when you need detailed
checklist items, bypass techniques, or framework-specific patterns for a category.

---

## Table of Contents
- [A01 — Broken Access Control](#a01)
- [A02 — Cryptographic Failures](#a02)
- [A03 — Injection](#a03)
- [A04 — Insecure Design](#a04)
- [A05 — Security Misconfiguration](#a05)
- [A06 — Vulnerable & Outdated Components](#a06)
- [A07 — Identification & Authentication Failures](#a07)
- [A08 — Software & Data Integrity Failures](#a08)
- [A09 — Security Logging & Monitoring Failures](#a09)
- [A10 — Server-Side Request Forgery (SSRF)](#a10)

---

## A01 — Broken Access Control {#a01}

### Checklist
- [ ] Every route/endpoint has an explicit authorization check — not just authentication
- [ ] Object IDs in URLs/params are validated against the current user's ownership (IDOR check)
- [ ] Role checks are server-side only — never trust client-sent role claims
- [ ] Directory traversal prevented — no `../` in file paths from user input
- [ ] CORS: `Access-Control-Allow-Origin: *` not used on authenticated endpoints
- [ ] Admin routes protected — not just hidden
- [ ] JWT/session checked for *authorization* claims, not just presence/validity
- [ ] `X-Frame-Options` or `frame-ancestors` CSP to prevent clickjacking

### Common Bypass Patterns to Look For
- Checking ownership only on GET but not PUT/DELETE
- Using sequential integer IDs (easy to enumerate) without authorization check
- CORS that reflects the `Origin` header back unconditionally
- Path traversal via URL encoding: `%2e%2e%2f`
- HTTP method tampering: endpoint checks POST but accepts GET/PUT

### Framework Specifics
**Express.js**: Look for middleware order — auth middleware must come before route handler, not after.
**FastAPI**: Check `Depends()` chain — missing a dependency means no auth.
**Next.js**: API routes in `/pages/api` are public by default — each must check session.
**React**: Frontend role-hiding is cosmetic only — always flag if there's no backend enforcement.

---

## A02 — Cryptographic Failures {#a02}

### Checklist
- [ ] Passwords hashed with bcrypt/argon2/scrypt — NOT md5/sha1/sha256 alone
- [ ] No secrets (API keys, DB passwords) in source code or committed `.env` files
- [ ] HTTPS enforced — no HTTP fallback, HSTS header set
- [ ] Sensitive data (PII, tokens) not stored in localStorage or sessionStorage
- [ ] JWT secrets are strong (>256 bits), not default or guessable
- [ ] `alg: none` JWT attack prevented — algorithm pinned server-side
- [ ] Encryption uses authenticated modes (AES-GCM, not AES-CBC without HMAC)
- [ ] Random tokens use cryptographically secure generators (not `Math.random()`)
- [ ] No weak TLS — TLS 1.0/1.1 not configured

### Red Flags in Code
```js
// BAD
crypto.createHash('md5').update(password).digest('hex')
const secret = 'mysecret123'
jwt.verify(token, secret, { algorithms: ['none', 'HS256'] }) // allows alg:none!
Math.random().toString(36) // used for tokens/session IDs
```

```python
# BAD
hashlib.sha256(password.encode()).hexdigest()  # no salt
SECRET_KEY = "hardcoded-secret"
```

---

## A03 — Injection {#a03}

### SQL Injection
- [ ] All queries use parameterized statements or ORM — no string concatenation
- [ ] `ORDER BY` and column names (if dynamic) validated against allowlist — params can't be used here
- [ ] Stored procedures don't concatenate input internally

```js
// BAD
db.query(`SELECT * FROM users WHERE email = '${email}'`)
db.query(`SELECT * FROM users ORDER BY ${req.query.sort}`) // allowlist sort column!

// GOOD
db.query('SELECT * FROM users WHERE email = ?', [email])
```

### NoSQL Injection (MongoDB, etc.)
- [ ] No raw `$where` with user input
- [ ] Object input from requests cast to string before use as query value
- [ ] Query operators (`$gt`, `$ne`) sanitized from user-supplied JSON

```js
// BAD — attacker sends { "username": { "$ne": null }, "password": { "$ne": null } }
User.findOne({ username: req.body.username, password: req.body.password })

// GOOD
User.findOne({ username: String(req.body.username), password: String(req.body.password) })
```

### Command Injection
- [ ] No `exec()`, `system()`, `subprocess.call(shell=True)` with user input
- [ ] Shell metacharacters escaped if shell is unavoidable
- [ ] File names from user input sanitized before use in filesystem operations

### Cross-Site Scripting (XSS)
- [ ] Output HTML-encoded by default (React JSX does this; `.innerHTML =` does not)
- [ ] No `dangerouslySetInnerHTML` with user content
- [ ] `Content-Security-Policy` header set — no `unsafe-inline` script-src
- [ ] DOM sinks: `document.write`, `eval`, `setTimeout(string)` not fed user data

### Server-Side Template Injection (SSTI)
- [ ] Template strings not constructed from user input
- [ ] Template engines (Jinja2, Handlebars, Pebble) not invoked with user-controlled template source

---

## A04 — Insecure Design {#a04}

### Checklist
- [ ] Rate limiting on sensitive endpoints: login, password reset, OTP, registration
- [ ] Account enumeration prevented — login/password-reset responses identical for valid vs invalid user
- [ ] Business logic: can a user skip steps in a multi-step flow? (e.g., checkout without payment)
- [ ] Bulk operations have per-user limits
- [ ] Password reset tokens are single-use and expire (15–60 min)
- [ ] Brute force protection on all auth flows (lockout or CAPTCHA after N failures)
- [ ] File upload: file type validated server-side (not just extension), stored outside webroot

### Design Smells
- Password reset via security questions (deprecated)
- "Remember me" implemented as a long-lived cleartext cookie
- Admin feature accessible from the same app without network-level separation
- No CSRF protection on state-changing requests (especially for traditional form-based apps)

---

## A05 — Security Misconfiguration {#a05}

### Checklist
- [ ] `NODE_ENV=production` (or equivalent) — disables stack traces in errors
- [ ] Default credentials changed for all services (DBs, admin panels, message queues)
- [ ] Unnecessary HTTP methods disabled (`OPTIONS`, `TRACE`)
- [ ] Security headers present: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- [ ] Directory listing disabled on web server
- [ ] Debug endpoints removed or guarded in production (`/debug`, `/__admin`, `/.env`)
- [ ] Cloud storage (S3, GCS) not publicly readable unless intentional
- [ ] Error responses don't leak stack traces, DB names, or internal paths

### Express.js Specifics
```js
// Should be present
app.use(helmet()) // sets most security headers automatically
app.disable('x-powered-by')

// Should NOT be in production
app.use(morgan('dev')) // logs full request — use 'combined' format
```

### Django/FastAPI Specifics
```python
# Django — production settings
DEBUG = False
ALLOWED_HOSTS = ['yourdomain.com']  # not ['*']
SECRET_KEY = os.environ.get('SECRET_KEY')  # not hardcoded
```

---

## A06 — Vulnerable & Outdated Components {#a06}

### What to Flag in Code Review (without running a scanner)
- [ ] Obviously outdated major versions referenced (e.g., `"express": "3.x"`, `"django": "2.x"`)
- [ ] Known-vulnerable packages by name: `node-serialize`, `flatten` (old versions), `lodash <4.17.21`
- [ ] `eval()` on JSON input (was the fix for old `JSON.parse` before V8 support)
- [ ] Direct use of deprecated crypto APIs

### Escalation to External Tools
If you see `package.json`, `requirements.txt`, `go.mod`, `pom.xml`, or `Cargo.toml`,
note: **"Dependency manifest found — recommend running `trivy-scan` for CVE audit."**

---

## A07 — Identification & Authentication Failures {#a07}

### Checklist
- [ ] Password minimum length enforced (>=12 chars recommended)
- [ ] Common password list checked (or HIBP API)
- [ ] Session IDs regenerated after login (session fixation prevention)
- [ ] Sessions invalidated on logout server-side (not just client cookie deleted)
- [ ] Concurrent session limits considered for sensitive apps
- [ ] JWT: `exp` claim validated; short expiry for access tokens (15–60 min)
- [ ] JWT: `iss` and `aud` claims validated if multi-tenant
- [ ] Refresh token rotation implemented (old token invalidated on use)
- [ ] Multi-factor auth available for sensitive operations

### JWT Pitfalls
```js
// BAD — no expiry check, algorithm not pinned
jwt.verify(token, secret)

// GOOD
jwt.verify(token, secret, { algorithms: ['HS256'], audience: 'myapp', issuer: 'myapp-auth' })
```

---

## A08 — Software & Data Integrity Failures {#a08}

### Checklist
- [ ] Deserialization of user input uses safe libraries/methods
- [ ] No `pickle.loads()` / `unserialize()` / `Object.fromEntries(JSON.parse(...))` on untrusted data without schema validation
- [ ] CI/CD pipeline: dependencies locked (lockfile committed, not just `package.json`)
- [ ] Subresource Integrity (SRI) hashes on CDN-loaded scripts
- [ ] Dynamic `require()` / `import()` not fed user input

### Unsafe Deserialization Patterns
```python
# BAD
import pickle
data = pickle.loads(user_input)  # arbitrary code execution

# BAD
import yaml
yaml.load(user_input)  # use yaml.safe_load() instead
```

```js
// BAD — prototype pollution via merge
Object.assign(target, JSON.parse(userInput))
// Check for __proto__ or constructor.prototype in merge operations
```

---

## A09 — Security Logging & Monitoring Failures {#a09}

### Checklist
- [ ] Authentication events logged: login success, login failure, logout, password change
- [ ] Authorization failures logged (with user ID and resource attempted)
- [ ] Sensitive fields NOT logged: passwords, tokens, full credit card numbers, SSNs
- [ ] Log injection prevented — user input sanitized before logging (strip newlines)
- [ ] Errors logged server-side even if sanitized response sent to client
- [ ] Audit trail for admin actions

### Log Injection Pattern
```js
// BAD — attacker can inject fake log lines
logger.info(`User ${req.body.username} logged in`) // username could contain \n

// GOOD
logger.info('User login attempt', { username: req.body.username.replace(/\n/g, '') })
// Or better: use structured logging that serializes fields safely
```

---

## A10 — Server-Side Request Forgery (SSRF) {#a10}

### Checklist
- [ ] User-supplied URLs validated against an allowlist of domains/schemes
- [ ] Internal IP ranges blocked: `10.x`, `172.16-31.x`, `192.168.x`, `169.254.x` (metadata)
- [ ] DNS rebinding mitigated — resolve and check IP, not just hostname
- [ ] Cloud metadata endpoints blocked: `169.254.169.254` (AWS/GCP/Azure instance metadata)
- [ ] `file://`, `gopher://`, `ftp://` schemes rejected if only HTTP needed
- [ ] Response from fetched URL not directly forwarded to client (avoids port scanning)

### Common SSRF Sinks
```js
// Risky — needs URL validation
axios.get(req.body.url)
fetch(req.query.webhook)
http.get(config.callbackUrl) // if callbackUrl comes from user or DB without validation
```

```python
# Risky
requests.get(user_provided_url)
urllib.request.urlopen(user_input)
```

### Safe URL Validation Pattern
```js
const { URL } = require('url')
const ALLOWED_HOSTS = ['api.trusted.com', 'uploads.myapp.com']

function isSafeUrl(raw) {
  try {
    const u = new URL(raw)
    if (!['http:', 'https:'].includes(u.protocol)) return false
    if (!ALLOWED_HOSTS.includes(u.hostname)) return false
    return true
  } catch {
    return false
  }
}
```
