import React, { useState } from "react";
import { REACTION_CONFIG } from "./ReactionBadge";
import ReactionsListModal from "./ReactionsListModal";
import {
  normalizeReactions,
  getTotalReactionsCount,
} from "../utils/reactionUtils";
import { useGetPostReactionsQuery } from "@/store/api/social/postsApi";

const REACTION_KEYS = ["like", "love", "haha"];

/**
 * PostDto serializes ReactionType as a string enum ("Like"/"Love"/"Haha"),
 * but numeric values (1/2/3) are supported as a fallback. 0 is treated as
 * Like for zero-based payloads.
 */
const normalizeReactionKey = (type) => {
  if (typeof type === "number") {
    if (type === 0 || type === 1) return "like";
    if (type === 2) return "love";
    if (type === 3) return "haha";
    return null;
  }
  const raw = String(type ?? "").trim().toLowerCase();
  if (!raw) return null;
  if (raw === "0" || raw === "1" || raw === "like") return "like";
  if (raw === "2" || raw === "love") return "love";
  if (raw === "3" || raw === "haha") return "haha";
  return null;
};

const ReactionStackedBadges = ({
  postId,
  reactions: propReactions,
  topReactionTypes = [],
  totalReactions = 0,
  className = "",
}) => {
  const [modalOpen, setModalOpen] = useState(false);

  // The full reactor list is only needed inside the modal. Keeping this query
  // skipped while the modal is closed avoids an N+1 HTTP storm on feed scroll.
  const { data: fetchedReactions } = useGetPostReactionsQuery(postId, {
    skip: !modalOpen || !postId || Boolean(propReactions),
  });

  const normalized = normalizeReactions(propReactions || fetchedReactions);
  const total = getTotalReactionsCount(normalized, totalReactions);

  // Prefer the full reaction buckets when available (detail payload).
  let activeKeys = REACTION_KEYS.filter(
    (key) => normalized[key] && normalized[key].length > 0,
  );

  // Feed cards only carry `topReactionTypes`; derive badges from it without
  // issuing per-card /reactions requests.
  if (activeKeys.length === 0 && Array.isArray(topReactionTypes)) {
    activeKeys = [
      ...new Set(topReactionTypes.map(normalizeReactionKey).filter(Boolean)),
    ];
  }

  // If the backend reported reactions but no type breakdown, show a Like badge.
  if (activeKeys.length === 0 && total > 0) {
    activeKeys = ["like"];
  }

  // If no reactions at all, don't display badges
  if (activeKeys.length === 0) {
    return null;
  }

  const handleOpenModal = () => {
    setModalOpen(true);
  };

  return (
    <>
      <div className={`relative flex items-center ${className}`}>
        <div
          className="relative inline-flex items-center cursor-pointer touch-manipulation before:absolute before:top-1/2 before:-translate-y-1/2 before:left-1/2 before:-translate-x-1/2 before:min-w-[48px] before:min-h-[48px] before:w-full before:h-full before:content-['']"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              handleOpenModal();
            }
          }}
          aria-label="View reactions"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenModal();
          }}
        >
          {activeKeys.map((key) => {
            const BadgeComp = REACTION_CONFIG[key]?.badge;
            if (!BadgeComp) return null;

            return (
              <div key={key} className="shrink-0">
                <BadgeComp size={20} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Facebook-style Reactions Modal */}
      <ReactionsListModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTab="all"
        normalizedReactions={normalized}
        totalReactions={total}
      />
    </>
  );
};

export default ReactionStackedBadges;
