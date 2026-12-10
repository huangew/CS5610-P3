import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";
import UniversityFilter from "./UniversityFilter.jsx";
import "./UniversityRankingComparison.css";

const format = (value) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

async function comparisonRequest(path, signal) {
  const response = await fetch(`/api/rankings/universities/${path}`, { signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error ?? "Could not load university data. Please try again.");
  return data;
}

export default function UniversityRankingComparison({ country, field, scopeLabel }) {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const comparison = useRef(null);
  const scopeParams = new URLSearchParams({
    ...(country ? { country } : {}),
    ...(field ? { field } : {}),
  });
  const duplicate = left && left === right;
  const nameCounts = new Map();
  for (const item of catalog?.universities ?? []) {
    const key = `${item.name}:${item.country}`;
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  const choices = (catalog?.universities ?? []).map((item) => ({
    ...item,
    name:
      nameCounts.get(`${item.name}:${item.country}`) > 1
        ? `${item.name} · ${item.id.split("/").at(-1)}`
        : item.name,
  }));

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({
      ...(country ? { country } : {}),
      ...(field ? { field } : {}),
    });
    setCatalog(null);
    setCatalogError("");
    comparisonRequest(`catalog?${params}`, controller.signal)
      .then((data) => {
        if (
          data.scope?.country !== country ||
          data.scope?.field !== field ||
          !Array.isArray(data.universities)
        )
          throw new Error("Could not load universities for this scope. Please try again.");
        if (!controller.signal.aborted) setCatalog(data);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setCatalogError(requestError.message);
      });
    return () => controller.abort();
  }, [open, country, field, attempt]);

  useEffect(() => () => comparison.current?.abort(), []);

  function choose(side, id) {
    if (side === "left") setLeft(id);
    else setRight(id);
    setResult(null);
    setError("");
  }

  async function compare(event) {
    event.preventDefault();
    if (!left || !right || duplicate || pending) return;
    const controller = new AbortController();
    comparison.current?.abort();
    comparison.current = controller;
    setPending(true);
    setError("");
    setResult(null);
    const params = new URLSearchParams(scopeParams);
    params.set("left", left.split("/").at(-1));
    params.set("right", right.split("/").at(-1));
    try {
      const data = await comparisonRequest(`compare?${params}`, controller.signal);
      if (
        data.scope?.country !== country ||
        data.scope?.field !== field ||
        data.universities?.length !== 2 ||
        data.universities[0].id !== left ||
        data.universities[1].id !== right
      )
        throw new Error("The comparison did not match your selection. Please try again.");
      if (!controller.signal.aborted) setResult(data);
    } catch (requestError) {
      if (!controller.signal.aborted) setError(requestError.message);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <details
      className="university-ranking-comparison"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Compare two universities</summary>
      <p>
        Compare paper counts, total citations and mean citations within{" "}
        <strong>{scopeLabel}</strong>. Changing a filter clears the comparison.
      </p>
      {catalogError ? (
        <p role="alert">
          {catalogError}{" "}
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry university list
          </button>
        </p>
      ) : !catalog ? (
        <p role="status">Loading universities…</p>
      ) : !catalog.universities.length ? (
        <p role="status">No universities match this country and research field.</p>
      ) : (
        <form onSubmit={compare} aria-label="Compare university research activity">
          <p id="university-comparison-hint">
            Choose one university in each box. The list includes all matching universities,
            including those outside the top 100.
          </p>
          <div className="university-ranking-pickers">
            <fieldset disabled={pending}>
              <legend>University A</legend>
              <UniversityFilter
                universities={choices}
                value={left}
                onChange={(id) => choose("left", id)}
                failed={false}
              />
            </fieldset>
            <fieldset disabled={pending}>
              <legend>University B</legend>
              <UniversityFilter
                universities={choices}
                value={right}
                onChange={(id) => choose("right", id)}
                failed={false}
              />
            </fieldset>
          </div>
          {duplicate && <p role="alert">Choose two different universities.</p>}
          <div className="university-comparison-actions">
            <button
              type="submit"
              disabled={pending || !left || !right || Boolean(duplicate)}
              aria-describedby="university-comparison-hint"
            >
              {pending ? "Comparing…" : "Compare"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setLeft("");
                setRight("");
                setResult(null);
                setError("");
              }}
            >
              Clear comparison
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p role="status">
            Comparison loaded for {result.universities[0].name} and {result.universities[1].name}.
          </p>
          <div
            className="university-comparison-scroll"
            role="region"
            tabIndex={0}
            aria-label="University comparison results"
          >
            <table className="university-ranking-comparison-table">
              <caption>{scopeLabel} · 2026 publication activity</caption>
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  {result.universities.map((row) => (
                    <th scope="col" key={row.id}>
                      {row.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Paper count</th>
                  {result.universities.map((row) => (
                    <td key={row.id}>{format(row.papers)}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Total recorded citations</th>
                  {result.universities.map((row) => (
                    <td key={row.id}>
                      {row.citationKnown ? format(row.citations) : "Unavailable"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Mean citations per paper</th>
                  {result.universities.map((row) => (
                    <td key={row.id}>
                      {row.meanCitations === null ? "Unavailable" : format(row.meanCitations)}
                      <small>{format(row.citationKnown)} papers with citation data</small>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Mean citations use papers with recorded citation counts. A collaborative paper can count
            for both universities; these counts do not establish research quality.
          </p>
          {Number.isFinite(Date.parse(result.calculatedAt)) && (
            <p>
              Both columns use the same snapshot, calculated{" "}
              <time dateTime={result.calculatedAt}>
                {new Date(result.calculatedAt).toLocaleString("en-US")}
              </time>
              .
            </p>
          )}
        </>
      )}
    </details>
  );
}

UniversityRankingComparison.propTypes = {
  country: PropTypes.string.isRequired,
  field: PropTypes.string.isRequired,
  scopeLabel: PropTypes.string.isRequired,
};
