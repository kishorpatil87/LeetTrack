/**
 * Demo Local CORS Proxy for LeetTrack
 *
 * Bridges browser requests (which LeetCode's official GraphQL endpoint blocks
 * via CORS) to https://leetcode.com/graphql using zero external dependencies.
 *
 * Run with: node cors-proxy.js
 */

const http = require("node:http");

const PORT = Number(process.env.PORT) || 3001;
const LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql";

const USER_PROFILE_QUERY = `
  query getUserProfile($username: String!) {
    allQuestionsCount {
      difficulty
      count
    }
    matchedUser(username: $username) {
      username
      submitStats: submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
          submissions
        }
        totalSubmissionNum {
          difficulty
          count
          submissions
        }
      }
    }
  }
`;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify(payload));
}

function getCountByDifficulty(list, difficulty, field = "count") {
  if (!Array.isArray(list)) return null;
  const item = list.find(
    (entry) =>
      entry &&
      typeof entry.difficulty === "string" &&
      entry.difficulty.toLowerCase() === difficulty.toLowerCase(),
  );
  return item && typeof item[field] === "number" ? item[field] : null;
}

async function fetchLeetCodeGraphQL(username) {
  const response = await fetch(LEETCODE_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Referer: "https://leetcode.com",
      "User-Agent": "LeetTrack-Demo-CORS-Proxy/1.0",
    },
    body: JSON.stringify({
      query: USER_PROFILE_QUERY,
      variables: { username },
    }),
  });

  if (response.status === 429) {
    const err = new Error("RATE_LIMIT");
    err.statusCode = 429;
    throw err;
  }

  if (!response.ok) {
    const err = new Error(`UPSTREAM_HTTP_${response.status}`);
    err.statusCode = 502;
    throw err;
  }

  const json = await response.json();

  if (
    Array.isArray(json.errors) &&
    json.errors.length > 0 &&
    !json.data?.matchedUser
  ) {
    const err = new Error("USER_NOT_FOUND");
    err.statusCode = 404;
    throw err;
  }

  const matchedUser = json?.data?.matchedUser;
  if (!matchedUser) {
    const err = new Error("USER_NOT_FOUND");
    err.statusCode = 404;
    throw err;
  }

  const allQuestions = json?.data?.allQuestionsCount;
  const acStats = matchedUser.submitStats?.acSubmissionNum;
  const totalSubmissions = matchedUser.submitStats?.totalSubmissionNum;

  return {
    username: matchedUser.username,
    totalSolved: getCountByDifficulty(acStats, "All", "count"),
    totalQuestions: getCountByDifficulty(allQuestions, "All", "count"),
    easySolved: getCountByDifficulty(acStats, "Easy", "count"),
    totalEasy: getCountByDifficulty(allQuestions, "Easy", "count"),
    mediumSolved: getCountByDifficulty(acStats, "Medium", "count"),
    totalMedium: getCountByDifficulty(allQuestions, "Medium", "count"),
    hardSolved: getCountByDifficulty(acStats, "Hard", "count"),
    totalHard: getCountByDifficulty(allQuestions, "Hard", "count"),
    totalSubmissions: Array.isArray(totalSubmissions) ? totalSubmissions : [],
  };
}

const server = http.createServer(async (req, res) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
  const pathname = reqUrl.pathname;

  if (req.method === "GET" && pathname === "/health") {
    sendJson(res, 200, { status: "ok", upstream: LEETCODE_GRAPHQL_URL });
    return;
  }

  const match = pathname.match(/^\/leetcode\/([a-zA-Z0-9_-]{1,30})$/);
  if (req.method === "GET" && match) {
    const username = decodeURIComponent(match[1]);
    try {
      const stats = await fetchLeetCodeGraphQL(username);
      sendJson(res, 200, stats);
    } catch (error) {
      const status = error.statusCode || 500;
      sendJson(res, status, {
        error: error.message || "Failed to fetch from LeetCode GraphQL.",
      });
    }
    return;
  }

  sendJson(res, 404, {
    error: "Not found. Use GET /leetcode/<username> or GET /health.",
  });
});

server.listen(PORT, () => {
  console.log(`LeetTrack Demo CORS Proxy running at http://localhost:${PORT}`);
  console.log(`Forwarding requests to ${LEETCODE_GRAPHQL_URL}`);
});
