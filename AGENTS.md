# Agent instructions

- Keep the project as a small static site using vanilla HTML, CSS, and JavaScript.
- Do not add a framework, package manager, application build tooling, or dependencies unless asked.
- The current scope is a simple Christmas lotto wheel for the Medin / Eriksson family. Clicking its center spins the wheel and selects a number.
- Randomize the wheel's starting speed; friction and flapper contact determine its stopping position. Read the result from the resting angle, without choosing a winning number, spin duration, or turn count in advance.
- Use a fixed 1280 × 720 layout for a Samsung HD TV in landscape orientation. Do not add responsive layouts, mobile adaptations, or viewport-based font scaling.
- Samsung Tizen integration and additional game functionality are out of scope for now.
- Preserve GitHub Pages deployment through the workflow in `.github/workflows/deploy.yml`.
- Deploy automatically on pushes to `main` and keep manual deployment available through `workflow_dispatch`.
- Publish only site files from `_site`; keep documentation and repository configuration out of the deployed artifact.
- Use relative asset paths so the site works under the GitHub Pages repository path `/julhjulet/`.
- Keep README.md in sync with the current scope and deployment instructions.
- Keep user-facing copy in Swedish.
