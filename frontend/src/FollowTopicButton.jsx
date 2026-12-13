import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { useReader } from "./ReaderContext.js";
import { shortTopicId, topicRequest } from "./topicRequest.js";
import styles from "./FollowTopicButton.module.css";

export default function FollowTopicButton({ topic }) {
  const { user, checking, requestSignIn } = useReader();
  if (user) return <ReaderFollowButton key={user.id} topic={topic} />;
  return (
    <div className={styles.actions}>
      <button type="button" disabled={checking} onClick={requestSignIn}>
        Follow {topic.name}
      </button>
    </div>
  );
}

function ReaderFollowButton({ topic }) {
  const { sessionExpired } = useReader();
  const [status, setStatus] = useState("checking");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    topicRequest(`followed-topics/${shortTopicId(topic.id)}/status`, { signal: controller.signal })
      .then(({ followed }) => {
        if (!controller.signal.aborted) setStatus(followed ? "followed" : "available");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err.status === 401) return sessionExpired();
        setStatus("failed");
        setError("Could not check whether you follow this topic.");
      });
    return () => controller.abort();
  }, [topic.id, attempt, sessionExpired]);

  async function follow() {
    setError("");
    if (status === "failed") {
      setStatus("checking");
      setAttempt((value) => value + 1);
      return;
    }
    setStatus("saving");
    try {
      await topicRequest("followed-topics", { method: "POST", body: { topicId: topic.id } });
      setStatus("followed");
    } catch (err) {
      setStatus("available");
      setError(err.message);
      if (err.status === 401) sessionExpired();
    }
  }
  const labels = {
    checking: "Checking follow status…",
    failed: "Retry follow status",
    available: `Follow ${topic.name}`,
    saving: "Following…",
    followed: "Following",
  };
  return (
    <div className={styles.actions}>
      <button
        type="button"
        disabled={status !== "available" && status !== "failed"}
        onClick={follow}
      >
        {labels[status]}
      </button>
      {status === "followed" && (
        <span role="status">
          Topic saved. <a href="/my-topics">View My Topics</a>.
        </span>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}

FollowTopicButton.propTypes = {
  topic: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
  }).isRequired,
};

ReaderFollowButton.propTypes = FollowTopicButton.propTypes;
