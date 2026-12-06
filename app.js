// Get HTML elements
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const statusBox = document.getElementById("status-box");
const resultsGrid = document.getElementById("results-grid");

const detailsPanel = document.getElementById("details-panel");
const showPoster = document.getElementById("show-poster");
const showTitle = document.getElementById("show-title");
const showMeta = document.getElementById("show-meta");
const showSummary = document.getElementById("show-summary");

const seasonSelect = document.getElementById("season-select");
const epCount = document.getElementById("ep-count");
const watchTime = document.getElementById("watch-time");

const watchlistBtn = document.getElementById("watchlist-btn");
const watchlistCount = document.getElementById("watchlist-count");

const canvas = document.getElementById("runtime-canvas");
const canvasSummary = document.getElementById("canvas-summary");

// Track app state
let selectedShow = null;
let allEpisodes = [];
let activeShowId = null;
let savedSeasons = JSON.parse(localStorage.getItem("bingeWatchlist")) || [];

// Fallback image when a show has no poster
const FALLBACK_POSTER = "https://placeholder.com";

// Display initial saved count when page opens
updateSavedCount();

// Listen for search form submit
searchForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (query !== "") {
    searchShows(query);
  }
});

// 1. First API Request: Search shows by title
async function searchShows(query) {
  showLoading("Searching for shows...");
  resultsGrid.innerHTML = "";

  try {
    const url = `https://tvmaze.com{encodeURIComponent(query)}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Server error");
    }

    const data = await response.json();
    clearStatus();

    if (data.length === 0) {
      statusBox.innerHTML = `<div class="alert alert-warning">No shows found for "${query}". Try a different title.</div>`;
      return;
    }

    displayResults(data);
  } catch (error) {
    showError("Failed to load search results. Check your connection.", function () {
      searchShows(query);
    });
  }
}

// Render matching show cards
function displayResults(results) {
  resultsGrid.innerHTML = "";

  results.forEach(function (item) {
    const show = item.show;
    const year = show.premiered ? show.premiered.substring(0, 4) : "Unknown Year";
    const language = show.language || "Unknown Language";
    const genres = show.genres.length > 0 ? show.genres.join(", ") : "No genre listed";
    const poster = show.image ? show.image.medium : FALLBACK_POSTER;

    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-md-4 col-lg-3";

    col.innerHTML = `
      <div class="card h-100 show-card" tabindex="0" role="button">
        <img src="${poster}" alt="${show.name}" class="card-img-top card-poster">
        <div class="card-body">
          <h3 class="h6 card-title">${show.name}</h3>
          <p class="small text-muted mb-1">${year} • ${language}</p>
          <p class="small text-secondary mb-0">${genres}</p>
        </div>
      </div>
    `;

    // Support both mouse clicks and Enter key
    const card = col.querySelector(".show-card");
    card.addEventListener("click", function () {
      loadEpisodes(show);
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        loadEpisodes(show);
      }
    });

    resultsGrid.appendChild(col);
  });
}

// 2. Second API Request: Fetch episodes using the selected show's ID
async function loadEpisodes(show) {
  selectedShow = show;
  activeShowId = show.id;
  showLoading(`Loading episodes for ${show.name}...`);

  try {
    const url = `https://tvmaze.com{show.id}/episodes`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Could not load episodes");
    }

    const episodes = await response.json();

    // Prevent slow responses from overwriting a newer show click
    if (activeShowId !== show.id) return;

    clearStatus();
    allEpisodes = episodes;
    showDetails(show, episodes);
  } catch (error) {
    showError(`Could not load episodes for ${show.name}.`, function () {
      loadEpisodes(show);
    });
  }
}

// Display selected show details and populate season dropdown
function showDetails(show, episodes) {
  detailsPanel.classList.remove("d-none");
  showTitle.textContent = show.name;
  showPoster.src = show.image ? show.image.medium : FALLBACK_POSTER;
  showPoster.alt = show.name + " poster";

  const year = show.premiered ? show.premiered.substring(0, 4) : "Unknown";
  showMeta.textContent = `Premiered: ${year} | Status: ${show.status || "Unknown"}`;

  // Safely extract plain text from HTML summary
  const temp = document.createElement("div");
  temp.innerHTML = show.summary || "No description available.";
  showSummary.textContent = temp.textContent;

  if (episodes.length === 0) {
    seasonSelect.innerHTML = "<option>No episodes available</option>";
    epCount.textContent = "0";
    watchTime.textContent = "0 hrs 0 mins";
    drawChart([], 0);
    return;
  }

  // Get unique season numbers
  const seasons = [];
  episodes.forEach(function (ep) {
    if (!seasons.includes(ep.season)) {
      seasons.push(ep.season);
    }
  });

  seasonSelect.innerHTML = "";
  seasons.forEach(function (seasonNum) {
    const option = document.createElement("option");
    option.value = seasonNum;
    option.textContent = "Season " + seasonNum;
    seasonSelect.appendChild(option);
  });

  // Load Season 1 stats by default
  updateSeasonStats(seasons[0]);
  detailsPanel.scrollIntoView({ behavior: "smooth" });
}

// Update stats when user changes the season dropdown
seasonSelect.addEventListener("change", function () {
  updateSeasonStats(Number(seasonSelect.value));
});

// 3. Calculate total runtime and update watchlist + canvas
function updateSeasonStats(seasonNum) {
  const seasonEpisodes = allEpisodes.filter(function (ep) {
    return ep.season === seasonNum;
  });

  // Default to 30 mins if an episode has missing runtime
  let totalMinutes = 0;
  seasonEpisodes.forEach(function (ep) {
    totalMinutes += ep.runtime ? ep.runtime : 30;
  });

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  epCount.textContent = seasonEpisodes.length;
  watchTime.textContent = `${hours} hrs ${mins} mins`;

  // Check if season is saved in localStorage
  const itemKey = `${selectedShow.id}-S${seasonNum}`;
  const isSaved = savedSeasons.includes(itemKey);

  if (isSaved) {
    watchlistBtn.textContent = "Saved! (Click to Remove)";
    watchlistBtn.className = "btn btn-success w-100";
  } else {
    watchlistBtn.textContent = "Save Season to Watchlist";
    watchlistBtn.className = "btn btn-outline-success w-100";
  }

  watchlistBtn.onclick = function () {
    toggleSaveSeason(itemKey, seasonNum);
  };

  // Redraw Canvas chart
  drawChart(allEpisodes, seasonNum);
}

// Save or remove season in localStorage
function toggleSaveSeason(itemKey, seasonNum) {
  if (savedSeasons.includes(itemKey)) {
    savedSeasons = savedSeasons.filter((id) => id !== itemKey);
  } else {
    savedSeasons.push(itemKey);
  }
  localStorage.setItem("bingeWatchlist", JSON.stringify(savedSeasons));
  updateSavedCount();
  updateSeasonStats(seasonNum);
}

function updateSavedCount() {
  watchlistCount.textContent = "Saved seasons in watchlist: " + savedSeasons.length;
}

// 4. Draw bar chart on HTML5 Canvas + text equivalent
function drawChart(episodes, selectedSeason) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (episodes.length === 0) {
    canvasSummary.textContent = "No episode runtime data available.";
    return;
  }

  // Sum minutes per season
  const totals = {};
  episodes.forEach(function (ep) {
    if (!totals[ep.season]) {
      totals[ep.season] = 0;
    }
    totals[ep.season] += ep.runtime ? ep.runtime : 30;
  });

  const seasons = Object.keys(totals).map(Number);
  const maxMinutes = Math.max(...Object.values(totals));
  const barWidth = Math.min(40, (canvas.width - 60) / seasons.length - 10);

  seasons.forEach(function (sNum, index) {
    const mins = totals[sNum];
    const barHeight = (mins / maxMinutes) * 140;
    const x = 35 + index * (barWidth + 15);
    const y = 170 - barHeight;

    // Highlight selected season in blue, others in gray
    ctx.fillStyle = sNum === selectedSeason ? "#0d6efd" : "#adb5bd";
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = "#000";
    ctx.font = "11px Arial";
    ctx.textAlign = "center";
    ctx.fillText(mins + "m", x + barWidth / 2, y - 5);
    ctx.fillText("S" + sNum, x + barWidth / 2, 188);
  });

  const currentMins = totals[selectedSeason] || 0;
  canvasSummary.textContent = `Bar chart comparing ${seasons.length} season(s). Season ${selectedSeason} is highlighted with ${currentMins} total minutes.`;
}

// Helper functions for loading and error feedback
function showLoading(text) {
  statusBox.innerHTML = `<div class="alert alert-info">${text}</div>`;
}

function showError(text, retryFn) {
  statusBox.innerHTML = `
    <div class="alert alert-danger d-flex justify-content-between align-items-center">
      <span>${text}</span>
      <button id="retry-btn" class="btn btn-sm btn-danger">Retry</button>
    </div>
  `;
  document.getElementById("retry-btn").addEventListener("click", retryFn);
}

function clearStatus() {
  statusBox.innerHTML = "";
}

