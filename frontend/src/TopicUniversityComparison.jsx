import PropTypes from "prop-types";
import { followedTopics } from "./propTypes.js";
import { useEffect, useState } from "react";
import { shortTopicId, topicRequest } from "./topicRequest.js";
import "./TopicUniversityComparison.css";

export default function TopicUniversityComparison({
  followedTopics,
  selectedTopicId: topic,
  onSelectTopic,
}) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [pagination, setPagination] = useState(null);
  const key = `${topic}:${month}:${attempt}`;
  useEffect(() => {
    if (!month) return;
    const controller = new AbortController();
    topicRequest(`topics/${shortTopicId(topic)}/universities?${new URLSearchParams({ month })}`, {
      signal: controller.signal,
      personal: false,
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });
    return () => controller.abort();
  }, [topic, month, key]);
  const current = result?.key === key ? result : null;
  const rows = current?.data?.universities;
  const pageCount = Math.max(1, Math.ceil((rows?.length ?? 0) / 20));
  const page = pagination?.key === key ? Math.min(pagination.page, pageCount) : 1;
  const topicName = followedTopics.find((item) => item.topicId === topic)?.name;
  const highestCount = rows?.length ? Math.max(...rows.map((row) => row.papers)) : 0;
  const leaders = rows?.filter((row) => row.papers === highestCount) ?? [];
  const snapshotAvailable = Number.isFinite(Date.parse(current?.data?.calculatedAt));
  return (
    <section className="topic-university-comparison" aria-labelledby="topic-universities-heading">
      <h2 id="topic-universities-heading" tabIndex={-1}>
        4. University comparison
      </h2>
      <div className="topic-comparison-filters">
        <label>
          Primary topic
          <select
            value={topic}
            onChange={(event) => {
              onSelectTopic(event.target.value);
            }}
          >
            {followedTopics.map((item) => (
              <option value={item.topicId} key={item.topicId}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Publication month
          <input
            type="month"
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
            }}
          />
        </label>
      </div>
      <p>
        Counts include only the selected main research topic and publication month. Each paper
        counts once for each affiliated university, so a collaborative paper can count towards
        several universities. Counts show publication activity in this index, not research quality.
      </p>
      {current?.data && (
        <p className="topic-comparison-date">
          Source: <a href="https://openalex.org/">OpenAlex</a>. Comparison snapshot calculated:{" "}
          {snapshotAvailable ? (
            <time dateTime={current.data.calculatedAt}>
              {new Date(current.data.calculatedAt).toLocaleString("en-US")}
            </time>
          ) : (
            "Not available"
          )}
          . Snapshots are recalculated every seven days from stored papers. For all topics and
          months, see <a href="/rankings">Research rankings</a>.
        </p>
      )}
      {!month ? (
        <p role="status">Choose a publication month.</p>
      ) : !current ? (
        <p role="status">Loading university comparison…</p>
      ) : current.error ? (
        <p role="alert">
          {current.error}{" "}
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry comparison
          </button>
        </p>
      ) : rows?.length ? (
        <>
          <p className="topic-comparison-leaders" role="status">
            {topicName} · {month}: {leaders.map((row) => row.name).join(", ")}{" "}
            {leaders.length === 1 ? "has" : "are tied for"} the highest count, with{" "}
            {highestCount.toLocaleString("en")} {highestCount === 1 ? "paper" : "papers"}
            {leaders.length > 1 ? " each" : ""}.
          </p>
          <div className="topic-table-scroll">
            <table>
              <caption>
                {topicName} · University paper counts · {month}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Rank</th>
                  <th scope="col">University</th>
                  <th scope="col">Papers</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice((page - 1) * 20, page * 20).map((row) => (
                  <tr
                    key={row.id}
                    className={row.papers === highestCount ? "topic-leading-university" : undefined}
                  >
                    <td>{row.rank}</td>
                    <th scope="row">
                      <a
                        href={`/papers?${new URLSearchParams({ institution: row.id.split("/").at(-1), month })}`}
                      >
                        {row.name}
                      </a>
                    </th>
                    <td>{row.papers.toLocaleString("en")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="paper-pagination" aria-label="University comparison pages">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPagination({ key, page: page - 1 })}
            >
              Previous
            </button>
            <span>
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              disabled={page * 20 >= rows.length}
              onClick={() => setPagination({ key, page: page + 1 })}
            >
              Next
            </button>
          </nav>
        </>
      ) : (
        <p role="status">No university papers match this topic and month.</p>
      )}
    </section>
  );
}

TopicUniversityComparison.propTypes = {
  followedTopics: followedTopics.isRequired,
  selectedTopicId: PropTypes.string.isRequired,
  onSelectTopic: PropTypes.func.isRequired,
};
