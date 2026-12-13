import PropTypes from "prop-types";
import { useState } from "react";
import { useReader } from "./ReaderContext.js";
import { topicRequest } from "./topicRequest.js";
import styles from "./FollowTopicButton.module.css";

export default function FollowTopicButton({ topic }) {
  const { user, checking, requestSignIn, sessionExpired } = useReader();
  const [pending, setPending] = useState(false);
  const [owner, setOwner] = useState(null);
  const [error, setError] = useState("");
  async function follow() {
    if (!user) {
      requestSignIn();
      return;
    }
    setPending(true);
    setError("");
    try {
      await topicRequest("followed-topics", { method: "POST", body: { topicId: topic.id } });
      setOwner(user.id);
    } catch (err) {
      setError(err.message);
      if (err.status === 401) sessionExpired();
    } finally {
      setPending(false);
    }
  }
  const followed = Boolean(user && owner === user.id);
  return (
    <div className={styles.actions}>
      <button type="button" disabled={checking || pending || followed} onClick={follow}>
        {pending ? "Following…" : followed ? "Following" : `Follow ${topic.name}`}
      </button>
      {followed && (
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
