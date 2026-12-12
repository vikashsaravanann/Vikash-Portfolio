# Vikash Saravanan · Portfolio

Founder & CEO of Logic Intelligence Technologies and CTO of the Coimbatore Startup Community.
Live at https://vikash.logicintelligencetechnologies.in

A static site with no framework: plain HTML, CSS and JavaScript, self-hosted fonts and WebGL effects.

## Pages

- `/`: the story, told on scroll
- `/effects/`: ten live web effects, each with a copyable prompt
- `/playbooks/<slug>/`: six plain-English engineering playbooks

## Develop

```sh
npm test            # builds dist/ and runs the smoke tests
python3 -m http.server 8765 --directory dist
```

`scripts/build.js` copies only the public files into `dist/`, which Vercel serves.
