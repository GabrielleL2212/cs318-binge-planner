# Weekend Binge Planner

**Course:** CS318 – Dynamic Websites and Applications  
**Live Website:** [https://gabrielle-binge-planner.netlify.app/](https://gabrielle-binge-planner.netlify.app/)

## About the Project
Weekend Binge Planner is a responsive web application built for busy viewers who want to check how many episodes and how many hours it takes to finish a TV season before starting a new series.

## Features
- **TV Show Search:** Search for TV shows by title and view matching results with premiere year, language, and genres.
- **Season Runtime Calculator:** Select a show and filter episodes by season to see the exact episode count and total watch time in hours and minutes.
- **Visual Season Chart:** An HTML5 `<canvas>` bar chart that updates in real time to compare total minutes across all seasons, paired with an accessible text summary.
- **Personal Watchlist:** Save or remove seasons using browser `localStorage` so your list stays saved across refreshes.
- **Error & Loading States:** Displays loading indicators, empty-search alerts, fallback posters, and a **Retry** button if a network request fails.

## Technologies Used
- HTML5 (Semantic elements & Canvas)
- CSS3 & Bootstrap 5
- Vanilla JavaScript (ES6+, Fetch API, `localStorage`)
- [TVmaze API](https://tvmaze.com)

## How to Run Locally
1. Download or clone this repository.
2. Open the project folder on your computer.
3. Double-click `index.html` to open it in any web browser (or open with VS Code Live Server).

## Data Credits
All television show details, posters, and episode runtimes are provided by the public [TVmaze API](https://tvmaze.com).
