# randompassword.eu

A clean, single-page **random password generator** and **password strength checker**.

**No telemetry, no ADS, no cost.** No cookies, no `localStorage`/`sessionStorage`/IndexedDB, no analytics,
no external fonts, CDNs or network requests. Everything is computed locally in your browser.

## How it works

- **Generator**: uses `crypto.getRandomValues` with rejection sampling, so every character is picked
  uniformly (no modulo bias). At least one character from every selected set is included, then the
  result is shuffled with a CSPRNG-driven Fisher–Yates shuffle. Default: 12 characters with uppercase,
  lowercase, numbers and symbols. Optionally excludes look-alike characters.
- **Strength checker**: estimates entropy from length and character classes, then penalises common
  passwords (including leetspeak variants), keyboard/numeric sequences, repeated characters and years.
  It shows indicative cracking times for an online attack, a slow hash (bcrypt) and a fast hash (MD5/SHA).
- **Theme**: Light, Dark or Auto (follows `prefers-color-scheme`). The choice is deliberately not saved,
  because the site stores nothing.

## Files

| File          | Purpose                          |
|---------------|----------------------------------|
| `index.html`  | Page markup and CSP meta tag     |
| `style.css`   | Styles (light/dark/auto themes)  |
| `app.js`      | Generator, checker, theme switch |
| `favicon.svg` | Icon                             |

There is no build step and no dependency. Open `index.html` directly or serve the folder.

## Local preview

```sh
python3 -m http.server 8080   # then open http://localhost:8080
```

## Deploy

Copy `index.html`, `style.css`, `app.js` and `favicon.svg` to the document root of any static web
server or static hosting service (nginx, Apache, Caddy, GitHub Pages, Cloudflare Pages, etc.).
Serve it over HTTPS: `navigator.clipboard` requires a secure context (a selection fallback is used otherwise).

### Recommended HTTP headers

The page already ships a restrictive Content-Security-Policy as a `<meta>` tag. Sending it as a real
header also enables directives that `<meta>` cannot carry (`frame-ancestors`):

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
```

Do not set any cookies, and consider disabling or anonymising access logs if you want the server side
to match the "no telemetry" promise.

#### nginx

```nginx
server {
    listen 443 ssl http2;
    server_name randompassword.eu;
    root /var/www/randompassword.eu;
    index index.html;
    access_log off;

    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()" always;
    add_header Cross-Origin-Opener-Policy "same-origin" always;
    add_header Cross-Origin-Resource-Policy "same-origin" always;

    location / { try_files $uri $uri/ =404; }
}
```

#### Apache (`.htaccess`, requires `mod_headers`)

```apache
Header always set Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
Header always set X-Content-Type-Options "nosniff"
Header always set Referrer-Policy "no-referrer"
Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"
Header always set Cross-Origin-Opener-Policy "same-origin"
Header always set Cross-Origin-Resource-Policy "same-origin"
```

#### Caddy

```caddy
randompassword.eu {
    root * /var/www/randompassword.eu
    file_server
    header {
        Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "no-referrer"
        Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"
        Cross-Origin-Opener-Policy "same-origin"
        Cross-Origin-Resource-Policy "same-origin"
    }
}
```

## Source

<https://github.com/sergiusxp/randompassword.eu>

## License

[MIT](LICENSE)
