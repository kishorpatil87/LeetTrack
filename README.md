LeetTrack

# LeetTrack

A responsive LeetCode Progress Tracking web application built strictly with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+)**. LeetTrack fetches live, publicly available LeetCode user statistics directly from the browser and displays solved problem ratios, submission breakdowns, global ranking, acceptance rate, and daily progress snapshots.

## Features

- **Live LeetCode Profile Lookup**: Search any public LeetCode username by clicking **Search** or pressing **Enter**.
- **Animated Circular Progress Indicators**: CSS `conic-gradient` progress rings smoothly animated from `0%` to the solved percentage for **Easy** (`#2ECC71`), **Medium** (`#FFC01E`), and **Hard** (`#EF4743`) problems.
- **Submission Statistics Grid**: Displays **Overall Submissions**, **Overall Easy Submissions**, **Overall Medium Submissions**, and **Overall Hard Submissions** separately from unique solved counts.
- **Profile Summary & External Link**: Shows the searched username, total problems solved, global ranking, calculated acceptance rate, and a direct link to the user's LeetCode profile.
- **Local Storage Persistence**:
  - Automatically remembers and reloads the last successfully searched username.
  - Saves daily solved-problem snapshots per username and shows progress since the previous recorded day.
- **Loading & Error States**: Disables duplicate requests, displays a CSS loading spinner, and reports empty/invalid usernames, missing profiles, network failures, rate limits, and CORS/server errors inline without browser alerts.
- **Responsive & Accessible**: Adapts cleanly across desktop, tablet, and mobile viewports with keyboard focus indicators and ARIA attributes.

## Technologies Used

- **HTML5** (Semantic markup, accessible form & progress bar attributes)
- **CSS3** (CSS custom properties, Flexbox, CSS Grid, `conic-gradient`, responsive media queries)
- **Vanilla JavaScript (ES6+)** (Fetch API, `async/await`, `try/catch`, `requestAnimationFrame`, `localStorage`)

## Project Structure

```text
LeetTrack/
├── index.html      # Application markup and semantic layout
├── style.css       # Theme variables, layout, progress rings, cards, responsiveness
├── script.js       # Validation, API fetching, state management, localStorage, rendering
├── cors-proxy.js   # Zero-dependency Node.js demo CORS proxy for leetcode.com/graphql
└── README.md       # Documentation
```

## API Information & Architecture

LeetTrack uses a two-step local architecture so it queries **LeetCode's official GraphQL endpoint** (`https://leetcode.com/graphql`) directly without relying on any third-party community API:

1. **Frontend (`script.js`)** sends `GET http://localhost:3001/leetcode/<username>` to your local demo CORS proxy.
2. **Demo CORS Proxy (`cors-proxy.js`)** forwards the GraphQL `getUserProfile` query to `https://leetcode.com/graphql`, adds `Access-Control-Allow-Origin: *`, and returns the formatted JSON to the browser.

### Why a Demo CORS Proxy Is Needed

- LeetCode's official `https://leetcode.com/graphql` endpoint blocks direct cross-origin requests from browsers via CORS.
- Server-side environments (like Node.js) are not restricted by browser CORS policies, so `cors-proxy.js` acts as a thin, zero-dependency bridge you control.
- **Static Hosting Note**: GitHub Pages only serves static files and cannot run `cors-proxy.js`. To host this architecture publicly, deploy `cors-proxy.js` as a serverless function (e.g., Vercel or Cloudflare Workers) and update `API_BASE_URL` in `script.js`.

## Setup Instructions

1. Clone or download this repository to your local machine.
2. Open a terminal in `d:\newleet` (or `LeetTrack`) and start the demo CORS proxy using Node.js:
   ```bash
   node cors-proxy.js
   ```
3. In a second terminal (or using Antigravity Live Preview / Live Server), serve the static frontend files:
   ```bash
   npx serve .
   ```
4. Open the frontend URL in your browser and search for any LeetCode username.

## Usage Instructions

1. Type a valid LeetCode username (for example, `lakshayk12` or `lee215`) into the input field.
2. Press **Enter** or click **Search**.
3. View the difficulty progress rings, submission cards, global ranking, acceptance rate, and daily progress summary.
4. Reopen the page later to automatically reload your last searched profile and compare against your previous daily snapshot.

## Deployment Instructions (GitHub Pages)

1. Push `index.html`, `style.css`, `script.js`, and `README.md` to the root of a GitHub repository.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` (and `/ (root)`), and click **Save**.
4. Your static site will be live at `https://<your-username>.github.io/<repo-name>/` with zero build steps or server dependencies.

## Future Improvements

- Optional user-selectable fallback public LeetCode API endpoints if the primary proxy hits rate limits.
- Visual daily progress history chart built with pure CSS/SVG.
- Side-by-side comparison of two LeetCode usernames.
