# Framework Security Patterns Reference

Load this file when reviewing code in a specific framework to get targeted patterns.

## Table of Contents
- [Node.js / Express](#express)
- [Python / FastAPI](#fastapi)
- [Python / Django](#django)
- [React (Frontend)](#react)
- [Next.js (Full-stack)](#nextjs)
- [Java / Spring Boot](#spring)
- [Generic REST API Patterns](#rest-api)

---

## Node.js / Express {#express}

### Essential Middleware Stack (should be present)
```js
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const cors = require('cors')

app.use(helmet())                         // security headers
app.use(express.json({ limit: '10kb' })) // prevent large payload DoS
app.use(cors({ origin: ALLOWED_ORIGINS })) // not cors() with no config

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 })
app.use('/api/', limiter)
```

### Common Express Vulnerabilities

**Path Traversal in static serving**
```js
// BAD
app.get('/file', (req, res) => res.sendFile(req.query.name))
// GOOD
app.get('/file', (req, res) => {
  const safe = path.basename(req.query.name) // strips directory components
  res.sendFile(path.join(__dirname, 'uploads', safe))
})
```

**Mass Assignment (Mongoose)**
```js
// BAD — attacker can set isAdmin: true
User.create(req.body)
// GOOD
User.create({ name: req.body.name, email: req.body.email })
```

**eval / vm misuse**
```js
// BAD
eval(req.body.code)
new Function(req.body.expr)()
vm.runInThisContext(req.body.script) // can escape sandbox
```

---

## Python / FastAPI {#fastapi}

### Auth Dependency Pattern
```python
# GOOD — reusable auth dependency
from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBearer

security = HTTPBearer()

async def get_current_user(token: str = Depends(security)):
    payload = verify_jwt(token.credentials)
    if not payload:
        raise HTTPException(status_code=401)
    return payload

# Route uses it
@app.get("/admin/users")
async def list_users(user=Depends(get_current_user)):
    require_role(user, "admin")  # authorization, not just authentication
    ...
```

### SQLAlchemy — Safe Queries
```python
# BAD
db.execute(f"SELECT * FROM users WHERE id = {user_id}")

# GOOD
db.execute(text("SELECT * FROM users WHERE id = :id"), {"id": user_id})
# Or use ORM:
db.query(User).filter(User.id == user_id).first()
```

### File Upload Validation
```python
import magic  # python-magic — checks actual file bytes, not extension

ALLOWED_MIME = {'image/jpeg', 'image/png', 'application/pdf'}

async def upload(file: UploadFile):
    content = await file.read(2048)  # read header bytes only
    mime = magic.from_buffer(content, mime=True)
    if mime not in ALLOWED_MIME:
        raise HTTPException(400, "Invalid file type")
```

---

## Python / Django {#django}

### What Django Gives You (verify it's not disabled)
- CSRF middleware: `django.middleware.csrf.CsrfViewMiddleware` must be in `MIDDLEWARE`
- XSS: templates auto-escape — `{{ user_input|safe }}` disables this, flag it
- Clickjacking: `django.middleware.clickjacking.XFrameOptionsMiddleware`
- SQL: ORM is safe — `raw()` and `extra()` calls need scrutiny

### Django Security Checklist
```python
# settings.py — production must-haves
DEBUG = False
SECRET_KEY = os.environ['SECRET_KEY']
ALLOWED_HOSTS = ['yourdomain.com']
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
```

### Flag These Patterns
```python
# Raw SQL — check for string interpolation
User.objects.raw(f"SELECT * FROM users WHERE name = '{name}'")  # BAD
User.objects.raw("SELECT * FROM users WHERE name = %s", [name])  # GOOD

# Template — disables auto-escaping
{{ comment|safe }}  # only safe if comment is from trusted source

# Mass assignment
user = User(**request.POST.dict())  # BAD — use a Form or explicit fields
```

---

## React (Frontend) {#react}

### XSS Risks in React
```jsx
// BAD — renders raw HTML
<div dangerouslySetInnerHTML={{ __html: userComment }} />

// Also BAD — bypasses React's encoding
element.innerHTML = userInput

// GOOD — React encodes by default
<div>{userComment}</div>
```

### Sensitive Data in Frontend
```js
// BAD — visible to all users in browser
localStorage.setItem('authToken', token)       // XSS-accessible
console.log('User data:', { ssn, creditCard }) // logs PII

// GOOD — httpOnly cookies set by server can't be read by JS
// Access tokens should be short-lived; use httpOnly refresh token cookie
```

### Open Redirect via Router
```jsx
// BAD
const redirect = new URLSearchParams(window.location.search).get('next')
navigate(redirect) // attacker sends ?next=https://evil.com

// GOOD
const redirect = new URLSearchParams(window.location.search).get('next')
if (redirect && redirect.startsWith('/')) navigate(redirect) // only relative paths
```

### Dependency Risk Patterns in React Apps
- `eval()` in any utility function
- Dynamic `<script>` injection: `document.createElement('script'); script.src = userUrl`
- User content rendered as markdown without sanitization (DOMPurify required)

---

## Next.js (Full-stack) {#nextjs}

### API Routes Security
```js
// pages/api/admin/users.js
// BAD — no auth check, just being in /admin/ path doesn't protect it
export default function handler(req, res) {
  return res.json(await getAllUsers())
}

// GOOD
import { getServerSession } from 'next-auth'
export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions)
  if (!session || session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' })
  }
  return res.json(await getAllUsers())
}
```

### Server Actions (Next.js 13+)
```js
// Server actions are public endpoints — they must validate auth
'use server'
export async function deletePost(postId) {
  // BAD — no auth check
  await db.post.delete({ where: { id: postId } })

  // GOOD
  const session = await auth()
  if (!session) throw new Error('Unauthorized')
  const post = await db.post.findUnique({ where: { id: postId } })
  if (post.authorId !== session.user.id) throw new Error('Forbidden')
  await db.post.delete({ where: { id: postId } })
}
```

### Environment Variables
```js
// NEXT_PUBLIC_ prefix exposes to browser bundle — never use for secrets
const secret = process.env.NEXT_PUBLIC_API_SECRET // BAD — public!
const secret = process.env.API_SECRET             // GOOD — server-only
```

---

## Java / Spring Boot {#spring}

### Table of Contents (Spring section)
- [Security Config — what must be present](#spring-security-config)
- [SQL Injection via JPA/JPQL](#spring-sqli)
- [Mass Assignment](#spring-mass-assignment)
- [CSRF](#spring-csrf)
- [Authentication & Authorization](#spring-auth)
- [Sensitive Data Exposure](#spring-sensitive)
- [Actuator Misconfiguration](#spring-actuator)
- [Deserialization](#spring-deserialization)
- [File Upload](#spring-upload)
- [Flag These Patterns](#spring-flag)

---

### Security Config — what must be present {#spring-security-config}

Every Spring Boot web app should have a `SecurityFilterChain` bean. If you don't see one, all endpoints may be open by default (Spring Boot 3+) or fully permissive (older versions).

```java
// GOOD — explicit security config
@Configuration
@EnableWebSecurity
@EnableMethodSecurity  // enables @PreAuthorize on methods
public class SecurityConfig {

  @Bean
  public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
    http
      .authorizeHttpRequests(auth -> auth
        .requestMatchers("/api/public/**").permitAll()
        .requestMatchers("/api/admin/**").hasRole("ADMIN")
        .anyRequest().authenticated()          // deny by default — everything else needs auth
      )
      .sessionManagement(s -> s
        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)) // for JWT/API
      .csrf(csrf -> csrf.disable())            // OK for stateless REST; REQUIRED for form apps
      .headers(h -> h
        .frameOptions(f -> f.deny())           // clickjacking
        .contentSecurityPolicy(csp ->
          csp.policyDirectives("default-src 'self'"))
      );
    return http.build();
  }
}
```

**Red flags to look for:**
```java
// BAD — disables all security
http.authorizeHttpRequests(auth -> auth.anyRequest().permitAll())

// BAD — antMatchers with wildcards that are too broad
.requestMatchers("/api/admin*").hasRole("ADMIN")  // matches /api/adminfoo too
// GOOD — use trailing slash or explicit paths
.requestMatchers("/api/admin/**").hasRole("ADMIN")

// BAD — Spring Security not on the classpath at all (check pom.xml / build.gradle)
// No spring-boot-starter-security dependency = no security filter chain
```

---

### SQL Injection via JPA/JPQL {#spring-sqli}

```java
// BAD — string concatenation in JPQL
@Query("SELECT u FROM User u WHERE u.email = '" + email + "'")  // compile-time flag
// This is rarer but watch for it in @Query annotations

// BAD — native query with string interpolation
@Query(value = "SELECT * FROM users WHERE email = '" + email + "'", nativeQuery = true)

// BAD — EntityManager with concatenation
em.createQuery("SELECT u FROM User u WHERE u.name = '" + name + "'").getResultList()

// GOOD — named parameters (JPQL)
@Query("SELECT u FROM User u WHERE u.email = :email")
User findByEmail(@Param("email") String email);

// GOOD — EntityManager with parameters
em.createQuery("SELECT u FROM User u WHERE u.name = :name", User.class)
  .setParameter("name", name)
  .getResultList();

// GOOD — Spring Data derived queries (safe by default)
User findByEmailAndActiveTrue(String email);
```

**Also check `JdbcTemplate`:**
```java
// BAD
jdbcTemplate.query("SELECT * FROM users WHERE id = " + id, rowMapper)

// GOOD
jdbcTemplate.query("SELECT * FROM users WHERE id = ?", rowMapper, id)
```

---

### Mass Assignment {#spring-mass-assignment}

Spring's `@RequestBody` mapping and `@ModelAttribute` binding are vulnerable to mass assignment if the entity is bound directly from the request.

```java
// BAD — attacker can set isAdmin=true, role=ADMIN, etc.
@PostMapping("/users")
public User createUser(@RequestBody User user) {
  return userRepository.save(user);
}

// GOOD — use a DTO, never bind the entity directly
@PostMapping("/users")
public User createUser(@RequestBody @Valid CreateUserRequest req) {
  User user = new User();
  user.setEmail(req.getEmail());
  user.setName(req.getName());
  // role, isAdmin, etc. set by server logic only
  return userRepository.save(user);
}

// ALSO BAD — @ModelAttribute on JPA entity in form controller
@PostMapping("/profile")
public String updateProfile(@ModelAttribute User user) { ... }
```

---

### CSRF {#spring-csrf}

```java
// CSRF protection is ENABLED by default in Spring Security — only disable for stateless REST
// If you see csrf.disable() on a session-based app (uses cookies, forms), flag it

// BAD — session-based app disabling CSRF
http.csrf(csrf -> csrf.disable())  // opens CSRF attacks on all state-changing endpoints

// GOOD for stateless JWT APIs — CSRF is not needed (no cookies for auth)
http.csrf(csrf -> csrf.disable())  // acceptable only when auth is via Authorization header

// GOOD for form-based apps — keep CSRF on, use the default or customize:
http.csrf(csrf -> csrf
  .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse()))
```

---

### Authentication & Authorization {#spring-auth}

```java
// BAD — checking roles manually with string comparison
if (user.getRole().equals("admin")) { ... }  // typo-prone, bypassed if role field is null

// GOOD — use Spring Security's context
@PreAuthorize("hasRole('ADMIN')")
public List<User> getAllUsers() { ... }

// BAD — method-level security not enabled (annotations silently ignored)
// Must have @EnableMethodSecurity on config class for @PreAuthorize to work

// BAD — IDOR: fetching resource by ID without ownership check
@GetMapping("/orders/{id}")
public Order getOrder(@PathVariable Long id) {
  return orderRepository.findById(id).orElseThrow();  // any authenticated user gets any order
}

// GOOD — ownership check
@GetMapping("/orders/{id}")
public Order getOrder(@PathVariable Long id,
                      @AuthenticationPrincipal UserDetails currentUser) {
  Order order = orderRepository.findById(id).orElseThrow();
  if (!order.getUserEmail().equals(currentUser.getUsername())) {
    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  }
  return order;
}
```

**Password hashing:**
```java
// BAD — any non-bcrypt hashing
MessageDigest.getInstance("MD5").digest(password.getBytes())
MessageDigest.getInstance("SHA-256").digest(password.getBytes())  // no salt!

// GOOD — BCryptPasswordEncoder (Spring Security built-in)
@Bean
public PasswordEncoder passwordEncoder() {
  return new BCryptPasswordEncoder(12);  // strength 12 is the recommended minimum
}

// Usage
passwordEncoder.encode(rawPassword)          // on registration
passwordEncoder.matches(rawPassword, hash)   // on login
```

---

### Sensitive Data Exposure {#spring-sensitive}

```java
// BAD — entity returned directly exposes password hash, internal fields
@GetMapping("/users/{id}")
public User getUser(@PathVariable Long id) {
  return userRepository.findById(id).orElseThrow();  // includes passwordHash, role, etc.
}

// GOOD — use a response DTO / projection
@GetMapping("/users/{id}")
public UserResponse getUser(@PathVariable Long id) {
  User user = userRepository.findById(id).orElseThrow();
  return new UserResponse(user.getId(), user.getName(), user.getEmail());
}

// BAD — @JsonIgnore not applied to sensitive fields
public class User {
  private String passwordHash;  // will be serialized to JSON without @JsonIgnore
}

// GOOD
public class User {
  @JsonIgnore
  private String passwordHash;
}

// BAD — exception message leaks internals
throw new RuntimeException("DB error: " + sqlException.getMessage());
// GOOD
throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
```

**`application.properties` / `application.yml` — flag these:**
```properties
# BAD — secrets in config files committed to git
spring.datasource.password=mysecretpassword
jwt.secret=hardcoded-secret-key

# GOOD — externalize via env vars
spring.datasource.password=${DB_PASSWORD}
jwt.secret=${JWT_SECRET}
```

---

### Actuator Misconfiguration {#spring-actuator}

Spring Boot Actuator exposes management endpoints (`/actuator/env`, `/actuator/heapdump`, `/actuator/beans`, etc.) that can leak secrets and allow remote control.

```yaml
# BAD — exposes everything on the main port
management:
  endpoints:
    web:
      exposure:
        include: "*"

# GOOD — expose only health/info publicly, rest behind auth or separate port
management:
  endpoints:
    web:
      exposure:
        include: health,info
  server:
    port: 8081   # separate internal port, not exposed to internet
```

```java
// BAD — actuator endpoints not secured
// If spring-boot-actuator is on classpath with include: "*", check that
// /actuator/** is protected in the SecurityFilterChain

// GOOD
.requestMatchers("/actuator/health", "/actuator/info").permitAll()
.requestMatchers("/actuator/**").hasRole("ADMIN")
```

---

### Deserialization {#spring-deserialization}

```java
// BAD — Java native deserialization from untrusted input
ObjectInputStream ois = new ObjectInputStream(request.getInputStream());
Object obj = ois.readObject();  // arbitrary code execution if gadget chain exists

// BAD — Jackson polymorphic typing enabled globally
objectMapper.enableDefaultTyping();  // deprecated and dangerous
objectMapper.activateDefaultTyping(...);  // also dangerous without allowlist

// GOOD — use @JsonTypeInfo only on specific fields with an explicit allowlist
// Never enable default typing globally

// BAD — XStream without security framework
XStream xstream = new XStream();
xstream.fromXML(userInput);  // RCE

// GOOD
XStream xstream = new XStream();
XStream.setupDefaultSecurity(xstream);
xstream.allowTypesByWildcard(new String[]{"com.myapp.model.*"});
```

---

### File Upload {#spring-upload}

```java
// BAD — trusting the client-supplied filename
@PostMapping("/upload")
public String upload(@RequestParam MultipartFile file) {
  File dest = new File("/uploads/" + file.getOriginalFilename());  // path traversal!
  file.transferTo(dest);
}

// GOOD — generate server-side filename, validate content type by magic bytes
@PostMapping("/upload")
public String upload(@RequestParam MultipartFile file) throws IOException {
  // 1. Validate file size (also set spring.servlet.multipart.max-file-size in config)
  if (file.getSize() > 5 * 1024 * 1024) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);

  // 2. Validate MIME type by reading magic bytes, not trusting Content-Type header
  String detectedType = URLConnection.guessContentTypeFromStream(
    new BufferedInputStream(file.getInputStream()));
  if (!Set.of("image/jpeg", "image/png", "application/pdf").contains(detectedType)) {
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file type");
  }

  // 3. Generate a safe filename — never use getOriginalFilename() as-is
  String safeName = UUID.randomUUID() + getExtension(detectedType);
  Path dest = Paths.get("/uploads").resolve(safeName).normalize();

  // 4. Ensure the resolved path stays inside the upload directory
  if (!dest.startsWith(Paths.get("/uploads"))) {
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  }

  file.transferTo(dest);
  return safeName;
}
```

---

### Flag These Patterns {#spring-flag}

Quick checklist of red flags to call out in any Spring codebase:

| Pattern | Risk | Note |
|---------|------|------|
| `@CrossOrigin(origins = "*")` on controllers | A01 | Wildcard CORS on authenticated endpoints |
| `http.authorizeHttpRequests(a -> a.anyRequest().permitAll())` | A01 | All endpoints open |
| `@EnableMethodSecurity` missing | A01 | `@PreAuthorize` silently ignored |
| `passwordEncoder` bean missing | A07 | Passwords stored in plaintext or weak hash |
| `management.endpoints.web.exposure.include=*` | A05 | Actuator fully exposed |
| `objectMapper.enableDefaultTyping()` | A08 | Jackson deserialization RCE |
| `ObjectInputStream.readObject()` on user input | A08 | Java deserialization RCE |
| `@RequestBody User user` (entity, not DTO) | A04 | Mass assignment |
| `file.getOriginalFilename()` used in path | A03 | Path traversal |
| Secrets in `application.properties` not using `${}` | A02 | Hardcoded credentials |
| `@Query` with string concatenation | A03 | JPQL/SQL injection |

---

## Generic REST API Patterns {#rest-api}

### Input Validation
Every endpoint should validate:
1. **Type** — is the field the expected type?
2. **Range/length** — are string lengths bounded? Numbers in valid range?
3. **Format** — email regex, UUID format, enum membership
4. **Business rules** — does the value make sense in context?

Use a schema validator: `zod`, `joi`, `pydantic`, `marshmallow` — not ad-hoc `if` chains.

### CORS Configuration
```js
// BAD — reflects any origin
app.use(cors())

// BAD — allows credentials with wildcard (browsers reject this anyway, but flag it)
app.use(cors({ origin: '*', credentials: true }))

// GOOD
const ALLOWED = ['https://app.mycompany.com', 'https://admin.mycompany.com']
app.use(cors({
  origin: (origin, cb) => cb(null, ALLOWED.includes(origin)),
  credentials: true
}))
```

### Rate Limiting Coverage
Endpoints that should always be rate-limited:
- `POST /login`
- `POST /register`
- `POST /forgot-password`
- `POST /verify-otp`
- `POST /resend-verification`
- Any endpoint that sends email/SMS
- Any expensive computation endpoint

### HTTP Security Headers (what a full audit checks)
| Header | Expected Value |
|--------|---------------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `Content-Security-Policy` | Restrictive; no `unsafe-inline` for scripts |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` or `SAMEORIGIN` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | Restrict camera, microphone, geolocation |
