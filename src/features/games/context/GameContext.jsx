import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { useGameSignaling } from "../hooks/useGameSignaling";
import { useDrawGuessGame } from "../hooks/useDrawGuessGame";
import { useAuth } from "@/features/auth";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  useLocalParticipant,
  useParticipants,
} from "@livekit/components-react";
import { toast } from "react-hot-toast";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useGetRoomStateQuery } from "@/store/api/roomsApi";

const GameContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components -- helper co-located with the game provider
export const isObserverParticipant = (participant) => {
  if (!participant) return false;
  if (participant.metadata) {
    try {
      const meta = JSON.parse(participant.metadata);
      if (
        meta.isObserver === true ||
        meta.role === "Observer" ||
        meta.role === "spectator" ||
        meta.isSpectator === true
      ) {
        return true;
      }
    } catch {
      // Ignore parse error
    }
  }
  return false;
};

// RC-09: canonical positive-integer room id shared by the game hub and the
// room-state query. Returns null for non-numeric ("class-42") inputs.
const normalizeRoomId = (value) => {
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : null;
};

const initialPictureItState = {
  describerId: null,
  describerOrder: [],
  imageUrl: null,
  imageUrlFull: null,
  imageBlurred: true,
  category: null,
  forbiddenWords: [],
  tags: [],
  describeStarted: false,
  ratingOpen: false,
  ratingCountdownSec: 0,
  myRatingSubmitted: false,
  flagCount: 0,
  raterCount: 0,
  badges: {},
  winnerIds: [],
  leaderboard: [],
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error("useGame must be used within a GameProvider");
  }
  return context;
};

export const GameProvider = ({ children, roomLanguage = "en" }) => {
  const { user } = useAuth();
  const { id: roomId } = useParams();
  const { t } = useLanguage();

  // GameHub expects the numeric cath-api room id. Class rooms use
  // "class-{id}" in the URL, so prefer the apiRoomId carried by videoCall.
  const reduxApiRoomId = useSelector(
    (state) => state.videoCall?.callInfo?.apiRoomId,
  );
  const apiRoomId = normalizeRoomId(reduxApiRoomId);
  const gameRoomId = apiRoomId ?? normalizeRoomId(roomId);

  const { localParticipant } = useLocalParticipant();
  const participants = useParticipants();

  const localParticipantIdentity = localParticipant?.identity;
  const localParticipantName = localParticipant?.name;

  // Use user.id, user.accountId, user.userId or fallback to LiveKit identity
  const currentUserId =
    user?.id || user?.accountId || user?.userId || localParticipantIdentity;

  // Game states: idle | setup | playing | result | game_over | force_stopped
  const [gameState, setGameState] = useState("idle");
  const [gameType, setGameType] = useState(null); // 'crack_it' or 'picture_it'
  const [gameLanguage, setGameLanguage] = useState("en");

  // RC-09: lazy /hubs/game. Keep it closed on room join and open it only when a
  // game is about to start (host setup modal / start) or is already running
  // (late joiner via roomState.activeGame or the cross-wave wake-up event).
  const [gameHubEnabled, setGameHubEnabled] = useState(false);

  // Ref mirror of gameType so SignalR handlers never read a stale closure value.
  const gameTypeRef = useRef(gameType);
  useEffect(() => {
    gameTypeRef.current = gameType;
  }, [gameType]);

  // Late joiner: a game already running in this room also wakes the hub.
  const { data: roomStateResponse } = useGetRoomStateQuery(gameRoomId, {
    skip: !gameRoomId,
  });
  const roomState = roomStateResponse?.data ?? roomStateResponse;
  const activeGame = roomState?.activeGame;

  useEffect(() => {
    if (activeGame) setGameHubEnabled(true);
  }, [activeGame]);

  // Cross-wave contract (W3-FE-Perf produces it on VideoChatHub
  // "GameSessionStarted"): only the matching room may open its game hub.
  useEffect(() => {
    if (!gameRoomId) return undefined;
    const handleGameSessionStarted = (event) => {
      if (Number(event?.detail?.roomId) === gameRoomId) {
        setGameHubEnabled(true);
      }
    };
    window.addEventListener(
      "catspeak:game-session-started",
      handleGameSessionStarted,
    );
    return () =>
      window.removeEventListener(
        "catspeak:game-session-started",
        handleGameSessionStarted,
      );
  }, [gameRoomId]);

  // Host opening the setup modal warms the hub so Start never waits on a cold
  // WebSocket handshake.
  useEffect(() => {
    const handleGameSetupOpened = () => setGameHubEnabled(true);
    window.addEventListener("catspeak:game-setup-opened", handleGameSetupOpened);
    return () =>
      window.removeEventListener(
        "catspeak:game-setup-opened",
        handleGameSetupOpened,
      );
  }, []);

  const [countdown, setCountdown] = useState(null);
  const [currentRound, setCurrentRound] = useState(null);

  // Common states
  const [scores, setScores] = useState({});
  const [roundResults, setRoundResults] = useState(null);
  const [finalResults, setFinalResults] = useState(null);
  const [playerNames, setPlayerNames] = useState({}); // Map of playerId -> playerName
  const [leftPlayers, setLeftPlayers] = useState(new Set()); // IDs of players who have left the game

  // --- Spectator state (late-joiners / leave-resumers: read-only viewers) ---
  const [gamePlayers, setGamePlayers] = useState(new Set());
  const [isSpectator, setIsSpectator] = useState(false);
  const [spectatorIds, setSpectatorIds] = useState(new Set());

  // --- Crack It specific states ---
  const [puzzle, setPuzzle] = useState(null);
  const [timer, setTimer] = useState(0);
  const [correctPlayers, setCorrectPlayers] = useState(new Set()); // IDs of players who answered correctly this round
  const [lastCorrectAnswer, setLastCorrectAnswer] = useState(null);
  const [incorrectAttempts, setIncorrectAttempts] = useState([]); // List of wrong answers the user submitted this round

  // --- Picture It specific states ---
  const [pictureItState, setPictureItState] = useState(initialPictureItState);

  // --- CatSketch (Draw & Guess) real-time LiveKit-only game ---
  const drawGuess = useDrawGuessGame({ roomLanguage });

  // Timer ref for Picture It Rating
  const ratingTimerRef = useRef(null);
  const gameOverTimeoutRef = useRef(null);

  const resetGameStates = useCallback(() => {
    setScores({});
    setRoundResults(null);
    setFinalResults(null);
    setCountdown(null);
    setCurrentRound(null);
    setGamePlayers(new Set());
    setLeftPlayers(new Set());
    setIsSpectator(false);
    setSpectatorIds(new Set());
    setPuzzle(null);
    setTimer(0);
    setCorrectPlayers(new Set());
    setLastCorrectAnswer(null);
    setIncorrectAttempts([]);
    setPictureItState(initialPictureItState);
    if (gameOverTimeoutRef.current) {
      clearTimeout(gameOverTimeoutRef.current);
      gameOverTimeoutRef.current = null;
    }
    if (ratingTimerRef.current) {
      clearInterval(ratingTimerRef.current);
      ratingTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (gameOverTimeoutRef.current) clearTimeout(gameOverTimeoutRef.current);
      if (ratingTimerRef.current) clearInterval(ratingTimerRef.current);
    };
  }, []);

  const startRatingTimer = useCallback((seconds) => {
    if (ratingTimerRef.current) clearInterval(ratingTimerRef.current);
    let remaining = seconds;
    setPictureItState((prev) => ({ ...prev, ratingCountdownSec: remaining }));
    ratingTimerRef.current = setInterval(() => {
      remaining -= 1;
      setPictureItState((prev) => ({ ...prev, ratingCountdownSec: remaining }));
      if (remaining <= 0) {
        clearInterval(ratingTimerRef.current);
        setPictureItState((prev) => ({ ...prev, ratingOpen: false }));
      }
    }, 1000);
  }, []);

  const connection = useGameSignaling({
    GAME_SETUP: (payload) => {
      const normType = payload.game_type?.toLowerCase()?.replace(/-/g, "_");
      // Reset first so the new game's state lands on a clean slate instead of
      // being cleared by resetGameStates() after it was applied.
      resetGameStates();
      setGameType(normType);
      setGameLanguage(payload.language);
      setGameState("setup");
      const setupPlayers =
        Array.isArray(payload.original_players) && payload.original_players.length
          ? payload.original_players
          : Array.isArray(payload.players)
            ? payload.players
            : [];
      setGamePlayers(new Set(setupPlayers.map((id) => String(id))));
      if (normType === "picture_it") {
        setPictureItState((prev) => ({
          ...prev,
          describerOrder: payload.describer_order || [],
        }));
      }
    },
    GAME_COUNTDOWN: (payload) => {
      setCountdown(payload.seconds);
      if (payload.seconds === 0 && gameState === "setup") {
        setGameState("playing");
      }
    },
    ROUND_START: (payload) => {
      setGameState("playing");
      setCurrentRound({
        round: payload.round,
        total: payload.total,
        started_at: payload.started_at,
      });

      setGamePlayers((prev) => {
        if (prev && prev.size > 0) return prev;
        const validParticipants = participants
          .filter((p) => !isObserverParticipant(p))
          .map((p) => String(p.identity));
        return new Set(validParticipants);
      });

      if (gameTypeRef.current === "picture_it") {
        setPictureItState((prev) => ({
          ...prev,
          describerId: payload.describer_id,
          imageUrl: payload.image_url_blur,
          imageUrlFull: null,
          imageBlurred: true,
          category: payload.category,
          tags: payload.tags || [],
          forbiddenWords: payload.forbidden_words || [],
          describeStarted: false,
          ratingOpen: false,
          myRatingSubmitted: false,
          flagCount: 0,
          raterCount: 0,
          roundAverageRating: null,
          roundDescriberId: null,
        }));
      } else {
        setPuzzle({
          image_url: payload.image_url,
          hint_en: payload.hint_en,
          hint_zh: payload.hint_zh,
          hint_pinyin: payload.hint_pinyin,
          hint_ja: payload.hint_ja,
          hint_vi: payload.hint_vi,
          word_count: payload.word_count,
          word_mask: payload.word_mask,
          correct_answer: payload.correct_answer,
        });
        setTimer(payload.timer);
        setCorrectPlayers(new Set());
        setLastCorrectAnswer(null);
        setIncorrectAttempts([]);
      }
    },
    // Picture IT only
    ROUND_START_DESCRIBER: (payload) => {
      setGameState("playing");
      setCurrentRound({
        round: payload.round,
        total: payload.total,
      });

      setGamePlayers((prev) => {
        if (prev && prev.size > 0) return prev;
        const validParticipants = participants
          .filter((p) => !isObserverParticipant(p))
          .map((p) => String(p.identity));
        return new Set(validParticipants);
      });

      setPictureItState((prev) => ({
        ...prev,
        describerId: payload.describer_id,
        imageUrl: payload.image_url_full,
        imageUrlFull: payload.image_url_full,
        imageBlurred: false,
        category: payload.category,
        tags: payload.tags || [],
        forbiddenWords: payload.forbidden_words || [],
        describeStarted: false,
        ratingOpen: false,
        myRatingSubmitted: false,
        flagCount: 0,
        raterCount: 0,
      }));
    },
    DESCRIBE_STARTED: (payload) => {
      setPictureItState((prev) => ({
        ...prev,
        describeStarted: true,
        describeStartTime: payload?.describe_start_time,
      }));
    },
    DESCRIBE_ENDED: (payload) => {
      setPictureItState((prev) => ({
        ...prev,
        imageUrlFull: payload.image_url_full,
        imageBlurred: false,
        imageUrl: payload.image_url_full,
        describeStarted: false,
      }));
    },
    FLAG_SUBMITTED: (payload) => {
      setPictureItState((prev) => ({
        ...prev,
        flagCount: payload.flag_count,
        raterCount: payload.rater_count,
      }));
    },
    ROUND_FLAGGED: () => {
      setPictureItState((prev) => ({ ...prev, ratingOpen: false }));
    },
    ROUND_SKIPPED: (payload) => {
      toast.error(
        payload.reason ||
          t.rooms?.game?.crackIt?.roundSkipped ||
          "Round skipped.",
      );
      setPictureItState((prev) => ({ ...prev, ratingOpen: false }));
    },
    RATING_OPEN: (payload) => {
      const seconds = payload.countdown_seconds || 15;
      setPictureItState((prev) => ({
        ...prev,
        ratingOpen: true,
        ratingCountdownSec: seconds,
      }));
      startRatingTimer(seconds);
    },
    PICTURE_IT_ERROR: (payload) => {
      if (payload.code === "GAME_DISABLED") {
        toast.error(
          payload.message ||
            t.rooms?.game?.crackIt?.gameDisabledByHost ||
            "The host turned the game off.",
        );
      } else {
        toast.error(payload.message || "An error occurred.");
      }
      setGameState("idle");
      resetGameStates();
    },
    GAME_ERROR: (payload) => {
      // Membership is checked by the hub; a spectator/observer failing this
      // check is not actionable and must not spam the in-call UI.
      if (payload.code === "FORBIDDEN") {
        setGameState("idle");
        resetGameStates();
        return;
      }
      if (payload.code === "GAME_DISABLED") {
        toast.error(
          payload.message ||
            t.rooms?.game?.crackIt?.gameDisabledByHost ||
            "The host turned the game off.",
          { id: "game-error" },
        );
      } else {
        toast.error(payload.message || "An error occurred.", {
          id: "game-error",
        });
      }
      setGameState("idle");
      resetGameStates();
    },
    CORRECT_ANSWER: (payload) => {
      if (payload.is_correct) {
        const pid = payload.player_id.toString();
        setCorrectPlayers((prev) => new Set(prev).add(pid));
        setScores((prev) => ({
          ...prev,
          [pid]: (prev[pid] || 0) + payload.score_earned,
        }));
        // Track player name
        if (payload.player_name) {
          setPlayerNames((prev) => ({ ...prev, [pid]: payload.player_name }));
        }
        // Set the first correct answer to trigger flash notification (only once per round)
        setLastCorrectAnswer((prev) => {
          if (prev === null) {
            return { ...payload, _ts: Date.now() };
          }
          return prev;
        });
        if (payload.player_id === currentUserId) {
          window.dispatchEvent(
            new CustomEvent("crackItCorrectAnswer", {
              detail: payload.score_earned,
            }),
          );
        }
      } else {
        // custom event for wrong answer shake if it's the current user
        if (payload.player_id === currentUserId) {
          window.dispatchEvent(
            new CustomEvent("crackItWrongAnswer", { detail: payload.value }),
          );
          // track the incorrect attempt
          if (payload.value) {
            setIncorrectAttempts((prev) => [...prev, payload.value]);
          }
        }
      }
    },
    ROUND_RESULT: (payload) => {
      setGameState("result");
      setRoundResults(payload);
      if (payload.cumulative_scores) {
        setScores(payload.cumulative_scores);

        // For Picture IT, build leaderboard
        if (gameTypeRef.current === "picture_it") {
          const sortedLeaderboard = Object.entries(payload.cumulative_scores)
            .map(([id, score]) => {
              const pId = Number(id);
              const p = participants.find(
                (part) => Number(part.identity) === pId,
              );
              let username = p?.name || p?.identity || `Player ${pId}`;
              let avatarUrl = null;
              if (p?.metadata) {
                try {
                  const meta = JSON.parse(p.metadata);
                  avatarUrl = meta.avatarUrl;
                  if (meta.username) username = meta.username;
                  // eslint-disable-next-line no-unused-vars
                } catch (e) {
                  /* empty */
                }
              }
              return {
                id: pId,
                accountId: pId,
                name: username,
                username: username,
                avatar: avatarUrl,
                avatarUrl: avatarUrl,
                totalScore: score,
                score: score,
              };
            })
            .sort((a, b) => b.totalScore - a.totalScore)
            .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
          setPictureItState((prev) => ({
            ...prev,
            leaderboard: sortedLeaderboard,
            roundAverageRating: payload.average_rating,
            roundDescriberId: payload.describer_id,
          }));
        }
      }
    },
    GAME_OVER: (payload) => {
      setGameState("game_over");
      setFinalResults(payload);
      setCountdown(null);
      if (payload.final_scores) {
        setScores(payload.final_scores);
        if (gameTypeRef.current === "picture_it") {
          const sortedLeaderboard = Object.entries(payload.final_scores)
            .map(([id, score]) => {
              const pId = Number(id);
              const p = participants.find(
                (part) => Number(part.identity) === pId,
              );
              let username = p?.name || p?.identity || `Player ${pId}`;
              let avatarUrl = null;
              if (p?.metadata) {
                try {
                  const meta = JSON.parse(p.metadata);
                  avatarUrl = meta.avatarUrl;
                  if (meta.username) username = meta.username;
                  // eslint-disable-next-line no-empty, no-unused-vars
                } catch (e) {}
              }
              return {
                id: pId,
                accountId: pId,
                name: username,
                username: username,
                avatar: avatarUrl,
                avatarUrl: avatarUrl,
                totalScore: score,
                score: score,
              };
            })
            .sort((a, b) => b.totalScore - a.totalScore)
            .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
          setPictureItState((prev) => ({
            ...prev,
            leaderboard: sortedLeaderboard,
            winnerIds: payload.winner_ids || [],
            badges: payload.badges || {},
          }));
        }
      }

      if (gameOverTimeoutRef.current) clearTimeout(gameOverTimeoutRef.current);
      gameOverTimeoutRef.current = setTimeout(() => {
        setGameState("idle");
        resetGameStates();
      }, 10000);
    },
    PLAYER_LEFT: (payload) => {
      if (payload.player_id) {
        setLeftPlayers((prev) =>
          new Set(prev).add(payload.player_id.toString()),
        );
      }
    },
    PLAYER_SPECTATING: (payload) => {
      if (payload.player_id) {
        setSpectatorIds((prev) =>
          new Set(prev).add(payload.player_id.toString()),
        );
      }
    },
    SPECTATOR_LEFT: (payload) => {
      if (payload.player_id) {
        setSpectatorIds((prev) => {
          const next = new Set(prev);
          next.delete(payload.player_id.toString());
          return next;
        });
        // Nếu chính mình rời game (là spectator) thì clear isSpectator
        if (
          currentUserId &&
          payload.player_id.toString() === currentUserId.toString()
        ) {
          setIsSpectator(false);
        }
      }
    },
    SYNC_GAME_STATE: (payload) => {
      const normType = payload.game_type?.toLowerCase()?.replace(/-/g, "_");
      setGameType(normType);
      setGameLanguage(payload.language);
      setScores(payload.scores || {});
      const syncPlayers =
        Array.isArray(payload.original_players) && payload.original_players.length
          ? payload.original_players
          : Array.isArray(payload.players)
            ? payload.players
            : [];
      setGamePlayers(new Set(syncPlayers.map((id) => String(id))));
      setIsSpectator(payload.is_spectator || false);
      setSpectatorIds(
        new Set(payload.spectators?.map((id) => id.toString()) || []),
      );

      setLeftPlayers(
        new Set(payload.left_players?.map((id) => id.toString()) || []),
      );

      if (normType === "picture_it") {
        setCurrentRound({
          round: payload.current_round?.round,
          total: payload.current_round?.total,
        });
        const describerId = payload.current_round?.describer_id;
        const isDescriber = Number(describerId) === Number(currentUserId);
        const isRatingOpen = payload.rating_open || false;

        setPictureItState((prev) => ({
          ...prev,
          describerId: describerId,
          describerOrder: payload.describer_order || [],
          imageUrl: payload.current_round?.image_url,
          imageUrlFull:
            isDescriber || isRatingOpen
              ? payload.current_round?.image_url
              : null,
          imageBlurred: !(isDescriber || isRatingOpen),
          forbiddenWords: payload.current_round?.forbidden_words || [],
          category: payload.current_round?.category,
          describeStarted: isRatingOpen
            ? false
            : payload.current_round?.describe_started || false,
          describeStartTime: payload.current_round?.describe_start_time,
          ratingOpen: isRatingOpen,
          ratingCountdownSec: payload.current_round?.rating_countdown_sec || 0,
          myRatingSubmitted:
            payload.current_round?.my_rating_submitted || false,
          flagCount: payload.current_round?.flag_count || 0,
          raterCount: payload.current_round?.rater_count || 0,
          roundAverageRating: null,
          roundDescriberId: null,
        }));

        if (
          payload.rating_open &&
          payload.current_round?.rating_countdown_sec > 0
        ) {
          startRatingTimer(payload.current_round.rating_countdown_sec);
        }

        const sortedLeaderboard = Object.entries(payload.scores || {})
          .map(([id, score]) => ({ id: Number(id), score }))
          .sort((a, b) => b.score - a.score)
          .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
        setPictureItState((prev) => ({
          ...prev,
          leaderboard: sortedLeaderboard,
        }));
      } else {
        setCorrectPlayers(
          new Set(payload.correct_players?.map((id) => id.toString()) || []),
        );
        setCurrentRound({
          round: payload.current_round?.round,
          total: payload.current_round?.total,
          started_at: payload.current_round?.started_at,
        });
        setPuzzle({
          image_url: payload.current_round?.image_url,
          hint_en: payload.current_round?.hint_en,
          hint_zh: payload.current_round?.hint_zh,
          hint_pinyin: payload.current_round?.hint_pinyin,
          hint_ja: payload.current_round?.hint_ja,
          hint_vi: payload.current_round?.hint_vi,
          word_count: payload.current_round?.word_count,
          word_mask: payload.current_round?.word_mask,
          correct_answer: payload.current_round?.correct_answer,
        });
        setTimer(payload.current_round?.timer || 60);
      }
      setGameState("playing");
    },
    GAME_FORCE_STOP: (payload) => {
      toast.error(
        payload.reason === "NOT_ENOUGH_PLAYERS"
          ? t.rooms?.game?.crackIt?.forceStopNotEnoughPlayers ||
            "Not enough players to continue. Game cancelled."
          : t.rooms?.game?.crackIt?.forceStopGeneric ||
            "Game stopped unexpectedly.",
      );
      setGameState("idle");
      setGameType(null);
      resetGameStates();
    },
  }, gameHubEnabled);

  // C9-ROOM-01: single source of truth for GameHub room membership. Join on
  // connect (numeric apiRoomId preferred over the URL slug) and leave on
  // teardown/room change so the hub never keeps a stale member or keeps
  // LongPolling after the call ended. `send` already swallows invoke errors.
  useEffect(() => {
    if (!connection.isConnected || !gameRoomId) return undefined;
    connection.send("JoinRoom", gameRoomId);
    return () => {
      connection.send("LeaveRoom", gameRoomId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection.isConnected, gameRoomId]);

  // Picture IT Audio Ducking
  const previousVolumesRef = useRef(new Map());
  const participantsRef = useRef(participants);

  // Keep ref in sync for unmount cleanup
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  const restoreVolumes = useCallback((participantList) => {
    if (previousVolumesRef.current.size > 0) {
      participantList.forEach((p) => {
        if (previousVolumesRef.current.has(p.identity)) {
          const originalVol = previousVolumesRef.current.get(p.identity);

          if (typeof p.setVolume === "function") p.setVolume(originalVol);
          else if (p.audioTrackPublications) {
            p.audioTrackPublications.forEach((pub) => {
              if (pub.track && typeof pub.track.setVolume === "function")
                pub.track.setVolume(originalVol);
            });
          }
        }
      });
      previousVolumesRef.current.clear();
    }
  }, []);

  // Unmount cleanup
  useEffect(() => {
    return () => {
      restoreVolumes(participantsRef.current);
    };
  }, [restoreVolumes]);

  useEffect(() => {
    const isPictureIt = gameType === "picture_it" || gameType === "picture-it";
    const isDescribing =
      isPictureIt &&
      gameState === "playing" &&
      pictureItState.describeStarted &&
      !pictureItState.ratingOpen;

    // Cleanup disconnected participants from the ref to prevent bugs if they rejoin
    const currentIdentities = new Set(participants.map((p) => p.identity));
    for (const identity of previousVolumesRef.current.keys()) {
      if (!currentIdentities.has(identity)) {
        previousVolumesRef.current.delete(identity);
      }
    }

    if (isDescribing) {
      participants.forEach((p) => {
        if (p.isLocal) return;
        const isDescriber =
          Number(p.identity) === Number(pictureItState.describerId);

        if (!isDescriber) {
          // Backup original volume and duck only ONCE per participant connection
          if (!previousVolumesRef.current.has(p.identity)) {
            let originalVol = 1.0;
            if (typeof p.getVolume === "function") {
              let vol = p.getVolume();
              if (typeof vol === "number" && !isNaN(vol)) originalVol = vol;
            }
            previousVolumesRef.current.set(p.identity, originalVol);

            // Duck the volume
            if (typeof p.setVolume === "function") p.setVolume(0.3);
            else if (p.audioTrackPublications) {
              p.audioTrackPublications.forEach((pub) => {
                if (pub.track && typeof pub.track.setVolume === "function")
                  pub.track.setVolume(0.3);
              });
            }
          }
        }
      });
    } else {
      // Restore volumes when description ends or game exits
      restoreVolumes(participants);
    }
  }, [
    gameState,
    gameType,
    pictureItState.describeStarted,
    pictureItState.ratingOpen,
    pictureItState.describerId,
    participants,
    restoreVolumes,
  ]);

  const startGame = useCallback(
    async (type = "crack_it", level = "easy", language = null) => {
      resetGameStates();
      const remoteIds =
        participants
          ?.map((p) => Number(p.identity))
          .filter((id) => !isNaN(id)) || [];
      const localId = Number(currentUserId);
      const rawPlayers = !isNaN(localId) ? [localId, ...remoteIds] : remoteIds;
      const players = [...new Set(rawPlayers)];

      if (players.length < 2) {
        toast.error(
          t.rooms?.game?.crackIt?.notEnoughPlayersToStart ||
            "Not enough players to start the game. At least 2 are needed!",
        );
        return;
      }

      const playerCount = players.length;
      const normType = String(type || "").toLowerCase().replace(/-/g, "_");

      // CatSketch (draw_guess) runs 100% over LiveKit DataChannel — zero SignalR / DB!
      if (normType === "draw_guess") {
        drawGuess.openLobby();
        return;
      }

      // RC-09: await the lazy `/hubs/game` connection + JoinRoom before asking
      // the hub to start. GameHub rejects starts from an unknown connection.
      setGameHubEnabled(true);
      const connected = await connection.ensureConnected();
      if (!connected || !gameRoomId) {
        toast.error(
          t.rooms?.game?.crackIt?.connectionError ||
            "Could not connect to the game server. Please try again shortly!",
        );
        return;
      }

      const joined = await connection.send("JoinRoom", gameRoomId);
      if (!joined) {
        toast.error(
          t.rooms?.game?.crackIt?.connectionError ||
            "Could not connect to the game server. Please try again shortly!",
        );
        return;
      }

      if (normType === "picture_it") {
        await connection.send("StartPictureItGame", {
          RoomId: gameRoomId,
          Language: language || roomLanguage,
          Level: level,
          Players: players,
        });
      } else {
        await connection.send("StartCrackItGame", {
          game_type: "crack_it",
          level,
          language: language || roomLanguage,
          roomId: gameRoomId,
          player_count: playerCount,
        });
      }
    },
    [
      connection,
      roomLanguage,
      gameRoomId,
      participants,
      currentUserId,
      resetGameStates,
      drawGuess,
      t,
    ],
  );

  useEffect(() => {
    const handleBeforeUnload = () => {
      // Đã bỏ spectator — không còn gửi "PlayerLeaveGame" khi rời trang.
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  useEffect(() => {
    const handleHostStart = (e) => {
      if (gameState === "idle" && !drawGuess.active) {
        const detail = e.detail || {};
        startGame(
          detail.gameId || "crack_it",
          detail.level || "easy",
          detail.language,
        );
      }
    };
    window.addEventListener("hostStartGame", handleHostStart);
    return () => window.removeEventListener("hostStartGame", handleHostStart);
  }, [startGame, gameState, drawGuess.active]);


  const effectiveIsSpectator = React.useMemo(() => {
    if (isSpectator) return true;
    if (gameState === "idle") return false;
    if (currentUserId != null) {
      const idStr = currentUserId.toString();
      if (leftPlayers && leftPlayers.has(idStr)) return true;
      if (spectatorIds && spectatorIds.has(idStr)) return true;
      if (gamePlayers && gamePlayers.size > 0 && !gamePlayers.has(idStr)) {
        return true;
      }
    }
    return false;
  }, [
    isSpectator,
    gameState,
    currentUserId,
    leftPlayers,
    spectatorIds,
    gamePlayers,
  ]);

  // Crack IT Actions
  const submitAnswer = useCallback(
    (answer) => {
      if (effectiveIsSpectator) return;
      const payload = {
        answer,
        player_id: currentUserId,
        player_name:
          localParticipantName ||
          user?.fullName ||
          user?.username ||
          "Anonymous",
        roomId: gameRoomId,
      };
      connection.send("SubmitCrackItAnswer", payload);
    },
    [
      connection,
      currentUserId,
      localParticipantName,
      user,
      gameRoomId,
      effectiveIsSpectator,
    ],
  );

  // Picture IT Actions
  // Mic được share từ room state — không tự bật/tắt mic trong game.
  const startPictureItDescribe = useCallback(() => {
    if (effectiveIsSpectator) return;
    connection.send("PictureItDescribeStart", gameRoomId);
  }, [connection, gameRoomId, effectiveIsSpectator]);

  const endPictureItDescribe = useCallback(() => {
    if (effectiveIsSpectator) return;
    connection.send("PictureItDescribeEnd", gameRoomId);
  }, [connection, gameRoomId, effectiveIsSpectator]);

  const submitPictureItFlag = useCallback(() => {
    if (effectiveIsSpectator) return;
    connection.send("PictureItSubmitFlag", gameRoomId);
  }, [connection, gameRoomId, effectiveIsSpectator]);

  const submitPictureItRating = useCallback(
    (score) => {
      if (effectiveIsSpectator) return;
      connection.send("PictureItSubmitRating", gameRoomId, score);
      setPictureItState((prev) => ({ ...prev, myRatingSubmitted: true }));
    },
    [connection, gameRoomId, effectiveIsSpectator],
  );

  // General Exit
  const exitGame = useCallback(() => {
    if (!effectiveIsSpectator) {
      // Người chơi bấm thoát -> Gửi PlayerLeaveGame lên BE, đánh dấu leftPlayers & chuyển sang Spectator mode (xem tiếp)
      if (connection.isConnected && gameRoomId) {
        connection.send("PlayerLeaveGame", gameRoomId);
      }
      if (currentUserId != null) {
        setLeftPlayers((prev) => new Set(prev).add(currentUserId.toString()));
      }
      setIsSpectator(true);
      toast.success(
        t.rooms?.game?.becameSpectator ||
          "You left the match and switched to spectator mode."
      );
    } else {
      // Người quan sát bấm thoát -> Tắt hoàn toàn overlay game FE
      setGameState("idle");
      setGameType(null);
      resetGameStates();
    }
  }, [
    connection,
    gameRoomId,
    effectiveIsSpectator,
    currentUserId,
    resetGameStates,
    t,
  ]);

  // Lắng nghe event từ nút Leave call của room.
  // - Người chơi: gọi exitGame (gửi PlayerLeaveGame lên BE, reset state FE).
  // - Người xem (spectator): chỉ reset state FE, không tương tác BE.
  useEffect(() => {
    const handleHostLeave = () => {
      if (gameState === "idle") return;
      if (effectiveIsSpectator) {
        setGameState("idle");
        setGameType(null);
        resetGameStates();
      } else {
        exitGame();
      }
    };
    window.addEventListener("hostLeaveGame", handleHostLeave);
    return () => window.removeEventListener("hostLeaveGame", handleHostLeave);
  }, [exitGame, resetGameStates, gameState, effectiveIsSpectator]);

  const isDrawGuessActive = drawGuess.active && drawGuess.phase !== "idle";

  const drawGuessMergedExit = useCallback(() => {
    drawGuess.closeSession();
  }, [drawGuess]);

  const drawGuessRoundObj = isDrawGuessActive && drawGuess.roundNumber > 0
    ? {
        round: drawGuess.roundNumber,
        total: drawGuess.totalRounds,
      }
    : null;

  const drawGuessCorrectSet = React.useMemo(() => {
    if (!isDrawGuessActive) return null;
    const set = new Set((drawGuess.correctGuessers || []).map((g) => String(g.id)));
    if (drawGuess.winnerId) set.add(String(drawGuess.winnerId));
    return set;
  }, [isDrawGuessActive, drawGuess.correctGuessers, drawGuess.winnerId]);

  const value = {
    gameState: isDrawGuessActive ? "playing" : gameState,
    gameType: isDrawGuessActive ? "draw_guess" : gameType,
    gameLanguage,
    roomLanguage,
    countdown: isDrawGuessActive ? null : countdown,
    currentRound: isDrawGuessActive ? drawGuessRoundObj : currentRound,
    scores: isDrawGuessActive ? drawGuess.scores : scores,
    roundResults,
    finalResults,
    leftPlayers,
    playerNames: isDrawGuessActive ? drawGuess.playerNames : playerNames,

    // Crack It specific
    puzzle,
    timer: isDrawGuessActive ? drawGuess.timeLeftSec : timer,
    correctPlayers: isDrawGuessActive ? drawGuessCorrectSet : correctPlayers,
    lastCorrectAnswer,
    incorrectAttempts,
    submitAnswer,

    // Picture It specific
    pictureIt: pictureItState,
    startPictureItDescribe,
    endPictureItDescribe,
    submitPictureItFlag,
    submitPictureItRating,

    // CatSketch (Draw & Guess) specific
    drawGuess,

    // Actions
    gamePlayers: isDrawGuessActive ? new Set(drawGuess.activeGamePlayerIds) : gamePlayers,
    isSpectator: isDrawGuessActive ? false : effectiveIsSpectator,
    effectiveIsSpectator: isDrawGuessActive ? false : effectiveIsSpectator,
    spectatorIds,
    startGame,
    exitGame: isDrawGuessActive ? drawGuessMergedExit : exitGame,
    currentUserId,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};
