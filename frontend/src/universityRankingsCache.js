const cached = new Map();
const pending = new Map();
const scopeKey = (country) => country || "all";
const storageKey = (country) => `paperpulse.university-rankings.v1.${scopeKey(country)}`;

function validSnapshot(data, country) {
  return (
    data?.scope?.country === country &&
    ["byPapers", "byCitations", "byMeanCitations"].every((key) => Array.isArray(data[key])) &&
    Number.isFinite(Date.parse(data.nextRefreshAt))
  );
}

export function readUniversityRankings(country = "") {
  const key = scopeKey(country);
  if (cached.has(key)) return cached.get(key);
  try {
    const data = JSON.parse(localStorage.getItem(storageKey(country)));
    if (validSnapshot(data, country)) cached.set(key, data);
  } catch {
    /* Public rankings can still load when browser storage is blocked. */
  }
  return cached.get(key) ?? null;
}

export function loadUniversityRankings(country = "") {
  const key = scopeKey(country);
  const saved = readUniversityRankings(country);
  if (saved && Date.parse(saved.nextRefreshAt) > Date.now()) return Promise.resolve(saved);
  if (!pending.has(key)) {
    const params = new URLSearchParams(country ? { country } : {});
    pending.set(
      key,
      fetch(`/api/rankings/universities${params.size ? `?${params}` : ""}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("University rankings are temporarily unavailable.");
          const data = await response.json();
          if (!validSnapshot(data, country))
            throw new Error("University rankings are temporarily unavailable.");
          cached.set(key, data);
          try {
            localStorage.setItem(storageKey(country), JSON.stringify(data));
          } catch {
            /* Retain the snapshot in memory. */
          }
          return data;
        })
        .finally(() => pending.delete(key)),
    );
  }
  return pending.get(key);
}
