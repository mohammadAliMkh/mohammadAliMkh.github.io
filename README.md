# mohammadalimkh.github.io

Personal portfolio of Mohammad Ali Mohammadkhani. Plain HTML, CSS and JavaScript on GitHub Pages: no build step, no framework.

- English: https://mohammadalimkh.github.io/
- Persian: https://mohammadalimkh.github.io/fa/

## Layout

```
index.html            English page
fa/index.html         Persian page (RTL)
404.html              Not-found page
assets/css/site.css   Styles shared by both pages
assets/css/fa.css     Persian-only overrides, loaded after site.css
assets/js/site.js     Behaviour shared by both pages
assets/img/           Portrait, social-preview images (og-*.jpg) and tab icons (favicon-*, apple-touch-icon-*)
favicon.ico           Fallback tab icon for browsers that ask for it directly
robots.txt, sitemap.xml
```

## Editing

- Text lives in the two HTML pages. A content change usually has to be made in both, once per language.
- A style or behaviour change goes in `assets/`, once, and both pages pick it up.
- Asset paths start with `/` so they work from `/` and from `/fa/`. Preview locally from the repository root, for example with `python -m http.server`, not by opening the file directly.
- The tab icon is a crop of the portrait: mirrored on the English page, as-is on the Persian page.
- The social-preview images are 1200×630. If the name, title or photo changes, regenerate them.

## Publishing

Push to `main`. GitHub Pages publishes within a minute or two.
