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
| `deploy/apache/randompassword.eu.conf` | Apache 2.4 vhosts (HTTPS, headers, no logs) |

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

Do not set any cookies, and do not keep access logs: they are the only place where visitors' IP
addresses (personal data under the GDPR) would end up.

### Apache 2 (production setup, no logs)

[`deploy/apache/randompassword.eu.conf`](deploy/apache/randompassword.eu.conf) is a ready-to-use
configuration for Apache 2.4 with two virtual hosts:

- **port 80**: redirects everything to `https://randompassword.eu/`, except Let's Encrypt
  HTTP-01 challenges (`/.well-known/acme-challenge/`);
- **port 443**: serves the static files with TLS 1.2/1.3, redirects `www.` to the apex domain,
  sends all the headers above, `Cache-Control: no-cache` for HTML and one day for CSS/JS/SVG,
  allows only `GET`/`HEAD`, and returns 404 for dotfiles (`.git`, …), `README.md`, `LICENSE`
  and `deploy/`. Also sets `ServerTokens Prod`, `ServerSignature Off` and `TraceEnable Off`.

**Logging.** The vhosts contain no `CustomLog`/`TransferLog`, so no access log is written.
Apache cannot switch off the error log completely: the vhosts send theirs to `/dev/null` with
`LogLevel crit`, so per-request messages (which could contain client IPs) are neither generated
nor stored. The trade-off is that there are no diagnostics for this site; if something breaks,
temporarily set `ErrorLog ${APACHE_LOG_DIR}/randompassword.eu-error.log` and `LogLevel warn`,
then revert and delete the file. Start-up and configuration errors still go to the global
`/var/log/apache2/error.log`, which is not about visitors.

Install on Debian/Ubuntu (certificate paths assume Certbot's defaults; adjust if different):

```sh
# 1. Files (only what the browser needs)
sudo mkdir -p /var/www/randompassword.eu
sudo cp index.html style.css app.js favicon.svg /var/www/randompassword.eu/

# 2. Modules
sudo a2enmod headers ssl rewrite
sudo a2enmod http2                       # optional; HTTP/2 needs mpm_event, not mpm_prefork

# 3. Certificate, if you don't have one yet (the 443 vhost refuses to load without it).
#    Certbot's Apache plugin (package python3-certbot-apache) answers the challenge itself:
sudo certbot certonly --apache -d randompassword.eu -d www.randompassword.eu

# 4. Site
sudo cp deploy/apache/randompassword.eu.conf /etc/apache2/sites-available/
sudo a2ensite randompassword.eu

# 5. Turn off inherited access logs
sudo a2disconf other-vhosts-access-log   # Debian's catch-all access log for every vhost
grep -rniE 'CustomLog|TransferLog' /etc/apache2/apache2.conf /etc/apache2/conf-enabled /etc/apache2/sites-enabled
#   -> only 000-default.conf may show up: if this server hosts nothing else, disable it
#      (sudo a2dissite 000-default), otherwise requests by IP/unknown host still get logged there.

# 6. Check and apply
sudo apachectl configtest
sudo systemctl reload apache2
```

Verify that requests leave no trace in the logs:

```sh
sudo touch /tmp/log-marker
curl -sI https://randompassword.eu/ >/dev/null
curl -s  https://randompassword.eu/does-not-exist >/dev/null
curl -s  -X POST https://randompassword.eu/ >/dev/null
sudo find /var/log/apache2 -type f -newer /tmp/log-marker   # must print nothing
curl -sI https://randompassword.eu/                         # check headers, "Server: Apache"
```

Old logs written before this change still contain IPs: delete them
(`sudo rm /var/log/apache2/*access.log*`) once you no longer need them.

### Other servers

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
