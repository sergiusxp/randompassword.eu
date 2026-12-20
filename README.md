<p align="center">
  <img src="public/favicon.svg" width="96" height="96" alt="randompassword.eu icon">
</p>

<h1 align="center">randompassword.eu</h1>

<p align="center">
  <strong>No telemetry, no ADS, no cost.</strong><br>
  A random password generator and password strength checker that runs entirely in your browser.<br>
  <a href="https://randompassword.eu"><strong>randompassword.eu</strong></a>
</p>

| Light | Dark |
|---|---|
| ![randompassword.eu in light theme](docs/screenshot-light.png) | ![randompassword.eu in dark theme](docs/screenshot-dark.png) |

## Features

- **Password generator**: 4 to 128 characters, with uppercase, lowercase, numbers and symbols, and an option to
  exclude look-alike characters (`I l 1 O 0 o …`). The default is 12 characters using all four sets. Copy with one click.
- **Strength checker**: entropy estimate, detection of weak patterns and indicative cracking times for three
  attack scenarios.
- **Six languages**: English, Italiano, Español, Čeština, Українська, Русский, each with its own indexable URL.
- **Light, dark and auto themes**: Auto follows `prefers-color-scheme`.
- **Accessible and responsive**: keyboard navigation, visible focus, ARIA live regions, and layouts from 320 px up.
- **Static and dependency-free**: plain HTML, CSS and vanilla JavaScript. No framework, CDN, web font or tracker.

## Privacy guarantees

Everything below can be verified in your browser's developer tools and in the source code:

| | |
|---|---|
| **No network requests** | After the page loads nothing else is fetched. The Content-Security-Policy sets `connect-src 'none'` and `default-src 'none'`, so the page *cannot* send data anywhere. |
| **No cookies** | None are set, and the Apache config strips any `Set-Cookie` header. |
| **No storage** | No `localStorage`, `sessionStorage`, IndexedDB or cache API. The theme and language choices are deliberately not remembered. |
| **No telemetry or ads** | No analytics, pixels, fingerprinting or third-party scripts. |
| **No server logs** | The provided Apache config writes no access log, and the site's per-request error log is off ([details](#apache-2-recommended)). |
| **No redirects by language** | The language is never guessed server-side. A dismissible hint based only on `navigator.languages` may suggest another language page. |

The exact policy, sent both as a `<meta>` tag and as an HTTP header:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self';
connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

## How it works

### Generator

1. Each character is drawn with `crypto.getRandomValues`, the browser's cryptographically secure random number
   generator.
2. **Rejection sampling** removes modulo bias. A 32-bit value is redrawn whenever it falls in the last incomplete
   block (`value >= floor(2³² / n) · n`), so each of the `n` characters is exactly equally likely.
3. One character from every selected set is placed first. The rest are drawn from the union of the sets, and the whole
   password is then shuffled with a Fisher–Yates shuffle driven by the same generator.
4. The displayed entropy is `length × log2(pool size)`.

### Strength checker

The checker estimates entropy from the length and the character classes used, then applies penalties for:

- common passwords, including leetspeak variants (`p@ssw0rd`);
- keyboard and numeric sequences (`qwer`, `1234`, …);
- three or more repeated characters;
- years (`19xx`, `20xx`).

It also shows the time needed to try half of the search space for an online attack (100 guesses/hour), a slow hash
(bcrypt, 10⁴ guesses/s) and a fast hash (MD5/SHA, 10¹⁰ guesses/s). These are rough indications, not guarantees.

## Languages

| Language | URL |
|---|---|
| English (default) | <https://randompassword.eu/> |
| Italiano | <https://randompassword.eu/it/> |
| Español | <https://randompassword.eu/es/> |
| Čeština | <https://randompassword.eu/cs/> |
| Українська | <https://randompassword.eu/uk/> |
| Русский | <https://randompassword.eu/ru/> |

Every page is fully translated in the HTML: title, description, interface, FAQ and structured data. The strings
created at runtime are embedded as a JSON data block, and numbers with units are formatted with `Intl.NumberFormat`,
which handles plural forms.

### Adding a language

1. Copy `src/i18n/en.json` to `src/i18n/<code>.json` (an ISO 639-1 code) and translate every value. Keep the
   `{placeholders}` and the inline HTML in keys ending in `_html`.
2. Add the code to `LANGS` in `tools/build.py`. Add a few common passwords for that language to `COMMON` in
   `public/app.js` if relevant.
3. Run `python3 tools/build.py`. The script refuses to build if a translation is missing a key.
4. Add the page to `public/llms.txt` and to the language table above.

## Search engines and AI

Each page includes:

- a canonical URL, reciprocal `hreflang` links (plus `x-default`), and a meta description, keywords and robots tag;
- Open Graph tags, including `og:locale` and its alternates, and a Twitter card with a local 1200×630 image;
- JSON-LD structured data: `WebApplication` (free, `price: 0`, `inLanguage`), `SoftwareSourceCode` and `FAQPage`,
  matching the FAQ visible on the page.

The site also serves `robots.txt`, `sitemap.xml` (with `xhtml:link` alternates), `llms.txt`, `llms-full.txt` and
`manifest.webmanifest`. The JSON blocks use non-executable script types, so they are allowed by `script-src 'self'`.

## Development

Requirements: Python 3 (standard library only).

```sh
python3 tools/build.py                       # regenerate public/*/index.html and public/sitemap.xml
python3 -m http.server 8080 -d public        # preview on http://localhost:8080
```

Edit `src/page.html`, `src/i18n/*.json`, `public/app.js` and `public/style.css`, then rebuild. The generated
pages are committed, so deploying never requires a build step.

The raster icons and the Open Graph image are rendered from SVG/HTML sources with a headless browser. This is only
needed if you change them:

```sh
pip install playwright
python3 tools/render_assets.py               # BROWSER_CHANNEL=chrome|msedge (default msedge)
```

## Self-hosting

Deploy **only the contents of `public/`** to the document root of any static web server, and serve it over HTTPS.
The clipboard API needs a secure context; a selection fallback is used otherwise.

### Apache 2 (recommended)

[`deploy/apache/randompassword.eu.conf`](deploy/apache/randompassword.eu.conf) is a ready-to-use Apache 2.4
configuration with two virtual hosts:

- **Port 80** redirects everything to `https://randompassword.eu/`, except Let's Encrypt HTTP-01 challenges.
- **Port 443**:
  - TLS 1.2/1.3, with `www.` redirected to the apex domain;
  - the security headers below;
  - explicit MIME types;
  - `Cache-Control: no-cache` for HTML, one hour for `robots.txt`, `sitemap.xml` and `llms*.txt`, and one day for the other assets;
  - only `GET`/`HEAD` allowed;
  - 404 for dotfiles and repository paths (`README.md`, `LICENSE`, `docs/`, `src/`, `tools/`, `deploy/`), in case the whole repo is deployed by mistake.

  It also sets `ServerTokens Prod`, `ServerSignature Off` and `TraceEnable Off`.

**Logging.** The virtual hosts contain no `CustomLog` or `TransferLog`, so no access log is written. Apache cannot
switch off the error log entirely. Instead, the virtual hosts send theirs to `/dev/null` with `LogLevel crit`, so
per-request messages (which could include client IPs) are neither generated nor stored. The trade-off is that there
are no diagnostics for this site. If something breaks, temporarily set
`ErrorLog ${APACHE_LOG_DIR}/randompassword.eu-error.log` and `LogLevel warn`, then revert and delete the file.
Start-up and configuration errors still go to the global `/var/log/apache2/error.log`, which does not concern
visitors.

Install on Debian/Ubuntu. The certificate paths assume Certbot's defaults; adjust them if needed.

```sh
# 1. Files: only public/
sudo mkdir -p /var/www/randompassword.eu
sudo rsync -a --delete public/ /var/www/randompassword.eu/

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
#   -> only 000-default.conf may show up. If this server hosts nothing else, disable it
#      (sudo a2dissite 000-default); otherwise requests by IP or unknown host are still logged there.

# 6. Check and apply
sudo apachectl configtest
sudo systemctl reload apache2
```

Check that requests leave no trace in the logs:

```sh
sudo touch /tmp/log-marker
curl -sI https://randompassword.eu/ >/dev/null
curl -s  https://randompassword.eu/does-not-exist >/dev/null
curl -s  -X POST https://randompassword.eu/ >/dev/null
sudo find /var/log/apache2 -type f -newer /tmp/log-marker   # must print nothing
curl -sI https://randompassword.eu/                         # check the headers; "Server: Apache" only
```

Logs written before this change still contain IP addresses. Delete them
(`sudo rm /var/log/apache2/*access.log*`) once you no longer need them.

### Recommended HTTP headers (any server)

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
```

`frame-ancestors` only works as an HTTP header, not in the `<meta>` tag.

### nginx

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name randompassword.eu;
    root /var/www/randompassword.eu;
    index index.html;
    access_log off;
    error_log /dev/null crit;

    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()" always;
    add_header Cross-Origin-Opener-Policy "same-origin" always;
    add_header Cross-Origin-Resource-Policy "same-origin" always;

    types { application/manifest+json webmanifest; }
    location / { try_files $uri $uri/ =404; }
}
```

### Caddy

Caddy writes no access log unless a `log` directive is present.

```caddy
randompassword.eu {
    root * /var/www/randompassword.eu
    file_server
    header {
        Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "no-referrer"
        Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"
        Cross-Origin-Opener-Policy "same-origin"
        Cross-Origin-Resource-Policy "same-origin"
    }
}
```

## Project structure

```
public/                    deployable site (the only folder to publish)
├── index.html             English page (generated)
├── it/ es/ cs/ uk/ ru/    translated pages (generated)
├── app.js, style.css      generator, checker, theme and language hint; styles
├── favicon.svg, favicon.ico, apple-touch-icon.png, icon-*.png, og-image.png
├── manifest.webmanifest, robots.txt, sitemap.xml (generated), llms.txt, llms-full.txt
src/
├── page.html              page template
└── i18n/*.json            translations
tools/
├── build.py               static page generator (Python standard library)
├── render_assets.py       renders icons and the Open Graph image (optional, Playwright)
└── assets/                sources for the maskable icon and the Open Graph image
deploy/apache/             Apache 2.4 virtual host configuration
docs/                      screenshots for this README (not deployed)
```

## Contributing

Issues and pull requests are welcome, especially translation improvements. Please keep the project's spirit:

- no dependencies, build tools or external resources in the deployed site;
- no tracking, storage or network requests of any kind;
- run `python3 tools/build.py` and commit the generated files together with your changes.

## License

[MIT](LICENSE) © sergiusxp
