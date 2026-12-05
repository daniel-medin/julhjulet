# Agent instructions

## Repository layout

- Keep each platform app under `apps/<platform>/`. The current app is `apps/web/`.
- Keep browser-served assets in `apps/web/public/`. Keep the web app's tests, reports and documentation outside `public/`.

## Web app

- Keep the web app as a small static site using vanilla HTML, CSS, and JavaScript.
- Do not add a framework, package manager, application build tooling, or dependencies unless asked.
- The current scope is a simple Christmas lotto wheel for the Medin / Eriksson family. Clicking its center spins the wheel and selects a number.
- Randomize the wheel's starting speed; friction and flapper contact determine its stopping position. Read the result from the resting angle, without choosing a winning number, spin duration, or turn count in advance.
- Use a responsive layout for phones, tablets, desktops, and landscape TVs. Keep the wheel physics independent of the displayed size and preserve readable controls and dialogs at small viewport sizes.
- Samsung Tizen integration and additional game functionality are out of scope for now.
- Preserve GitHub Pages deployment through the workflow in `.github/workflows/deploy.yml`.
- Deploy automatically on pushes to `main` and keep manual deployment available through `workflow_dispatch`.
- Stage only `apps/web/public/` in `_site` for GitHub Pages.
- Use relative asset paths so the site works under the GitHub Pages repository path `/julhjulet/`.
- Keep README.md in sync with the current scope and deployment instructions.
- Keep user-facing copy in Swedish.
