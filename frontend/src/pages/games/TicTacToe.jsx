import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import axios from "axios";
import io from "socket.io-client";
import BASE_URL from "../../api";
import "./TicTacToe.css";
import { createPortal } from "react-dom";

const EMPTY_BOARD = () => Array(9).fill(null);
const INITIAL_MULTIPLAYER = {
  isActive: false,
  gameId: null,
  opponent: null,
  playerSymbol: null,
  isMyTurn: false,
  winnerName: null,
  gameEnded: false,
};

const WINNING_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function getResult(squares) {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return { winner: squares[a], line };
    }
  }

  return squares.every(Boolean) ? { winner: "tie", line: [] } : null;
}

function minimax(board, depth, maximizing, aiSymbol, humanSymbol) {
  const result = getResult(board);

  if (result) {
    if (result.winner === aiSymbol) return 10 - depth;
    if (result.winner === humanSymbol) return depth - 10;
    return 0;
  }

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i += 1) {
      if (board[i] === null) {
        board[i] = aiSymbol;
        best = Math.max(best, minimax(board, depth + 1, false, aiSymbol, humanSymbol));
        board[i] = null;
      }
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i += 1) {
    if (board[i] === null) {
      board[i] = humanSymbol;
      best = Math.min(best, minimax(board, depth + 1, true, aiSymbol, humanSymbol));
      board[i] = null;
    }
  }
  return best;
}

function getBestMove(board, aiSymbol, humanSymbol) {
  let bestScore = -Infinity;
  let bestMove = null;

  for (let i = 0; i < 9; i += 1) {
    if (board[i] === null) {
      board[i] = aiSymbol;
      const score = minimax(board, 0, false, aiSymbol, humanSymbol);
      board[i] = null;

      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
  }

  return bestMove;
}

function TicTacToe() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const [user, setUser] = useState(null);
  const userRef = useRef(null);
  const [board, setBoard] = useState(EMPTY_BOARD);
  const boardRef = useRef(EMPTY_BOARD());
  const [currentTurn, setCurrentTurn] = useState("user");
  const [winner, setWinner] = useState(null);
  const [gameMode, setGameMode] = useState(null);
  const [userChoice, setUserChoice] = useState(null);
  const [difficulty, setDifficulty] = useState(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [scores, setScores] = useState({ user: 0, zuca: 0, ties: 0 });

  const [allUsers, setAllUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [invites, setInvites] = useState([]);
  const [pendingInvite, setPendingInvite] = useState(null);
  const [notification, setNotification] = useState(null);

  const [multiplayerGame, setMultiplayerGame] = useState(INITIAL_MULTIPLAYER);
  const multiplayerRef = useRef(INITIAL_MULTIPLAYER);
  const [gameChatMessages, setGameChatMessages] = useState([]);
  const [gameChatInput, setGameChatInput] = useState("");
  const [showGameChat, setShowGameChat] = useState(false);
  const showGameChatRef = useRef(false);
  const [newMessageAlert, setNewMessageAlert] = useState(false);

  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const aiTimerRef = useRef(null);
  const notificationTimerRef = useRef(null);

  const updateBoard = useCallback((nextBoard) => {
    boardRef.current = nextBoard;
    setBoard(nextBoard);
  }, []);

  const updateMultiplayer = useCallback((nextState) => {
    multiplayerRef.current = nextState;
    setMultiplayerGame(nextState);
  }, []);

  const showNotification = useCallback((title, message, type = "info") => {
    setNotification({ title, message, type });
    if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    notificationTimerRef.current = setTimeout(() => setNotification(null), 4000);
  }, []);

  const fetchInvites = useCallback(async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/games/invites`, { headers });
      setInvites(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Unable to load game invitations:", error);
    }
  }, [headers]);

  const fetchAllUsers = useCallback(async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/games/users`, { headers });
      setAllUsers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Unable to load players:", error);
      showNotification("Players unavailable", "The player directory could not be loaded.", "error");
    }
  }, [headers, showNotification]);

  const resetLocalState = useCallback(() => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    updateBoard(EMPTY_BOARD());
    setCurrentTurn("user");
    setWinner(null);
    setGameMode(null);
    setUserChoice(null);
    setDifficulty(null);
    setGameStarted(false);
    setGameChatMessages([]);
    setGameChatInput("");
    setShowGameChat(false);
    showGameChatRef.current = false;
    setNewMessageAlert(false);
    updateMultiplayer({ ...INITIAL_MULTIPLAYER });
  }, [updateBoard, updateMultiplayer]);

  const checkForActiveGame = useCallback(async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/games/active`, { headers });
      if (!response.data?.hasActiveGame || !response.data.game) return;

      const game = response.data.game;
      const restoredBoard = Array.isArray(game.board) && game.board.length === 9
        ? game.board
        : EMPTY_BOARD();

      if (getResult(restoredBoard)) return;

      const restored = {
        isActive: true,
        gameId: game.gameId,
        opponent: game.opponent,
        playerSymbol: game.playerSymbol,
        isMyTurn: Boolean(game.isMyTurn),
        winnerName: null,
        gameEnded: false,
      };

      updateBoard(restoredBoard);
      updateMultiplayer(restored);
      setGameStarted(true);
      setWinner(null);
      setGameMode(null);

      if (socketRef.current?.connected) {
        socketRef.current.emit("join_game_room", game.gameId);
      }

      showNotification(
        "Game restored",
        `Your unfinished game with ${game.opponent?.fullName || "your opponent"} is ready to continue.`,
      );
    } catch (error) {
      console.error("Unable to restore active game:", error);
    }
  }, [headers, showNotification, updateBoard, updateMultiplayer]);

  const handleInviteReceived = useCallback((data) => {
    setPendingInvite(data);
    fetchInvites();
    showNotification(
      "Game invitation",
      `${data?.fromUser?.fullName || "A member"} has invited you to a game.`,
      "invite",
    );
  }, [fetchInvites, showNotification]);

  const handleGameStart = useCallback((data) => {
    const current = multiplayerRef.current;
    if (current.isActive && current.gameId === data.gameId) return;

    const nextGame = {
      isActive: true,
      gameId: data.gameId,
      opponent: {
        id: data.opponent?.id,
        fullName: data.opponent?.fullName || "Opponent",
        profileImage: data.opponent?.profileImage || null,
      },
      playerSymbol: data.playerSymbol,
      isMyTurn: Boolean(data.firstTurn),
      winnerName: null,
      gameEnded: false,
    };

    updateBoard(EMPTY_BOARD());
    updateMultiplayer(nextGame);
    setWinner(null);
    setGameStarted(true);
    setGameMode(null);
    setGameChatMessages([]);
    setPendingInvite(null);

    if (socketRef.current?.connected) {
      socketRef.current.emit("join_game_room", data.gameId);
    }

    showNotification(
      "Game started",
      `You are playing ${nextGame.opponent.fullName}. You have ${data.playerSymbol}.`,
      "success",
    );
  }, [showNotification, updateBoard, updateMultiplayer]);

  const handleOpponentMove = useCallback((data) => {
    const current = multiplayerRef.current;
    if (!current.isActive || current.gameId !== data.gameId) return;
    if (!Number.isInteger(data.index) || data.index < 0 || data.index > 8) return;
    if (!["X", "O"].includes(data.symbol)) return;
    if (boardRef.current[data.index] !== null) return;

    const nextBoard = [...boardRef.current];
    nextBoard[data.index] = data.symbol;
    updateBoard(nextBoard);

    const result = getResult(nextBoard);
    if (result) {
      const winnerType = result.winner === "tie"
        ? "tie"
        : data.symbol === current.playerSymbol ? "opponent" : "user";
      const winnerName = winnerType === "tie"
        ? "tie"
        : winnerType === "user"
          ? userRef.current?.fullName || "You"
          : current.opponent?.fullName || "Opponent";

      updateMultiplayer({
        ...current,
        isActive: false,
        isMyTurn: false,
        gameEnded: true,
        winnerName,
      });
      setWinner(winnerType);
      setGameStarted(false);
      showNotification(
        "Game completed",
        winnerType === "tie" ? "The match ended in a draw." : `${winnerName} won the match.`,
      );
      return;
    }

    updateMultiplayer({ ...current, isMyTurn: true });
  }, [showNotification, updateBoard, updateMultiplayer]);

  const handleGameFinished = useCallback((data) => {
    const current = multiplayerRef.current;
    if (!current.gameId || current.gameEnded) return;

    const winnerType = data.winner === "tie"
      ? "tie"
      : data.winner === userRef.current?.id
        ? "user"
        : "opponent";
    const winnerName = winnerType === "tie"
      ? "tie"
      : winnerType === "user"
        ? userRef.current?.fullName || "You"
        : data.winnerName || current.opponent?.fullName || "Opponent";

    updateMultiplayer({
      ...current,
      isActive: false,
      isMyTurn: false,
      gameEnded: true,
      winnerName,
    });
    setWinner(winnerType);
    setGameStarted(false);
    showNotification(
      "Game completed",
      winnerType === "tie" ? "The match ended in a draw." : `${winnerName} won the match.`,
    );
  }, [showNotification, updateMultiplayer]);

  const handleGameResetOpponent = useCallback((data) => {
    const current = multiplayerRef.current;
    if (data?.gameId && current.gameId && data.gameId !== current.gameId) return;

    updateBoard(EMPTY_BOARD());
    setWinner(null);
    setGameStarted(true);
    updateMultiplayer({
      ...current,
      isActive: true,
      isMyTurn: false,
      gameEnded: false,
      winnerName: null,
    });
    setGameChatMessages([]);
  }, [updateBoard, updateMultiplayer]);

  const handleInviteDeclined = useCallback((data) => {
    showNotification("Invitation declined", data?.message || "The member declined your invitation.", "error");
  }, [showNotification]);

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return undefined;
    }

    let userData;
    try {
      userData = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      userData = null;
    }

    if (!userData?.id) {
      navigate("/login");
      return undefined;
    }

    userRef.current = userData;
    setUser(userData);

    const socket = io(BASE_URL, {
      auth: { userId: userData.id },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join", userData.id);
    });
    socket.on("game_invite_received", handleInviteReceived);
    socket.on("game_start", handleGameStart);
    socket.on("opponent_move", handleOpponentMove);
    socket.on("game_finished", handleGameFinished);
    socket.on("game_invite_declined", handleInviteDeclined);
    socket.on("game_reset_opponent", handleGameResetOpponent);

    socket.on("game_chat_message", (data) => {
      const ownMessage = data.senderId === userData.id;
      setGameChatMessages((previous) => [
        ...previous,
        {
          id: `${Date.now()}-${Math.random()}`,
          message: data.message,
          senderName: data.senderName || "Member",
          senderId: data.senderId,
          senderAvatar: data.senderAvatar || null,
          timestamp: data.timestamp || new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          isOwn: ownMessage,
        },
      ]);

      if (!showGameChatRef.current && !ownMessage) {
        setNewMessageAlert(true);
      }
    });

    fetchAllUsers();
    fetchInvites();
    checkForActiveGame();

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    token,
    navigate,
    handleInviteReceived,
    handleGameStart,
    handleOpponentMove,
    handleGameFinished,
    handleInviteDeclined,
    handleGameResetOpponent,
    fetchAllUsers,
    fetchInvites,
    checkForActiveGame,
  ]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [gameChatMessages]);

  const filteredUsers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return allUsers;

    return allUsers.filter((player) =>
      (player.fullName || "").toLowerCase().includes(term) ||
      (player.membership_number || "").toLowerCase().includes(term)
    );
  }, [allUsers, searchTerm]);

  const changeMode = async () => {
    const current = multiplayerRef.current;

    if (current.isActive && current.gameId) {
      try {
        await axios.put(`${BASE_URL}/api/games/${current.gameId}/abandon`, {}, { headers });
      } catch (error) {
        console.error("Unable to leave the multiplayer game:", error);
      }
    }

    resetLocalState();
  };

  const startWithDifficulty = (level) => {
    setDifficulty(level);
    setGameMode("ai");
    setUserChoice(null);
    setWinner(null);
    updateBoard(EMPTY_BOARD());
    setGameStarted(false);
  };

  const startGame = (choice) => {
    setUserChoice(choice);
    updateBoard(EMPTY_BOARD());
    setWinner(null);
    setGameStarted(true);
    setCurrentTurn(choice === "X" ? "user" : "zuca");
  };

  const finishSinglePlayer = (result, humanSymbol, aiSymbol) => {
    if (!result) return;

    if (result.winner === "tie") {
      setScores((previous) => ({ ...previous, ties: previous.ties + 1 }));
      setWinner("tie");
    } else if (result.winner === humanSymbol) {
      setScores((previous) => ({ ...previous, user: previous.user + 1 }));
      setWinner("user");
    } else if (result.winner === aiSymbol) {
      setScores((previous) => ({ ...previous, zuca: previous.zuca + 1 }));
      setWinner("zuca");
    }
    setGameStarted(false);
  };

  const getAIMove = (currentBoard, aiSymbol, humanSymbol) => {
    const available = currentBoard
      .map((cell, index) => cell === null ? index : null)
      .filter((index) => index !== null);

    if (available.length === 0) return null;
    if (difficulty === "easy") {
      return available[Math.floor(Math.random() * available.length)];
    }
    if (difficulty === "medium" && Math.random() < 0.35) {
      return available[Math.floor(Math.random() * available.length)];
    }
    return getBestMove([...currentBoard], aiSymbol, humanSymbol);
  };

  const handleClick = (index) => {
    if (multiplayerRef.current.isActive) {
      makeMultiplayerMove(index);
      return;
    }

    if (!gameStarted || winner || boardRef.current[index] !== null) return;
    if (gameMode === "ai" && currentTurn !== "user") return;

    const humanSymbol = userChoice === "X" ? "X" : "O";
    const aiSymbol = humanSymbol === "X" ? "O" : "X";
    const nextBoard = [...boardRef.current];
    nextBoard[index] = humanSymbol;
    updateBoard(nextBoard);

    const result = getResult(nextBoard);
    if (result) {
      finishSinglePlayer(result, humanSymbol, aiSymbol);
      return;
    }

    if (gameMode === "ai") setCurrentTurn("zuca");
  };

  useEffect(() => {
    if (
      gameMode !== "ai" ||
      !gameStarted ||
      currentTurn !== "zuca" ||
      winner ||
      multiplayerRef.current.isActive
    ) return undefined;

    aiTimerRef.current = setTimeout(() => {
      const currentBoard = [...boardRef.current];
      const humanSymbol = userChoice === "X" ? "X" : "O";
      const aiSymbol = humanSymbol === "X" ? "O" : "X";
      const move = getAIMove(currentBoard, aiSymbol, humanSymbol);

      if (move === null || currentBoard[move] !== null) return;

      currentBoard[move] = aiSymbol;
      updateBoard(currentBoard);

      const result = getResult(currentBoard);
      if (result) {
        finishSinglePlayer(result, humanSymbol, aiSymbol);
      } else {
        setCurrentTurn("user");
      }
    }, 450);

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [gameMode, gameStarted, currentTurn, winner, userChoice, difficulty, updateBoard]);

  const resetGame = () => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    updateBoard(EMPTY_BOARD());
    setWinner(null);
    setGameStarted(true);
    setCurrentTurn(
      gameMode === "twoPlayer" || userChoice === "X" ? "user" : "zuca"
    );
  };

  const handleTwoPlayerClick = (index) => {
    if (winner || boardRef.current[index] !== null) return;

    const symbol = currentTurn === "user" ? "X" : "O";
    const nextBoard = [...boardRef.current];
    nextBoard[index] = symbol;
    updateBoard(nextBoard);

    const result = getResult(nextBoard);
    if (result) {
      if (result.winner === "tie") {
        setScores((previous) => ({ ...previous, ties: previous.ties + 1 }));
        setWinner("tie");
      } else {
        setScores((previous) => ({
          ...previous,
          [result.winner === "X" ? "user" : "zuca"]:
            previous[result.winner === "X" ? "user" : "zuca"] + 1,
        }));
        setWinner(result.winner);
      }
      setGameStarted(false);
      return;
    }

    setCurrentTurn(currentTurn === "user" ? "zuca" : "user");
  };

  const sendGameInvite = (opponentId, opponentName) => {
    if (!socketRef.current?.connected || !userRef.current) {
      showNotification("Connection unavailable", "Reconnect before sending an invitation.", "error");
      return;
    }

    socketRef.current.emit("send_game_invite", {
      fromUserId: userRef.current.id,
      toUserId: opponentId,
      fromUserName: userRef.current.fullName,
      gameType: "tictactoe",
    });

    showNotification("Invitation sent", `A game invitation was sent to ${opponentName}.`, "success");
    setShowInviteModal(false);
  };

  const acceptInvite = () => {
    if (!pendingInvite || !socketRef.current?.connected || !userRef.current) return;

    socketRef.current.emit("accept_game_invite", {
      inviteId: pendingInvite.id,
      fromUserId: pendingInvite.fromUser.id,
      toUserId: userRef.current.id,
      gameType: "tictactoe",
    });
    setPendingInvite(null);
    fetchInvites();
  };

  const declineInvite = () => {
    if (!pendingInvite || !socketRef.current?.connected) return;

    socketRef.current.emit("decline_game_invite", {
      inviteId: pendingInvite.id,
      fromUserId: pendingInvite.fromUser.id,
    });
    setPendingInvite(null);
    fetchInvites();
  };

  const acceptInviteById = (inviteId, fromUserId) => {
    if (!socketRef.current?.connected || !userRef.current) return;

    socketRef.current.emit("accept_game_invite", {
      inviteId,
      fromUserId,
      toUserId: userRef.current.id,
      gameType: "tictactoe",
    });
    fetchInvites();
  };

  const declineInviteById = (inviteId, fromUserId) => {
    if (!socketRef.current?.connected) return;

    socketRef.current.emit("decline_game_invite", { inviteId, fromUserId });
    fetchInvites();
  };

  const sendGameChatMessage = () => {
    const message = gameChatInput.trim();
    const current = multiplayerRef.current;

    if (!message || !current.gameId || !socketRef.current?.connected) return;

    socketRef.current.emit("game_chat_message", {
      gameId: current.gameId,
      message,
      senderName: userRef.current?.fullName?.split(" ")[0] || "Member",
      senderAvatar: userRef.current?.profileImage || null,
      senderId: userRef.current?.id,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    setGameChatInput("");
  };

  const toggleGameChat = () => {
    setShowGameChat((previous) => {
      const next = !previous;
      showGameChatRef.current = next;
      if (next) setNewMessageAlert(false);
      return next;
    });
  };

  const clearGameChat = () => setGameChatMessages([]);

  const makeMultiplayerMove = (index) => {
    const current = multiplayerRef.current;

    if (!current.isActive || !current.isMyTurn || current.gameEnded) return;
    if (!Number.isInteger(index) || index < 0 || index > 8) return;
    if (boardRef.current[index] !== null || winner) return;
    if (!socketRef.current?.connected) {
      showNotification("Connection lost", "Your move was not sent. Please wait for reconnection.", "error");
      return;
    }

    const symbol = current.playerSymbol;
    const nextBoard = [...boardRef.current];
    nextBoard[index] = symbol;
    updateBoard(nextBoard);

    const result = getResult(nextBoard);

    // Send the final board move as well as the game result so the opponent
    // receives the last square before the game is marked as complete.
    socketRef.current.emit("game_move", {
      gameId: current.gameId,
      index,
      symbol,
      nextTurn: current.opponent?.id,
      board: nextBoard,
    });

    if (result) {
      const winnerType = result.winner === "tie" ? "tie" : "user";
      const winnerName = winnerType === "tie"
        ? "tie"
        : userRef.current?.fullName || "You";

      setWinner(winnerType);
      setGameStarted(false);
      updateMultiplayer({
        ...current,
        isActive: false,
        isMyTurn: false,
        gameEnded: true,
        winnerName,
      });

      socketRef.current.emit("game_over", {
        gameId: current.gameId,
        winner: result.winner === "tie" ? "tie" : userRef.current?.id,
      });

      showNotification(
        "Game completed",
        winnerType === "tie" ? "The match ended in a draw." : "You won the match.",
        "success",
      );
      return;
    }

    updateMultiplayer({ ...current, isMyTurn: false });
  };

  const resetMultiplayerGame = () => {
    const current = multiplayerRef.current;
    if (!current.gameId || !socketRef.current?.connected) return;

    updateBoard(EMPTY_BOARD());
    setWinner(null);
    setGameStarted(true);
    setGameChatMessages([]);

    const nextGame = {
      ...current,
      isActive: true,
      isMyTurn: current.playerSymbol === "X",
      gameEnded: false,
      winnerName: null,
    };
    updateMultiplayer(nextGame);

    socketRef.current.emit("game_reset", {
      gameId: current.gameId,
      opponentId: current.opponent?.id,
    });
  };

  const notificationView = (
    <AnimatePresence>
      {notification && (
        <motion.div
          className={`ttt-notification ttt-notification-${notification.type}`}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          role="status"
        >
          <strong>{notification.title}</strong>
          <span>{notification.message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderBoard = (onCellClick, disabled = false) => (
    <div className="ttt-board" role="group" aria-label="Tic Tac Toe board">
      {board.map((cell, index) => (
        <motion.button
          key={index}
          type="button"
          className={`ttt-cell ${cell ? `ttt-cell-${cell.toLowerCase()}` : ""}`}
          onClick={() => onCellClick(index)}
          whileHover={!disabled && !cell ? { scale: 1.025 } : undefined}
          whileTap={!disabled && !cell ? { scale: 0.97 } : undefined}
          disabled={disabled || Boolean(cell)}
          aria-label={`Square ${index + 1}${cell ? `, ${cell}` : ", empty"}`}
        >
          {cell && (
            <motion.span initial={{ opacity: 0, scale: 0.65 }} animate={{ opacity: 1, scale: 1 }}>
              {cell}
            </motion.span>
          )}
        </motion.button>
      ))}
    </div>
  );

  const renderScore = (label, value) => (
    <div className="ttt-score-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );

  const renderTopBar = (rightContent = null) => (
    <div className="ttt-topbar">
      <button className="ttt-button ttt-button-outline" onClick={() => navigate("/games")}>
        Back to Games
      </button>
      <div className="ttt-topbar-right">{rightContent}</div>
    </div>
  );

  const renderPlayer = (symbol, name, active, score) => (
    <div className={`ttt-player-card ${active ? "is-active" : ""}`}>
      <span className={`ttt-player-symbol symbol-${symbol.toLowerCase()}`}>{symbol}</span>
      <span className="ttt-player-name">{name}</span>
      {score !== undefined && <strong className="ttt-player-score">{score}</strong>}
      {active && <span className="ttt-turn-label">Current turn</span>}
    </div>
  );

  // Show an incoming invitation before the lobby screen; otherwise the lobby
  // condition would hide the invitation prompt.
  if (pendingInvite) {
    return (
      <div className="ttt-page">
        {notificationView}
        <section className="ttt-invite-panel">
          <div className="ttt-eyebrow">ZUCA MEMBER CHALLENGE</div>
          <h1>Game invitation</h1>
          <p>
            <strong>{pendingInvite.fromUser?.fullName || "A member"}</strong> has invited you
            to play Tic Tac Toe.
          </p>
          <div className="ttt-actions">
            <button className="ttt-button ttt-button-primary" onClick={acceptInvite}>Accept invitation</button>
            <button className="ttt-button ttt-button-outline" onClick={declineInvite}>Decline</button>
          </div>
        </section>
      </div>
    );
  }

  if (!gameMode && !multiplayerGame.isActive) {
    return (
      <div className="ttt-page">
        {notificationView}
        {renderTopBar(
          <button className="ttt-button ttt-button-primary" onClick={() => setShowInviteModal(true)}>
            Play Online
          </button>
        )}

        <header className="ttt-hero">
          <div className="ttt-eyebrow">ZETECH UNIVERSITY CATHOLIC ACTION</div>
          <h1>Member Games</h1>
          <p>A structured space for friendly competition, strategy and connection.</p>
        </header>

        {invites.length > 0 && (
          <section className="ttt-section ttt-invites-section">
            <div className="ttt-section-heading">
              <div>
                <div className="ttt-eyebrow">INCOMING REQUESTS</div>
                <h2>Pending invitations</h2>
              </div>
              <span className="ttt-count">{invites.length}</span>
            </div>
            <div className="ttt-invite-list">
              {invites.map((invite) => (
                <div className="ttt-invite-row" key={invite.id}>
                  <div>
                    <strong>{invite.fromUser?.fullName || "ZUCA Member"}</strong>
                    <span>{new Date(invite.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="ttt-actions">
                    <button
                      className="ttt-button ttt-button-primary ttt-button-small"
                      onClick={() => acceptInviteById(invite.id, invite.fromUser.id)}
                    >
                      Accept
                    </button>
                    <button
                      className="ttt-button ttt-button-danger ttt-button-small"
                      onClick={() => declineInviteById(invite.id, invite.fromUser.id)}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <main className="ttt-mode-grid">
          <button className="ttt-mode-card" onClick={() => {
            setGameMode("twoPlayer");
            setWinner(null);
            updateBoard(EMPTY_BOARD());
            setCurrentTurn("user");
            setGameStarted(true);
          }}>
            <span className="ttt-card-index">01</span>
            <h2>Local Match</h2>
            <p>Two members can play on the same device, taking turns.</p>
            <span className="ttt-card-link">Start local match</span>
          </button>

          <div className="ttt-mode-card ttt-ai-card">
            <span className="ttt-card-index">02</span>
            <h2>Challenge ZUCA AI</h2>
            <p>Select a difficulty level and test your strategy against the computer.</p>
            <div className="ttt-difficulty-list">
              <button onClick={() => startWithDifficulty("easy")}>Easy</button>
              <button onClick={() => startWithDifficulty("medium")}>Intermediate</button>
              <button onClick={() => startWithDifficulty("hard")}>Advanced</button>
            </div>
          </div>

          <button className="ttt-mode-card" onClick={() => setShowInviteModal(true)}>
            <span className="ttt-card-index">03</span>
            <h2>Online Match</h2>
            <p>Invite another registered member and compete in real time.</p>
            <span className="ttt-card-link">Find a member</span>
          </button>
        </main>

        <section className="ttt-score-strip">
          <div className="ttt-eyebrow">YOUR SESSION RECORD</div>
          <div className="ttt-score-grid">
            {renderScore("Your wins", scores.user)}
            {renderScore("ZUCA AI wins / Player 2", scores.zuca)}
            {renderScore("Draws", scores.ties)}
          </div>
        </section>

       {createPortal(
  <AnimatePresence>
    {showInviteModal && (
      <motion.div
        className="ttt-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setShowInviteModal(false)}
      >
        <motion.section
          className="ttt-modal"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.98 }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="ttt-section-heading">
            <div>
              <div className="ttt-eyebrow">ONLINE PLAY</div>
              <h2>Invite a member</h2>
            </div>
            <button
              className="ttt-icon-button"
              onClick={() => setShowInviteModal(false)}
              aria-label="Close"
            >
              Close
            </button>
          </div>

          <input
            className="ttt-search"
            type="search"
            placeholder="Search by name or membership number"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          <div className="ttt-member-list">
            {filteredUsers.length === 0 ? (
              <p className="ttt-empty">No matching members were found.</p>
            ) : (
              filteredUsers.map((player) => (
                <div className="ttt-member-row" key={player.id}>
                  <div className="ttt-avatar">
                    {player.profileImage ? (
                      <img src={player.profileImage} alt="" />
                    ) : (
                      (player.fullName || "M").charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="ttt-member-details">
                    <strong>{player.fullName}</strong>
                    <span>
                      {player.membership_number || "Membership number unavailable"}
                    </span>
                  </div>

                  <span className={`ttt-online-status ${player.isOnline ? "online" : ""}`}>
                    {player.isOnline ? "Online" : "Offline"}
                  </span>

                  <button
                    className="ttt-button ttt-button-primary ttt-button-small"
                    onClick={() => sendGameInvite(player.id, player.fullName)}
                    disabled={player.id === user?.id}
                  >
                    Invite
                  </button>
                </div>
              ))
            )}
          </div>
        </motion.section>
      </motion.div>
    )}
  </AnimatePresence>,
   document.body
)}
      </div>
    );
  }
    

  if (multiplayerGame.isActive || multiplayerGame.gameEnded) {
    const isMyTurn = multiplayerGame.isMyTurn;
    const mySymbol = multiplayerGame.playerSymbol;
    const otherSymbol = mySymbol === "X" ? "O" : "X";
    const opponentName = multiplayerGame.opponent?.fullName || "Opponent";
    const ended = multiplayerGame.gameEnded || Boolean(winner);

    return (
      <div className="ttt-page">
        {notificationView}
        {renderTopBar(
          <>
            <button className="ttt-button ttt-button-outline" onClick={toggleGameChat}>
              {showGameChat ? "Hide chat" : "Open game chat"}
              {newMessageAlert && !showGameChat && <span className="ttt-unread-dot" />}
            </button>
            <button className="ttt-button ttt-button-danger" onClick={changeMode}>Leave match</button>
          </>
        )}

        <header className="ttt-game-heading">
          <div className="ttt-eyebrow">ONLINE MEMBER MATCH</div>
          <h1>Tic Tac Toe</h1>
          <p>{user?.fullName || "You"} <span>versus</span> {opponentName}</p>
        </header>

        <div className="ttt-match-layout">
          <section className="ttt-game-panel">
            <div className="ttt-players">
              {renderPlayer(mySymbol, "You", isMyTurn && !ended)}
              <span className="ttt-versus">VS</span>
              {renderPlayer(otherSymbol, opponentName, !isMyTurn && !ended)}
            </div>

            {renderBoard(makeMultiplayerMove, !isMyTurn || ended)}

            <div className="ttt-status">
              {ended
                ? (winner === "tie" || multiplayerGame.winnerName === "tie"
                  ? "The match ended in a draw."
                  : `${multiplayerGame.winnerName || (winner === "user" ? "You" : opponentName)} won the match.`)
                : isMyTurn
                  ? "Your turn. Select an available square."
                  : `Waiting for ${opponentName} to play.`}
            </div>

            {ended && (
              <div className="ttt-result-panel">
                <h2>{winner === "tie" || multiplayerGame.winnerName === "tie"
                  ? "Match drawn"
                  : winner === "user" ? "You won" : `${multiplayerGame.winnerName || opponentName} won`}</h2>
                <p>The match has been completed.</p>
                <div className="ttt-actions">
                  <button className="ttt-button ttt-button-primary" onClick={resetMultiplayerGame}>
                    Play another round
                  </button>
                  <button className="ttt-button ttt-button-outline" onClick={changeMode}>Return to games</button>
                </div>
              </div>
            )}
          </section>

          {showGameChat && (
            <aside className="ttt-chat-panel">
              <div className="ttt-chat-heading">
                <div>
                  <div className="ttt-eyebrow">MATCH COMMUNICATION</div>
                  <h2>Game chat</h2>
                </div>
                <button className="ttt-text-button" onClick={clearGameChat}>Clear chat</button>
              </div>
              <div className="ttt-chat-messages">
                {gameChatMessages.length === 0 ? (
                  <div className="ttt-empty">No messages yet. Use the chat to communicate with your opponent.</div>
                ) : gameChatMessages.map((message) => (
                  <div className={`ttt-chat-row ${message.isOwn ? "own" : ""}`} key={message.id}>
                    {!message.isOwn && (
                      <div className="ttt-chat-avatar">
                        {message.senderAvatar
                          ? <img src={message.senderAvatar} alt="" />
                          : (message.senderName || "M").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="ttt-chat-bubble">
                      <strong>{message.senderName}</strong>
                      <p>{message.message}</p>
                      <time>{message.timestamp}</time>
                    </div>
                    {message.isOwn && (
                      <div className="ttt-chat-avatar">
                        {user?.profileImage
                          ? <img src={user.profileImage} alt="" />
                          : (user?.fullName || "Y").charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <form className="ttt-chat-form" onSubmit={(event) => {
                event.preventDefault();
                sendGameChatMessage();
              }}>
                <input
                  value={gameChatInput}
                  onChange={(event) => setGameChatInput(event.target.value)}
                  placeholder="Write a message"
                  maxLength={500}
                />
                <button className="ttt-button ttt-button-primary" type="submit">Send</button>
              </form>
            </aside>
          )}
        </div>
      </div>
    );
  }

  if (gameMode === "ai" && !userChoice) {
    return (
      <div className="ttt-page">
        {renderTopBar(
          <button className="ttt-button ttt-button-outline" onClick={changeMode}>Change mode</button>
        )}
        <section className="ttt-choice-panel">
          <div className="ttt-eyebrow">CHALLENGE ZUCA AI</div>
          <h1>Choose your symbol</h1>
          <p>{difficulty?.toUpperCase()} difficulty</p>
          <div className="ttt-choice-grid">
            <button className="ttt-choice-card" onClick={() => startGame("X")}>
              <strong>X</strong>
              <span>You play first</span>
            </button>
            <button className="ttt-choice-card" onClick={() => startGame("O")}>
              <strong>O</strong>
              <span>ZUCA AI plays first</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (gameMode === "twoPlayer") {
    const xTurn = currentTurn === "user";
    return (
      <div className="ttt-page">
        {renderTopBar(
          <button className="ttt-button ttt-button-outline" onClick={changeMode}>Change mode</button>
        )}
        <header className="ttt-game-heading">
          <div className="ttt-eyebrow">LOCAL MEMBER MATCH</div>
          <h1>Tic Tac Toe</h1>
          <p>Two-player match</p>
        </header>
        <section className="ttt-game-panel ttt-local-panel">
          <div className="ttt-players">
            {renderPlayer("X", "Player 1", xTurn && !winner, scores.user)}
            <span className="ttt-versus">VS</span>
            {renderPlayer("O", "Player 2", !xTurn && !winner, scores.zuca)}
          </div>
          {renderBoard(handleTwoPlayerClick, Boolean(winner))}
          <div className="ttt-status">
            {winner ? (winner === "tie" ? "The match ended in a draw." : `Player ${winner} won the match.`)
              : `Player ${xTurn ? "X" : "O"}'s turn.`}
          </div>
          <div className="ttt-score-grid ttt-local-scores">
            {renderScore("Player 1 wins", scores.user)}
            {renderScore("Player 2 wins", scores.zuca)}
            {renderScore("Draws", scores.ties)}
          </div>
          {winner && (
            <div className="ttt-actions ttt-centered-actions">
              <button className="ttt-button ttt-button-primary" onClick={resetGame}>Play again</button>
              <button className="ttt-button ttt-button-outline" onClick={changeMode}>Change mode</button>
            </div>
          )}
          {!winner && (
            <div className="ttt-centered-actions">
              <button className="ttt-button ttt-button-outline" onClick={resetGame}>Reset round</button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const humanSymbol = userChoice === "X" ? "X" : "O";
  const aiSymbol = humanSymbol === "X" ? "O" : "X";
  const userTurn = currentTurn === "user";

  return (
    <div className="ttt-page">
      {renderTopBar(
        <button className="ttt-button ttt-button-outline" onClick={changeMode}>Change mode</button>
      )}
      <header className="ttt-game-heading">
        <div className="ttt-eyebrow">CHALLENGE ZUCA AI</div>
        <h1>Tic Tac Toe</h1>
        <p>{difficulty?.charAt(0).toUpperCase() + difficulty?.slice(1)} difficulty</p>
      </header>
      <section className="ttt-game-panel ttt-local-panel">
        <div className="ttt-players">
          {renderPlayer(humanSymbol, user?.fullName?.split(" ")[0] || "You", userTurn && !winner, scores.user)}
          <span className="ttt-versus">VS</span>
          {renderPlayer(aiSymbol, "ZUCA AI", !userTurn && !winner, scores.zuca)}
        </div>
        {renderBoard(handleClick, !gameStarted || !userTurn || Boolean(winner))}
        <div className="ttt-status">
          {winner
            ? winner === "tie" ? "The match ended in a draw."
              : winner === "user" ? "You won the match." : "ZUCA AI won the match."
            : userTurn ? `Your turn. You are playing ${humanSymbol}.`
              : "ZUCA AI is calculating its move."}
        </div>
        <div className="ttt-score-grid ttt-local-scores">
          {renderScore("Your wins", scores.user)}
          {renderScore("ZUCA AI wins", scores.zuca)}
          {renderScore("Draws", scores.ties)}
        </div>
        {winner && (
          <div className="ttt-actions ttt-centered-actions">
            <button className="ttt-button ttt-button-primary" onClick={resetGame}>Play again</button>
            <button className="ttt-button ttt-button-outline" onClick={changeMode}>Change mode</button>
          </div>
        )}
        {!winner && gameStarted && (
          <div className="ttt-centered-actions">
            <button className="ttt-button ttt-button-outline" onClick={resetGame}>Reset round</button>
          </div>
        )}
      </section>
    </div>
  );
}

export default TicTacToe;
