# Personal website

Plain HTML/CSS, hosted free on GitHub Pages at https://hardikpuri16.github.io

## Edit
- All content is in `index.html`. Search for `EDIT:` comments and replace every `[bracketed]` placeholder.
- To update the résumé, replace `resume.pdf`; both Résumé links point to it.
- Styling is in `style.css` (colours and fonts are the variables at the top); small interactions are in `script.js`.

## Preview locally
```
python3 -m http.server 8000
```
then open http://localhost:8000

## Publish
Commit and push to `main`; GitHub Pages redeploys in about a minute.

## Custom domain (GitHub Student Pack)
Claim a free domain from the Student Pack (e.g. Namecheap `.me`), then in the repo go to
Settings → Pages → Custom domain, enter it, and add the DNS records GitHub shows you.
