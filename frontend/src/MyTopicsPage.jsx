import { useEffect, useRef, useState } from "react";
import { useReader } from "./ReaderContext.js";
import { topicRequest } from "./topicRequest.js";
import TopicSearch from "./TopicSearch.jsx";
import FollowedTopicEntry from "./FollowedTopicEntry.jsx";
import RecentTopicPapers from "./RecentTopicPapers.jsx";
import TopicUniversityComparison from "./TopicUniversityComparison.jsx";
import "./MyTopicsPage.css";

export default function MyTopicsPage() {
  const { user, checking, requestSignIn, sessionExpired } = useReader();
  const userId = user?.id;
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const [views, setViews] = useState({ recent: "", comparison: "" });
  const initialSection = useRef(window.location.hash.slice(1));
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    topicRequest("followed-topics", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ owner: userId, data });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setResult({ owner: userId, error: error.message });
        if (error.status === 401) sessionExpired();
      });
    return () => controller.abort();
  }, [userId, attempt, sessionExpired]);
  const current = result?.owner === userId ? result : null;
  const items = current?.data?.followedTopics;
  useEffect(() => {
    if (!items || !initialSection.current) return;
    const section = initialSection.current;
    if (
      !["followed-topics-heading", "recent-topics-heading", "topic-universities-heading"].includes(
        section,
      )
    )
      return;
    const frame = requestAnimationFrame(() => {
      const heading = document.getElementById(section);
      if (!heading) return;
      heading.focus();
      heading.scrollIntoView({ block: "start" });
      initialSection.current = "";
    });
    return () => cancelAnimationFrame(frame);
  }, [items]);
  function reload() {
    setResult(null);
    setAttempt((value) => value + 1);
  }
  function update(item, message) {
    setResult((previous) =>
      !previous?.data
        ? previous
        : {
            ...previous,
            data: {
              followedTopics: previous.data.followedTopics.some(
                (old) => old.topicId === item.topicId,
              )
                ? previous.data.followedTopics.map((old) =>
                    old.topicId === item.topicId ? item : old,
                  )
                : [item, ...previous.data.followedTopics],
            },
          },
    );
    setNotice(message);
  }
  const recentTopic = items?.some((item) => item.topicId === views.recent) ? views.recent : "";
  const comparisonTopic = items?.some((item) => item.topicId === views.comparison)
    ? views.comparison
    : (items?.[0]?.topicId ?? "");

  function selectViewTopic(section, topicId) {
    setViews((previous) => ({ ...previous, [section]: topicId }));
  }

  function openTopicView(topicId, section) {
    selectViewTopic(section, topicId);
    requestAnimationFrame(() => {
      const heading = document.getElementById(
        section === "recent" ? "recent-topics-heading" : "topic-universities-heading",
      );
      heading?.focus();
      heading?.scrollIntoView({ block: "start" });
    });
  }
  return (
    <section className="research-index my-topics-page" aria-labelledby="my-topics-heading">
      <div className="index-heading">
        <h1 id="my-topics-heading">My Topics</h1>
        <p>Follow your interests and discover recent research</p>
      </div>
      {checking ? (
        <p role="status">Checking sign-in status…</p>
      ) : !user ? (
        <>
          <p>
            Sign in to follow research topics, keep personal notes, and track recent publications.
          </p>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-controls="login-dialog"
            onClick={requestSignIn}
          >
            Sign in
          </button>
        </>
      ) : (
        <>
          <p>
            Search for a topic and select Follow. Return here to find recent publications without
            repeating your search. The feed and comparisons use each paper’s primary topic.
          </p>
          {!current && <p role="status">Loading followed topics…</p>}
          {current?.error && (
            <p role="alert">
              {current.error}{" "}
              <button type="button" onClick={reload}>
                Retry followed topics
              </button>
            </p>
          )}
          {items && (
            <>
              <nav className="topic-section-links" aria-label="My Topics sections">
                <a href="#followed-topics-heading">Followed topics</a>
                {items.length > 0 && (
                  <>
                    <a href="#recent-topics-heading">Recent papers</a>
                    <a href="#topic-universities-heading">Compare universities</a>
                  </>
                )}
              </nav>
              <TopicSearch
                followedTopics={items}
                onFollow={(item) => update(item, "Topic followed.")}
              />
              <section aria-labelledby="followed-topics-heading">
                <h2 id="followed-topics-heading" tabIndex={-1}>
                  2. Your followed topics ({items.length})
                </h2>
                {notice && <p role="status">{notice}</p>}
                {!items.length && (
                  <p role="status">
                    You are not following any topics. Search above and select Follow to get started.
                  </p>
                )}
                {items.map((item) => (
                  <FollowedTopicEntry
                    key={`${item.topicId}:${item.revision}`}
                    item={item}
                    onChange={(item) => update(item, "Followed topic updated.")}
                    onRemove={(id) => {
                      setResult((previous) => ({
                        ...previous,
                        data: {
                          followedTopics: previous.data.followedTopics.filter(
                            (item) => item.topicId !== id,
                          ),
                        },
                      }));
                      setNotice("Topic unfollowed.");
                    }}
                    onReload={reload}
                    onBrowse={openTopicView}
                  />
                ))}
              </section>
              {items.length > 0 && (
                <>
                  <RecentTopicPapers
                    key={`recent:${recentTopic}`}
                    followedTopics={items}
                    selectedTopicId={recentTopic}
                    onSelectTopic={(id) => selectViewTopic("recent", id)}
                  />
                  <TopicUniversityComparison
                    followedTopics={items}
                    selectedTopicId={comparisonTopic}
                    onSelectTopic={(id) => selectViewTopic("comparison", id)}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

MyTopicsPage.propTypes = {};
