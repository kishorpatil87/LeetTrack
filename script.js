/* ==========================================================================
   LeetTrack - Vanilla JavaScript Application Logic
   ========================================================================== */

const API_BASE_URL = "http://localhost:3001/leetcode";
const STORAGE_KEYS = {
  LAST_USER: "leettrack_last_user",
  HISTORY: "leettrack_daily_history",
};

// DOM Elements
const searchForm = document.getElementById("search-form");
const userInput = document.getElementById("user-input");
const searchBtn = document.getElementById("search-btn");
const loadingIndicator = document.getElementById("loading-indicator");
const feedbackMessage = document.getElementById("feedback-message");
const statsContainer = document.getElementById("stats-container");

// Progress circle elements
const easyCircle = document.getElementById("easy-circle");
const mediumCircle = document.getElementById("medium-circle");
const hardCircle = document.getElementById("hard-circle");
const easyLabel = document.getElementById("easy-label");
const mediumLabel = document.getElementById("medium-label");
const hardLabel = document.getElementById("hard-label");

// Cards grid container
const statsCardsContainer = document.getElementById("stats-cards");

// Prevent overlapping API requests
let isFetching = false;

/**
 * Validates the entered LeetCode username.
 * Returns a trimmed username if valid, or null after showing an inline error.
 */
function validateUsername(username) {
  const trimmed = username.trim();

  if (trimmed === "") {
    showError("Please enter a LeetCode username.");
    return null;
  }

  // LeetCode usernames contain letters, numbers, underscores, or hyphens (1-30 chars)
  const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;
  if (!usernamePattern.test(trimmed)) {
    showError(
      "Invalid username format. Use 1–30 characters with letters, numbers, underscores, or hyphens only.",
    );
    return null;
  }

  return trimmed;
}

/**
 * Toggles loading UI state and disables the Search button to prevent duplicate calls.
 */
function showLoading(isLoading) {
  isFetching = isLoading;
  searchBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "Searching..." : "Search";
  loadingIndicator.classList.toggle("hidden", !isLoading);

  if (isLoading) {
    // Hide previous user results immediately so stale stats never appear on error
    statsContainer.classList.add("hidden");
  }
}

/**
 * Displays a user-friendly error message inside the dashboard and hides stale results.
 */
function showError(message) {
  feedbackMessage.textContent = message;
  feedbackMessage.classList.remove("hidden");
  statsContainer.classList.add("hidden");
}

/**
 * Clears any visible error banner.
 */
function clearError() {
  feedbackMessage.textContent = "";
  feedbackMessage.classList.add("hidden");
}

/**
 * Safely extracts submission count for a specific difficulty from API submission arrays.
 * Returns null if the field is unavailable or non-numeric.
 */
function extractSubmissionCount(submissionsArray, difficulty) {
  if (!Array.isArray(submissionsArray)) {
    return null;
  }

  const entry = submissionsArray.find(
    (item) =>
      item &&
      typeof item.difficulty === "string" &&
      item.difficulty.toLowerCase() === difficulty.toLowerCase(),
  );

  if (
    !entry ||
    typeof entry.submissions !== "number" ||
    Number.isNaN(entry.submissions)
  ) {
    return null;
  }

  return entry.submissions;
}

/**
 * Validates that the API payload belongs to an existing user and contains core metrics.
 */
function validateApiResponse(data) {
  if (!data || typeof data !== "object") {
    throw new Error("INVALID_RESPONSE");
  }

  // GraphQL-backed proxies return errors[] and matchedUser: null for non-existent users
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    const firstMsg = String(data.errors[0]?.message || "").toLowerCase();
    if (
      firstMsg.includes("does not exist") ||
      data.data?.matchedUser === null
    ) {
      throw new Error("USER_NOT_FOUND");
    }
    throw new Error("API_ERROR");
  }

  if (
    typeof data.totalSolved !== "number" ||
    typeof data.easySolved !== "number" ||
    typeof data.mediumSolved !== "number" ||
    typeof data.hardSolved !== "number"
  ) {
    throw new Error("MISSING_FIELDS");
  }
}

/**
 * Fetches public LeetCode statistics for a given username using the Fetch API.
 * Keeps API logic isolated from DOM rendering.
 */
async function fetchUserDetails(username) {
  const url = `${API_BASE_URL}/${encodeURIComponent(username)}`;

  showLoading(true);
  clearError();

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 404) {
      throw new Error("USER_NOT_FOUND");
    }
    if (response.status === 429) {
      throw new Error("RATE_LIMIT");
    }
    if (response.status >= 500) {
      throw new Error("SERVER_ERROR");
    }
    if (!response.ok) {
      throw new Error("HTTP_ERROR");
    }

    const parsedData = await response.json();
    validateApiResponse(parsedData);

    // Persist last valid user and daily progress snapshot
    localStorage.setItem(STORAGE_KEYS.LAST_USER, username);
    saveProgressHistory(username, parsedData);

    displayUserStats(parsedData);
  } catch (error) {
    handleFetchError(error);
  } finally {
    showLoading(false);
  }
}

/**
 * Maps caught errors into clear, actionable user-facing messages.
 */
function handleFetchError(error) {
  const code = error?.message || "";

  if (code === "USER_NOT_FOUND") {
    showError(
      "Username not found on LeetCode. Please double-check the spelling.",
    );
    return;
  }
  if (code === "RATE_LIMIT") {
    showError("API rate limit reached. Please wait a moment and try again.");
    return;
  }
  if (code === "SERVER_ERROR") {
    showError(
      "The LeetCode statistics service is temporarily unavailable. Please try again shortly.",
    );
    return;
  }
  if (code === "MISSING_FIELDS" || code === "INVALID_RESPONSE") {
    showError("Received an unexpected or incomplete response from the API.");
    return;
  }

  // TypeError from fetch usually indicates offline network or the local CORS proxy isn't running
  if (error instanceof TypeError) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      showError(
        "You appear to be offline. Check your internet connection and try again.",
      );
    } else {
      showError(
        "Cannot reach the demo CORS proxy at http://localhost:3001. Start it with: node cors-proxy.js",
      );
    }
    return;
  }

  showError(
    "Something went wrong while fetching profile data. Please try again.",
  );
}

/**
 * Smoothly animates a circular progress indicator from 0% to its calculated percentage.
 */
function updateProgress(solved, total, labelElement, circleElement) {
  const hasValidNumbers =
    typeof solved === "number" &&
    typeof total === "number" &&
    !Number.isNaN(solved) &&
    !Number.isNaN(total);

  if (!hasValidNumbers) {
    labelElement.textContent = "Unavailable";
    circleElement.style.setProperty("--progress-degree", "0deg");
    circleElement.setAttribute("aria-valuenow", "0");
    return;
  }

  labelElement.textContent = `${solved}/${total}`;

  // Handle zero or invalid totals safely
  const rawPercentage = total > 0 ? (solved / total) * 100 : 0;
  const clampedPercentage = Math.max(0, Math.min(100, rawPercentage));
  const targetDegrees = (clampedPercentage / 100) * 360;

  circleElement.setAttribute("aria-valuenow", clampedPercentage.toFixed(1));

  // Cancel any in-flight animation frame stored on the element
  if (circleElement._animationFrameId) {
    cancelAnimationFrame(circleElement._animationFrameId);
  }

  const durationMs = 650;
  const startTime = performance.now();

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progressRatio = Math.min(elapsed / durationMs, 1);
    // Ease-out cubic for smooth deceleration
    const eased = 1 - Math.pow(1 - progressRatio, 3);
    const currentDegrees = eased * targetDegrees;

    circleElement.style.setProperty(
      "--progress-degree",
      `${currentDegrees.toFixed(2)}deg`,
    );

    if (progressRatio < 1) {
      circleElement._animationFrameId = requestAnimationFrame(step);
    } else {
      circleElement._animationFrameId = null;
    }
  }

  circleElement.style.setProperty("--progress-degree", "0deg");
  circleElement._animationFrameId = requestAnimationFrame(step);
}

/**
 * Builds and renders the 4 orange statistics cards using real submission counts.
 */
function createStatsCards(data) {
  const submissionSource =
    data.totalSubmissions || data.matchedUserStats?.totalSubmissionNum;

  const overallSubmissions = extractSubmissionCount(submissionSource, "All");
  const easySubmissions = extractSubmissionCount(submissionSource, "Easy");
  const mediumSubmissions = extractSubmissionCount(submissionSource, "Medium");
  const hardSubmissions = extractSubmissionCount(submissionSource, "Hard");

  const cardsData = [
    {
      label: "Overall Submissions",
      value:
        overallSubmissions !== null
          ? overallSubmissions.toLocaleString()
          : "Unavailable",
    },
    {
      label: "Overall Easy Submissions",
      value:
        easySubmissions !== null
          ? easySubmissions.toLocaleString()
          : "Unavailable",
    },
    {
      label: "Overall Medium Submissions",
      value:
        mediumSubmissions !== null
          ? mediumSubmissions.toLocaleString()
          : "Unavailable",
    },
    {
      label: "Overall Hard Submissions",
      value:
        hardSubmissions !== null
          ? hardSubmissions.toLocaleString()
          : "Unavailable",
    },
  ];

  statsCardsContainer.innerHTML = "";

  cardsData.forEach((card) => {
    const cardElement = document.createElement("article");
    cardElement.className = "stat-card";

    const titleEl = document.createElement("h2");
    titleEl.className = "stat-card-title";
    titleEl.textContent = card.label;

    const valueEl = document.createElement("p");
    valueEl.className = "stat-card-value";
    valueEl.textContent = card.value;

    cardElement.append(titleEl, valueEl);
    statsCardsContainer.appendChild(cardElement);
  });
}

/**
 * Returns today's local date string in YYYY-MM-DD format.
 */
function getLocalDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Saves daily solved-problem snapshots per username in localStorage
 * and returns the delta compared to the previous recorded day (if available).
 */
function saveProgressHistory(username, data) {
  const normalizedUser = username.toLowerCase();
  const todayKey = getLocalDateKey();

  let historyStore = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
    if (raw) {
      historyStore = JSON.parse(raw) || {};
    }
  } catch {
    historyStore = {};
  }

  const userHistory =
    historyStore[normalizedUser] &&
    typeof historyStore[normalizedUser] === "object"
      ? historyStore[normalizedUser]
      : {};

  // Find the most recent snapshot date strictly before today
  const previousDates = Object.keys(userHistory)
    .filter((dateKey) => dateKey < todayKey)
    .sort();

  let progressDiff = null;
  if (previousDates.length > 0) {
    const lastDate = previousDates[previousDates.length - 1];
    const previousSnapshot = userHistory[lastDate];
    if (previousSnapshot && typeof previousSnapshot.totalSolved === "number") {
      progressDiff = {
        previousDate: lastDate,
        deltaTotal: data.totalSolved - previousSnapshot.totalSolved,
      };
    }
  }

  // Save or update today's snapshot
  userHistory[todayKey] = {
    totalSolved: data.totalSolved,
    easySolved: data.easySolved,
    mediumSolved: data.mediumSolved,
    hardSolved: data.hardSolved,
  };

  historyStore[normalizedUser] = userHistory;

  try {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(historyStore));
  } catch {
    // Ignore storage quota errors gracefully
  }

  return progressDiff;
}

/**
 * Renders all validated user statistics into the dashboard UI.
 */
function displayUserStats(data) {
  // Reveal container before running animation frames
  statsContainer.classList.remove("hidden");

  // Circular difficulty progress indicators
  updateProgress(data.easySolved, data.totalEasy, easyLabel, easyCircle);
  updateProgress(
    data.mediumSolved,
    data.totalMedium,
    mediumLabel,
    mediumCircle,
  );
  updateProgress(data.hardSolved, data.totalHard, hardLabel, hardCircle);

  // 2x2 Statistics cards
  createStatsCards(data);
}

/**
 * Loads the last successfully searched username from localStorage on page startup.
 */
function loadLastUser() {
  try {
    const lastUser = localStorage.getItem(STORAGE_KEYS.LAST_USER);
    if (lastUser && lastUser.trim() !== "") {
      userInput.value = lastUser;
      const validUser = validateUsername(lastUser);
      if (validUser) {
        fetchUserDetails(validUser);
      }
    }
  } catch {
    // Ignore localStorage access restrictions gracefully
  }
}

// Form submission handles both Search button click and Enter key
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (isFetching) {
    return;
  }

  clearError();
  const validUsername = validateUsername(userInput.value);
  if (validUsername) {
    fetchUserDetails(validUsername);
  }
});

// Initialize on DOM ready
document.addEventListener("DOMContentLoaded", () => {
  loadLastUser();
});
