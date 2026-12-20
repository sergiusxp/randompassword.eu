#!/usr/bin/env python3
"""Generate the static pages of randompassword.eu.

Reads src/page.html and src/i18n/<lang>.json and writes public/index.html (English),
public/<lang>/index.html for every other language and public/sitemap.xml.
Standard library only:  python3 tools/build.py
"""
import html
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "src", ROOT / "public"
BASE = "https://randompassword.eu/"
REPO = "https://github.com/sergiusxp/randompassword.eu"
LANGS = ["en", "it", "es", "cs", "uk", "ru"]  # first = default, served at /
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
       "manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'")


def path_of(lang):
    return "" if lang == LANGS[0] else f"{lang}/"


def esc(s):
    return html.escape(s, quote=True)


def json_in_html(obj):
    # Safe inside <script type="application/..."> blocks.
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def main():
    template = (SRC / "page.html").read_text(encoding="utf-8")
    t = {lang: json.loads((SRC / "i18n" / f"{lang}.json").read_text(encoding="utf-8")) for lang in LANGS}
    ref_keys = set(t[LANGS[0]]) | {f"js.{k}" for k in t[LANGS[0]]["js"]}
    for lang in LANGS:
        keys = set(t[lang]) | {f"js.{k}" for k in t[lang]["js"]}
        if keys != ref_keys:
            raise SystemExit(f"{lang}.json keys differ from {LANGS[0]}.json: {sorted(keys ^ ref_keys)}")

    hreflang = "\n".join(f'  <link rel="alternate" hreflang="{l}" href="{BASE}{path_of(l)}">' for l in LANGS)
    hreflang += f'\n  <link rel="alternate" hreflang="x-default" href="{BASE}">'
    suggest = {l: {"text": t[l]["suggest"], "close": t[l]["close"]} for l in LANGS}

    for lang in LANGS:
        d = t[lang]
        depth = "" if lang == LANGS[0] else "../"
        url = BASE + path_of(lang)
        menu = "\n".join(
            f'            <li><a href="{depth}{path_of(l)}" hreflang="{l}" lang="{l}"'
            + (' aria-current="page"' if l == lang else "") + f">{esc(t[l]['lang_name'])}</a></li>"
            for l in LANGS)
        faq = "\n".join(f"      <h3>{esc(q)}</h3>\n      <p>{esc(a)}</p>" for q, a in d["faq"])
        jsonld = {"@context": "https://schema.org", "@graph": [
            {"@type": "WebApplication", "@id": url + "#app", "name": "randompassword.eu", "url": url,
             "headline": d["title"], "description": d["description"], "inLanguage": lang,
             "applicationCategory": "SecurityApplication", "operatingSystem": "Any",
             "browserRequirements": "Requires JavaScript and the Web Crypto API",
             "isAccessibleForFree": True, "image": BASE + "og-image.png",
             "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
             "featureList": [d["gen_h"], d["chk_h"], d["banner_strong"]],
             "sameAs": [REPO], "isBasedOn": {"@id": REPO}},
            {"@type": "SoftwareSourceCode", "@id": REPO, "name": "randompassword.eu", "codeRepository": REPO,
             "programmingLanguage": ["JavaScript", "HTML", "CSS"], "license": "https://opensource.org/licenses/MIT"},
            {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": lang, "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in d["faq"]]},
        ]}
        values = {
            "lang": lang, "root": depth, "home": depth or "./", "url": url, "base": BASE, "csp": CSP,
            "hreflang": hreflang, "lang_menu": menu, "faq": faq,
            "og_alternates": "\n".join(f'  <meta property="og:locale:alternate" content="{t[l]["og_locale"]}">'
                                       for l in LANGS if l != lang),
            "jsonld": json_in_html(jsonld),
            "i18n_json": json_in_html({**d["js"], "suggest": suggest}),
        }
        for k, v in d.items():
            if isinstance(v, str):
                values[k] = v if k.endswith("_html") else esc(v)
        page = template
        for k, v in values.items():
            page = page.replace("{{" + k + "}}", v)
        if "{{" in page:
            raise SystemExit(f"Unresolved placeholder in {lang}: {page[page.index('{{'):][:40]}")
        dest = OUT / path_of(lang) / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(page, encoding="utf-8")
        print("wrote", dest.relative_to(ROOT))

    alts = "\n".join(f'    <xhtml:link rel="alternate" hreflang="{l}" href="{BASE}{path_of(l)}"/>' for l in LANGS)
    alts += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{BASE}"/>'
    urls = "\n".join(f"  <url>\n    <loc>{BASE}{path_of(l)}</loc>\n{alts}\n  </url>" for l in LANGS)
    (OUT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        f"{urls}\n</urlset>\n", encoding="utf-8")
    print("wrote public/sitemap.xml")


if __name__ == "__main__":
    main()
