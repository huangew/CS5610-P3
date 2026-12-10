const cached = new Map();
const pending = new Map();
const scopeKey = (country, field) => JSON.stringify([country, field]);
const storageKey = (country, field) =>
  `paperpulse.university-rankings.v2.${country || "all"}.${field || "all"}`;

function validSnapshot(data, country, field) {
  return (
    data?.scope?.country === country &&
    data.scope.field === field &&
    ["byPapers", "byCitations", "byMeanCitations"].every((key) => Array.isArray(data[key])) &&
    Number.isFinite(Date.parse(data.nextRefreshAt))
  );
}

export function readUniversityRankings(country = "", field = "") {
  const key = scopeKey(country, field);
  if (cached.has(key)) return cached.get(key);
  try {
    const data = JSON.parse(localStorage.getItem(storageKey(country, field)));
    if (validSnapshot(data, country, field)) cached.set(key, data);
  } catch {
    /* Public rankings can still load when browser storage is blocked. */
  }
  return cached.get(key) ?? null;
}

export function loadUniversityRankings(country = "", field = "") {
  const key = scopeKey(country, field);
  const saved = readUniversityRankings(country, field);
  if (saved && Date.parse(saved.nextRefreshAt) > Date.now()) return Promise.resolve(saved);
  if (!pending.has(key)) {
    const params = new URLSearchParams({
      ...(country ? { country } : {}),
      ...(field ? { field } : {}),
    });
    pending.set(
      key,
      fetch(`/api/rankings/universities${params.size ? `?${params}` : ""}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("University rankings are temporarily unavailable.");
          const data = await response.json();
          if (!validSnapshot(data, country, field))
            throw new Error("University rankings are temporarily unavailable.");
          cached.set(key, data);
          try {
            localStorage.setItem(storageKey(country, field), JSON.stringify(data));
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
