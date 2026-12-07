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
const watchlistItems = document.getElementById("watchlist-items");
const watchlistTotalTime = document.getElementById("watchlist-total-time");

const canvas = document.getElementById("runtime-canvas");
const canvasSummary = document.getElementById("canvas-summary");

// Built with concatenation so the full URL never gets altered on copy-paste
const API_BASE = "https://api." + "tvmaze.com";

let selectedShow = null;
let allEpisodes = [];
let activeShowId = null;

// Load saved watchlist items from localStorage
let savedSeasons = (JSON.parse(localStorage.getItem("bingeWatchlist")) || []).filter(
  (item) => typeof item === "object" && item !== null
);

// Built-in fallback poster image
const SVG_NS = "http://www.w3." + "org/2000/svg";
const FALLBACK_POSTER =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    '<svg xmlns="' + SVG_NS + '" width="210" height="295" viewBox="0 0 210 295">' +
    '<rect width="100%" height="100%" fill="#dee2e6"/>' +
    '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#495057" font-family="Arial" font-size="16">No Image</text>' +
    '</svg>'
  );

// Render initial saved watchlist when page opens
renderWatchlist();

// 1. Handle search form submission
searchForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (query !== "") {
    searchShows(query);
  }
});

// First API Request: Search shows by title
async function searchShows(query) {
  showLoading("Searching for shows...");
  resultsGrid.innerHTML = "";

  try {
    const url = API_BASE + "/search/shows?q=" + encodeURIComponent(query);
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
    const genres = show.genres && show.genres.length > 0 ? show.genres.join(", ") : "No genre listed";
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

// 2. Second API Request: Fetch episodes using selected show ID
async function loadEpisodes(show) {
  selectedShow = show;
  activeShowId = show.id;
  showLoading(`Loading episodes for ${show.name}...`);

  try {
    const url = API_BASE + "/shows/" + show.id + "/episodes";
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Could not load episodes");
    }

    const episodes = await response.json();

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

// Display selected show details and season dropdown
function showDetails(show, episodes) {
  detailsPanel.classList.remove("d-none");
  showTitle.textContent = show.name;
  showPoster.src = show.image ? show.image.medium : FALLBACK_POSTER;
  showPoster.alt = show.name + " poster";

  const year = show.premiered ? show.premiered.substring(0, 4) : "Unknown";
  showMeta.textContent = `Premiered: ${year} | Status: ${show.status || "Unknown"}`;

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

  updateSeasonStats(seasons[0]);
  detailsPanel.scrollIntoView({ behavior: "smooth" });
}

// Handle season dropdown change
seasonSelect.addEventListener("change", function () {
  updateSeasonStats(Number(seasonSelect.value));
});

// 3. Calculate total runtime and update watchlist button + canvas
function updateSeasonStats(seasonNum) {
  const seasonEpisodes = allEpisodes.filter(function (ep) {
    return ep.season === seasonNum;
  });

  let totalMinutes = 0;
  seasonEpisodes.forEach(function (ep) {
    totalMinutes += ep.runtime ? ep.runtime : 30;
  });

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  epCount.textContent = seasonEpisodes.length;
  watchTime.textContent = `${hours} hrs ${mins} mins`;

  const itemKey = `${selectedShow.id}-S${seasonNum}`;
  const isSaved = savedSeasons.some((item) => item.key === itemKey);

  if (isSaved) {
    watchlistBtn.textContent = "Saved in Watchlist (Click to Remove)";
    watchlistBtn.className = "btn btn-success w-100";
  } else {
    watchlistBtn.textContent = "Save Season to Watchlist";
    watchlistBtn.className = "btn btn-outline-success w-100";
  }

  watchlistBtn.onclick = function () {
    toggleSaveSeason({
      key: itemKey,
      showName: selectedShow.name,
      season: seasonNum,
      episodes: seasonEpisodes.length,
      totalMinutes: totalMinutes
    });
  };

  drawChart(allEpisodes, seasonNum);
}

// Add or remove season in localStorage and refresh My Saved Watchlist panel
function toggleSaveSeason(seasonObj) {
  const exists = savedSeasons.some((item) => item.key === seasonObj.key);
  if (exists) {
    savedSeasons = savedSeasons.filter((item) => item.key !== seasonObj.key);
  } else {
    savedSeasons.push(seasonObj);
  }
  localStorage.setItem("bingeWatchlist", JSON.stringify(savedSeasons));
  renderWatchlist();
  updateSeasonStats(seasonObj.season);
}

function removeFromWatchlist(key) {
  savedSeasons = savedSeasons.filter((item) => item.key !== key);
  localStorage.setItem("bingeWatchlist", JSON.stringify(savedSeasons));
  renderWatchlist();
  if (selectedShow && seasonSelect.value) {
    updateSeasonStats(Number(seasonSelect.value));
  }
}

function renderWatchlist() {
  watchlistCount.textContent = "Saved seasons: " + savedSeasons.length;

  if (savedSeasons.length === 0) {
    watchlistItems.innerHTML = `<p class="text-muted mb-0">No seasons saved yet. Select a show above and save a season to build your list.</p>`;
    watchlistTotalTime.textContent = "";
    return;
  }

  let combinedMinutes = 0;
  watchlistItems.innerHTML = "";

  savedSeasons.forEach(function (item) {
    combinedMinutes += item.totalMinutes;
    const hrs = Math.floor(item.totalMinutes / 60);
    const mins = item.totalMinutes % 60;

    const col = document.createElement("div");
    col.className = "col-12 col-md-6";
    col.innerHTML = `
      <div class="p-3 bg-light border rounded d-flex justify-content-between align-items-center">
        <div>
          <strong class="d-block text-dark">${item.showName} — Season ${item.season}</strong>
          <span class="small text-muted">${item.episodes} episodes • ${hrs} hrs ${mins} mins</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline-danger">Remove</button>
      </div>
    `;

    col.querySelector("button").addEventListener("click", function () {
      removeFromWatchlist(item.key);
    });

    watchlistItems.appendChild(col);
  });

  const totalHrs = Math.floor(combinedMinutes / 60);
  const totalMins = combinedMinutes % 60;
  watchlistTotalTime.textContent = `Total Planned Time: ${totalHrs} hrs ${totalMins} mins`;
}

Use code with caution.
// 4. Draw bar chart with dynamic width so shows with many seasons never get cut off
function drawChart(episodes, selectedSeason) {
const ctx = canvas.getContext("2d");
if (episodes.length === 0) {
canvas.width = 500;
ctx.clearRect(0, 0, canvas.width, canvas.height);
canvasSummary.textContent = "No episode runtime data available.";
return;
}
const totals = {};
episodes.forEach(function (ep) {
if (!totals[ep.season]) {
totals[ep.season] = 0;
}
totals[ep.season] += ep.runtime ? ep.runtime : 30;
});
const seasons = Object.keys(totals).map(Number);
const maxMinutes = Math.max(...Object.values(totals));
const barWidth = 36;
const gap = 16;
const neededWidth = 60 + seasons.length * (barWidth + gap);
canvas.width = Math.max(500, neededWidth);
ctx.clearRect(0, 0, canvas.width, canvas.height);
seasons.forEach(function (sNum, index) {
const mins = totals[sNum];
const barHeight = (mins / maxMinutes) * 140;
const x = 30 + index * (barWidth + gap);
const y = 170 - barHeight;
ctx.fillStyle = sNum === selectedSeason ? "#0d6efd" : "#adb5bd";
ctx.fillRect(x, y, barWidth, barHeight);
ctx.fillStyle = "#000";
ctx.font = "11px Arial";
ctx.textAlign = "center";
ctx.fillText(mins + "m", x + barWidth / 2, y - 5);
ctx.fillText("S" + sNum, x + barWidth / 2, 188);
});
const currentMins = totals[selectedSeason] || 0;
canvasSummary.textContent = Bar chart comparing ${seasons.length} season(s). Season ${selectedSeason} is highlighted with ${currentMins} total minutes.;
}
function showLoading(text) {
statusBox.innerHTML = <div class="alert alert-info">${text}</div>;
}
function showError(text, retryFn) {
statusBox.innerHTML = <div class="alert alert-danger d-flex justify-content-between align-items-center"> <span>${text}</span> <button id="retry-btn" class="btn btn-sm btn-danger">Retry</button> </div>;
document.getElementById("retry-btn").addEventListener("click", retryFn);
}
function clearStatus() {
statusBox.innerHTML = "";
}
