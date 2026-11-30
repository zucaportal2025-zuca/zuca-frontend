
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { io } from "socket.io-client";
import BASE_URL from "../../api";

// ======================================================
// CHESS ENGINE
// ======================================================

const createInitialBoard = () => {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));

  board[0] = ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"];
  board[1] = Array(8).fill("♟");
  board[6] = Array(8).fill("♙");
  board[7] = ["♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖"];

  return board;
};

const getPieceColor = (piece) => {
  if (!piece) return null;

  return ["♙", "♖", "♘", "♗", "♕", "♔"].includes(piece)
    ? "white"
    : "black";
};

const getPieceValue = (piece) => {
  const values = {
    "♟": 1, "♙": 1,
    "♞": 3, "♘": 3,
    "♝": 3, "♗": 3,
    "♜": 5, "♖": 5,
    "♛": 9, "♕": 9,
    "♚": 100, "♔": 100
  };

  return values[piece] || 0;
};

const findKing = (board, color) => {
  const king = color === "white" ? "♔" : "♚";

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (board[row][col] === king) {
        return { row, col };
      }
    }
  }

  return null;
};

const isBlocked = (board, fr, fc, tr, tc) => {
  const rowStep = Math.sign(tr - fr);
  const colStep = Math.sign(tc - fc);

  let row = fr + rowStep;
  let col = fc + colStep;

  while (row !== tr || col !== tc) {
    if (board[row][col]) return true;

    row += rowStep;
    col += colStep;
  }

  return false;
};

const attacksSquare = (board, fr, fc, tr, tc) => {
  const piece = board[fr][fc];

  if (!piece) return false;

  const rowDiff = tr - fr;
  const colDiff = tc - fc;
  const absRow = Math.abs(rowDiff);
  const absCol = Math.abs(colDiff);

  switch (piece) {
    case "♟":
      return rowDiff === 1 && absCol === 1;

    case "♙":
      return rowDiff === -1 && absCol === 1;

    case "♞":
    case "♘":
      return (
        (absRow === 2 && absCol === 1) ||
        (absRow === 1 && absCol === 2)
      );

    case "♜":
    case "♖":
      return (
        (fr === tr || fc === tc) &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♝":
    case "♗":
      return (
        absRow === absCol &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♛":
    case "♕":
      return (
        (fr === tr || fc === tc || absRow === absCol) &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♚":
    case "♔":
      return absRow <= 1 && absCol <= 1 && absRow + absCol > 0;

    default:
      return false;
  }
};

const isInCheck = (board, color) => {
  const king = findKing(board, color);

  if (!king) return true;

  const opponent = color === "white" ? "black" : "white";

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];

      if (
        piece &&
        getPieceColor(piece) === opponent &&
        attacksSquare(board, row, col, king.row, king.col)
      ) {
        return true;
      }
    }
  }

  return false;
};

const isValidMove = (board, fr, fc, tr, tc, turn) => {
  if (
    fr < 0 || fr > 7 || fc < 0 || fc > 7 ||
    tr < 0 || tr > 7 || tc < 0 || tc > 7 ||
    (fr === tr && fc === tc)
  ) {
    return false;
  }

  const piece = board[fr][fc];

  if (!piece || getPieceColor(piece) !== turn) return false;

  const target = board[tr][tc];

  if (target && getPieceColor(target) === turn) return false;

  // Kings cannot be captured directly.
  if (target === "♔" || target === "♚") return false;

  const rowDiff = tr - fr;
  const colDiff = tc - fc;
  const absRow = Math.abs(rowDiff);
  const absCol = Math.abs(colDiff);

  switch (piece) {
    case "♟":
      if (colDiff === 0 && !target) {
        if (rowDiff === 1) return true;

        if (
          rowDiff === 2 &&
          fr === 1 &&
          !board[fr + 1][fc]
        ) {
          return true;
        }
      }

      return (
        absCol === 1 &&
        rowDiff === 1 &&
        target &&
        getPieceColor(target) === "white"
      );

    case "♙":
      if (colDiff === 0 && !target) {
        if (rowDiff === -1) return true;

        if (
          rowDiff === -2 &&
          fr === 6 &&
          !board[fr - 1][fc]
        ) {
          return true;
        }
      }

      return (
        absCol === 1 &&
        rowDiff === -1 &&
        target &&
        getPieceColor(target) === "black"
      );

    case "♞":
    case "♘":
      return (
        (absRow === 2 && absCol === 1) ||
        (absRow === 1 && absCol === 2)
      );

    case "♜":
    case "♖":
      return (
        (fr === tr || fc === tc) &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♝":
    case "♗":
      return (
        absRow === absCol &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♛":
    case "♕":
      return (
        (fr === tr || fc === tc || absRow === absCol) &&
        !isBlocked(board, fr, fc, tr, tc)
      );

    case "♚":
    case "♔":
      return absRow <= 1 && absCol <= 1 && absRow + absCol > 0;

    default:
      return false;
  }
};

const makeMove = (board, move) => {
  const nextBoard = board.map(row => [...row]);

  const captured = nextBoard[move.toRow][move.toCol];

  nextBoard[move.toRow][move.toCol] =
    nextBoard[move.fromRow][move.fromCol];

  nextBoard[move.fromRow][move.fromCol] = null;

  // Automatic queen promotion.
  if (
    nextBoard[move.toRow][move.toCol] === "♙" &&
    move.toRow === 0
  ) {
    nextBoard[move.toRow][move.toCol] = "♕";
  }

  if (
    nextBoard[move.toRow][move.toCol] === "♟" &&
    move.toRow === 7
  ) {
    nextBoard[move.toRow][move.toCol] = "♛";
  }

  return { board: nextBoard, captured };
};

const getLegalMoves = (board, fromRow, fromCol, color) => {
  const moves = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (!isValidMove(board, fromRow, fromCol, row, col, color)) {
        continue;
      }

      const result = makeMove(board, {
        fromRow,
        fromCol,
        toRow: row,
        toCol: col
      });

      if (!isInCheck(result.board, color)) {
        moves.push({ row, col });
      }
    }
  }

  return moves;
};

const getAllValidMoves = (board, color) => {
  const moves = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (
        board[row][col] &&
        getPieceColor(board[row][col]) === color
      ) {
        const pieceMoves = getLegalMoves(board, row, col, color);

        pieceMoves.forEach(move => {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: move.row,
            toCol: move.col
          });
        });
      }
    }
  }

  return moves;
};

const isCheckmate = (board, color) => (
  isInCheck(board, color) &&
  getAllValidMoves(board, color).length === 0
);

const isStalemate = (board, color) => (
  !isInCheck(board, color) &&
  getAllValidMoves(board, color).length === 0
);

// ======================================================
// COMPUTER OPPONENT
// ======================================================

const getAIMove = (board, difficulty) => {
  const moves = getAllValidMoves(board, "black");

  if (!moves.length) return null;

  if (difficulty === "easy") {
    const captures = moves.filter(
      move => board[move.toRow][move.toCol]
    );

    if (captures.length && Math.random() > 0.3) {
      return captures[Math.floor(Math.random() * captures.length)];
    }

    return moves[Math.floor(Math.random() * moves.length)];
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const result = makeMove(board, move);
    let score = result.captured
      ? getPieceValue(result.captured) * (difficulty === "hard" ? 15 : 10)
      : 0;

    score += (
      7 -
      Math.abs(3.5 - move.toCol) -
      Math.abs(3.5 - move.toRow)
    ) * (difficulty === "hard" ? 2 : 1);

    if (isInCheck(result.board, "white")) {
      score += difficulty === "hard" ? 20 : 8;
    }

    if (isCheckmate(result.board, "white")) {
      score += 10000;
    }

    if (difficulty === "hard") {
      const opponentMoves = getAllValidMoves(result.board, "white");

      for (const opponentMove of opponentMoves) {
        if (
          opponentMove.toRow === move.toRow &&
          opponentMove.toCol === move.toCol
        ) {
          score -= getPieceValue(
            board[move.fromRow][move.fromCol]
          ) * 8;
        }
      }
    }

    score += Math.random() * 3;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
};

// ======================================================
// MAIN COMPONENT
// ======================================================

export default function Chess() {
  const navigate = useNavigate();

  const [board, setBoard] = useState(createInitialBoard);
  const [selected, setSelected] = useState(null);
  const [validMoves, setValidMoves] = useState([]);
  const [message, setMessage] = useState("Choose a mode to start");

  const [capturedWhite, setCapturedWhite] = useState([]);
  const [capturedBlack, setCapturedBlack] = useState([]);

  const [gameOver, setGameOver] = useState(false);
  const [difficulty, setDifficulty] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const [currentTurn, setCurrentTurn] = useState("white");
  const [mode, setMode] = useState(null);

  const [onlinePlayers, setOnlinePlayers] = useState([]);
  const [showOnlineList, setShowOnlineList] = useState(false);

  const [incomingInvite, setIncomingInvite] = useState(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  const [opponent, setOpponent] = useState(null);
  const [myColor, setMyColor] = useState("white");
  const [gameId, setGameId] = useState(null);

  const [windowWidth, setWindowWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1024
  );

  const socketRef = useRef(null);
  const myColorRef = useRef("white");
  const gameIdRef = useRef(null);
  const opponentRef = useRef(null);
  const gameOverRef = useRef(false);

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  const token = localStorage.getItem("token");

  useEffect(() => {
    myColorRef.current = myColor;
  }, [myColor]);

  useEffect(() => {
    gameIdRef.current = gameId;
  }, [gameId]);

  useEffect(() => {
    opponentRef.current = opponent;
  }, [opponent]);

  useEffect(() => {
    gameOverRef.current = gameOver;
  }, [gameOver]);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ====================================================
  // START A GAME FROM SERVER EVENT
  // ====================================================

  const applyServerGameStart = (data) => {
    if (!data?.gameId) return;

    const color = data.color === "black" ? "black" : "white";

    gameIdRef.current = data.gameId;
    myColorRef.current = color;
    gameOverRef.current = false;

    setGameId(data.gameId);
    setMode("online");
    setGameStarted(true);
    setBoard(createInitialBoard());
    setMyColor(color);
    setOpponent({
      id: data.opponentId,
      name: data.opponent || "Opponent"
    });
    setCurrentTurn("white");
    setGameOver(false);
    setCapturedWhite([]);
    setCapturedBlack([]);
    setSelected(null);
    setValidMoves([]);
    setIncomingInvite(null);
    setInviteBusy(false);
    setShowOnlineList(false);

    setMessage(
      color === "white"
        ? "Your turn — White"
        : `${data.opponent || "Opponent"}'s turn — White`
    );
  };

  // ====================================================
  // SOCKET CONNECTION AND EVENTS
  // ====================================================

  useEffect(() => {
    if (!token || !user?.id) {
      return undefined;
    }

    const socket = io(BASE_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      timeout: 20000
    });

    socketRef.current = socket;

    const handleConnect = () => {
      // Retains compatibility with the existing portal socket setup.
      socket.emit("join", user.id);

      // Process an invitation saved by an existing portal notification flow.
      const storedInvite = sessionStorage.getItem("chess_invite");

      if (storedInvite) {
        try {
          const invite = JSON.parse(storedInvite);

          if (invite?.fromUserId) {
            setIncomingInvite({
              invitationId: invite.invitationId || null,
              fromUserId: invite.fromUserId,
              fromName: invite.fromName || "ZUCA Member"
            });

            sessionStorage.removeItem("chess_invite");
          }
        } catch (error) {
          console.error("Invalid stored chess invitation:", error);
          sessionStorage.removeItem("chess_invite");
        }
      }
    };

    const handleInviteReceived = (data) => {
      if (!data?.fromUserId) return;

      setIncomingInvite({
        invitationId: data.invitationId || null,
        fromUserId: data.fromUserId,
        fromName: data.fromName || "ZUCA Member"
      });

      setInviteBusy(false);
    };

    const handleGameStart = (data) => {
      applyServerGameStart(data);
    };

    const handleOpponentMove = (data) => {
      if (!data?.gameId || data.gameId !== gameIdRef.current) {
        return;
      }

      if (
        !Array.isArray(data.board) ||
        data.board.length !== 8 ||
        !data.board.every(row => Array.isArray(row) && row.length === 8)
      ) {
        return;
      }

      setBoard(data.board);
      setSelected(null);
      setValidMoves([]);
      setCurrentTurn(myColorRef.current);
      setMessage(
        isInCheck(data.board, myColorRef.current)
          ? "Check! Your turn"
          : "Your turn"
      );

      if (data.captured) {
        const capturedPiece = Array.isArray(data.captured)
          ? data.captured[0]
          : data.captured;

        if (capturedPiece) {
          if (getPieceColor(capturedPiece) === "white") {
            setCapturedWhite(previous => [...previous, capturedPiece]);
          } else {
            setCapturedBlack(previous => [...previous, capturedPiece]);
          }
        }
      }
    };

    const handleGameOver = (data) => {
      if (
        data?.gameId &&
        gameIdRef.current &&
        data.gameId !== gameIdRef.current
      ) {
        return;
      }

      gameOverRef.current = true;

      setGameOver(true);
      setSelected(null);
      setValidMoves([]);

      setMessage(
        `${data?.winner || "Game ended"}${data?.reason ? ` — ${data.reason}` : ""}`
      );
    };

    const handleRematchRequested = (data) => {
      const requestedGameId = data?.gameId || gameIdRef.current;

      if (!requestedGameId || requestedGameId !== gameIdRef.current) {
        return;
      }

      if (!gameOverRef.current) {
        return;
      }

      const accepted = window.confirm(
        `${data.fromName || "Your opponent"} wants a rematch. Accept?`
      );

      if (!accepted) {
        socket.emit("chess_rematch_declined", {
          gameId: requestedGameId
        });

        setMessage("Rematch declined.");
        return;
      }

      // Do not create a local game ID.
      // The backend creates the new ID and sends chess_start to both players.
      socket.emit("chess_rematch_accept", {
        gameId: requestedGameId,
        player1Id: opponentRef.current?.id === user.id
          ? user.id
          : undefined,
        player2Id: opponentRef.current?.id
      });

      setMessage("Starting rematch...");
    };

    const handleRematchDeclined = (data) => {
      if (data?.gameId && data.gameId !== gameIdRef.current) return;

      setMessage("Your opponent declined the rematch.");
    };

    const handleOpponentDisconnected = (data) => {
      if (data?.gameId && data.gameId !== gameIdRef.current) return;

      setMessage(
        data?.message || "Your opponent disconnected."
      );
    };

    const handleInviteError = (data) => {
      setInviteBusy(false);
      setMessage(data?.message || "Unable to send invitation.");
    };

    const handleGeneralError = (data) => {
      setInviteBusy(false);
      setMessage(data?.message || "A chess connection error occurred.");
    };

    const handleInviteSent = () => {
      setInviteBusy(false);
      setMessage("Challenge sent. Waiting for your opponent...");
    };

    const handleForfeitConfirmed = (data) => {
      if (data?.gameId && data.gameId !== gameIdRef.current) return;

      gameOverRef.current = true;
      setGameOver(true);
      setSelected(null);
      setValidMoves([]);
      setMessage("You resigned.");
    };

    socket.on("connect", handleConnect);
    socket.on("chess_invite_received", handleInviteReceived);
    socket.on("chess_start", handleGameStart);
    socket.on("chess_opponent_move", handleOpponentMove);
    socket.on("chess_game_over", handleGameOver);
    socket.on("chess_rematch_requested", handleRematchRequested);
    socket.on("chess_rematch_declined", handleRematchDeclined);
    socket.on("chess_opponent_disconnected", handleOpponentDisconnected);
    socket.on("chess_invite_error", handleInviteError);
    socket.on("chess_error", handleGeneralError);
    socket.on("chess_invite_sent", handleInviteSent);
    socket.on("chess_forfeit_confirmed", handleForfeitConfirmed);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("chess_invite_received", handleInviteReceived);
      socket.off("chess_start", handleGameStart);
      socket.off("chess_opponent_move", handleOpponentMove);
      socket.off("chess_game_over", handleGameOver);
      socket.off("chess_rematch_requested", handleRematchRequested);
      socket.off("chess_rematch_declined", handleRematchDeclined);
      socket.off("chess_opponent_disconnected", handleOpponentDisconnected);
      socket.off("chess_invite_error", handleInviteError);
      socket.off("chess_error", handleGeneralError);
      socket.off("chess_invite_sent", handleInviteSent);
      socket.off("chess_forfeit_confirmed", handleForfeitConfirmed);

      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [token, user?.id]);

  // ====================================================
  // ACCEPT OR DECLINE INCOMING INVITATION
  // ====================================================

  const acceptInvitation = () => {
    if (!incomingInvite || inviteBusy) return;

    const socket = socketRef.current;

    if (!socket?.connected) {
      setMessage("Connection lost. Please reconnect and try again.");
      return;
    }

    setInviteBusy(true);

    socket.emit("chess_accept", {
      invitationId: incomingInvite.invitationId || undefined,
      player1Id: incomingInvite.fromUserId,
      player2Id: user.id
    });

    setMessage("Invitation accepted. Starting game...");
    setIncomingInvite(null);
  };

  const declineInvitation = () => {
    setIncomingInvite(null);
    setInviteBusy(false);
    setMessage("Invitation declined.");
  };

  // ====================================================
  // COMPUTER TURN
  // ====================================================

  useEffect(() => {
    if (
      mode !== "ai" ||
      !gameStarted ||
      gameOver ||
      currentTurn !== "black" ||
      aiThinking
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setAiThinking(true);

      const move = getAIMove(board, difficulty);

      if (!move) {
        if (isInCheck(board, "black")) {
          setMessage("Checkmate! You win!");
        } else {
          setMessage("Draw! Stalemate.");
        }

        gameOverRef.current = true;
        setGameOver(true);
        setAiThinking(false);
        return;
      }

      const result = makeMove(board, move);
      const nextBoard = result.board;

      if (result.captured) {
        setCapturedWhite(previous => [
          ...previous,
          result.captured
        ]);
      }

      setBoard(nextBoard);
      setSelected(null);
      setValidMoves([]);

      if (isCheckmate(nextBoard, "white")) {
        setMessage("Checkmate! Black wins!");
        gameOverRef.current = true;
        setGameOver(true);
      } else if (isStalemate(nextBoard, "white")) {
        setMessage("Draw! Stalemate.");
        gameOverRef.current = true;
        setGameOver(true);
      } else {
        setCurrentTurn("white");

        setMessage(
          isInCheck(nextBoard, "white")
            ? "Check! Your turn — White"
            : "Your turn — White"
        );
      }

      setAiThinking(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [
    currentTurn,
    mode,
    gameStarted,
    gameOver,
    aiThinking,
    board,
    difficulty
  ]);

  // ====================================================
  // PLAYER MOVEMENT
  // ====================================================

  const handleClick = (row, col) => {
    if (gameOver || aiThinking || !gameStarted) return;

    if (mode === "ai" && currentTurn !== "white") return;

    if (
      mode === "online" &&
      currentTurn !== myColorRef.current
    ) {
      return;
    }

    const playerColor = mode === "ai"
      ? "white"
      : myColorRef.current;

    const piece = board[row][col];

    if (!selected) {
      if (piece && getPieceColor(piece) === playerColor) {
        setSelected({ row, col });
        setValidMoves(getLegalMoves(board, row, col, playerColor));
      }

      return;
    }

    // Select another piece belonging to the current player.
    if (piece && getPieceColor(piece) === playerColor) {
      setSelected({ row, col });
      setValidMoves(getLegalMoves(board, row, col, playerColor));
      return;
    }

    const valid = validMoves.some(
      move => move.row === row && move.col === col
    );

    if (!valid) {
      setSelected(null);
      setValidMoves([]);
      return;
    }

    const move = {
      fromRow: selected.row,
      fromCol: selected.col,
      toRow: row,
      toCol: col
    };

    const result = makeMove(board, move);
    const nextBoard = result.board;
    const captured = result.captured;

    if (captured) {
      if (getPieceColor(captured) === "white") {
        setCapturedWhite(previous => [...previous, captured]);
      } else {
        setCapturedBlack(previous => [...previous, captured]);
      }
    }

    setBoard(nextBoard);
    setSelected(null);
    setValidMoves([]);

    // ---------------- AI GAME ----------------

    if (mode === "ai") {
      if (isCheckmate(nextBoard, "black")) {
        gameOverRef.current = true;
        setMessage("Checkmate! You win!");
        setGameOver(true);
      } else if (isStalemate(nextBoard, "black")) {
        gameOverRef.current = true;
        setMessage("Draw! Stalemate.");
        setGameOver(true);
      } else {
        setCurrentTurn("black");

        setMessage(
          isInCheck(nextBoard, "black")
            ? "Check! Computer thinking..."
            : "Computer thinking..."
        );
      }

      return;
    }

    // ---------------- ONLINE GAME ----------------

    const activeGameId = gameIdRef.current;
    const activeOpponent = opponentRef.current;

    if (!activeGameId || !activeOpponent?.id) {
      setMessage("The online game connection is unavailable.");
      return;
    }

    const nextColor = playerColor === "white" ? "black" : "white";

    setCurrentTurn(nextColor);

    setMessage(
      isInCheck(nextBoard, nextColor)
        ? "Check! Opponent's turn"
        : `${activeOpponent.name}'s turn`
    );

    socketRef.current?.emit("chess_move", {
      gameId: activeGameId,
      board: nextBoard,
      captured
    });

    if (isCheckmate(nextBoard, nextColor)) {
      gameOverRef.current = true;
      setGameOver(true);
      setMessage("You win! Checkmate!");

      socketRef.current?.emit("chess_game_over", {
        gameId: activeGameId,
        winner: user.fullName || "White",
        reason: "Checkmate"
      });
    } else if (isStalemate(nextBoard, nextColor)) {
      gameOverRef.current = true;
      setGameOver(true);
      setMessage("Draw! Stalemate.");

      socketRef.current?.emit("chess_game_over", {
        gameId: activeGameId,
        winner: "Draw",
        reason: "Stalemate"
      });
    }
  };

  // ====================================================
  // START COMPUTER GAME
  // ====================================================

  const startAI = (level) => {
    setMode("ai");
    setDifficulty(level);
    setGameStarted(true);
    setBoard(createInitialBoard());
    setSelected(null);
    setValidMoves([]);
    setCapturedWhite([]);
    setCapturedBlack([]);
    gameOverRef.current = false;
    setGameOver(false);
    setCurrentTurn("white");
    setAiThinking(false);
    setOpponent(null);
    setGameId(null);
    gameIdRef.current = null;
    setMessage("Your turn — White");
  };

  // ====================================================
  // ONLINE PLAYER LIST
  // ====================================================

  const showOnline = () => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      setMessage("Not connected. Please try again.");
      return;
    }

    setOnlinePlayers([]);
    setShowOnlineList(true);

    socket.emit("chess_get_online");
  };

  // ====================================================
  // CHALLENGE PLAYER
  // ====================================================

  const challengePlayer = (playerId) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      setMessage("Not connected. Please try again.");
      return;
    }

    if (!playerId || playerId === user.id) return;

    setInviteBusy(true);

    socket.emit("chess_invite", {
      toUserId: playerId,
      fromName: user.fullName || "ZUCA Member"
    });

    setShowOnlineList(false);
    setMessage("Sending chess challenge...");
  };

  // ====================================================
  // FORFEIT
  // ====================================================

  const forfeit = () => {
    if (!opponent || !gameIdRef.current || gameOver) return;

    const confirmed = window.confirm(
      "Are you sure you want to resign this chess game?"
    );

    if (!confirmed) return;

    socketRef.current?.emit("chess_forfeit", {
      gameId: gameIdRef.current
    });

    gameOverRef.current = true;
    setGameOver(true);
    setSelected(null);
    setValidMoves([]);
    setMessage("You resigned.");
  };

  // ====================================================
  // REMATCH
  // ====================================================

  const rematch = () => {
    if (!opponent || !gameIdRef.current || !gameOver) return;

    socketRef.current?.emit("chess_rematch", {
      gameId: gameIdRef.current,
      fromName: user.fullName || "ZUCA Member"
    });

    setMessage("Rematch request sent...");
  };

  // ====================================================
  // RESET / LEAVE
  // ====================================================

  const reset = () => {
    setMode(null);
    setGameStarted(false);
    setDifficulty(null);
    setBoard(createInitialBoard());
    setSelected(null);
    setValidMoves([]);
    setCapturedWhite([]);
    setCapturedBlack([]);
    gameOverRef.current = false;
    setGameOver(false);
    setAiThinking(false);
    setMessage("Choose a mode to start");
    setOpponent(null);
    opponentRef.current = null;
    setGameId(null);
    gameIdRef.current = null;
    myColorRef.current = "white";
    setMyColor("white");
    setCurrentTurn("white");
  };

  // ====================================================
  // ONLINE PLAYER LIST RESPONSE
  // ====================================================

  useEffect(() => {
    const socket = socketRef.current;

    if (!socket) return undefined;

    const handleOnlineList = (list) => {
      if (!Array.isArray(list)) {
        setOnlinePlayers([]);
        return;
      }

      setOnlinePlayers(
        list.filter(player => player.userId !== user.id)
      );
    };

    socket.on("chess_online_list", handleOnlineList);

    return () => {
      socket.off("chess_online_list", handleOnlineList);
    };
  }, [user.id]);

  // ====================================================
  // RESPONSIVE BOARD SIZE
  // ====================================================

  const isMobile = windowWidth <= 768;

  const sq = isMobile
    ? Math.max(30, Math.min(windowWidth - 40, 448) / 8)
    : 56;

  // ====================================================
  // MODALS
  // Render through document.body to avoid mobile side-rail
  // stacking-context problems.
  // ====================================================

  const modals = typeof document !== "undefined"
    ? createPortal(
        <>
          {showOnlineList && (
            <div
              style={s.modalOverlay}
              onClick={() => setShowOnlineList(false)}
            >
              <div
                style={s.modal}
                onClick={event => event.stopPropagation()}
              >
                <div style={s.modalHeader}>
                  <div>
                    <h3 style={s.modalTitle}>Online Players</h3>
                    <p style={s.modalSubtitle}>
                      Select a member to challenge
                    </p>
                  </div>

                  <button
                    onClick={() => setShowOnlineList(false)}
                    style={s.modalCloseIcon}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>

                {onlinePlayers.length === 0 ? (
                  <div style={s.emptyPlayers}>
                    <div style={s.emptyIcon}>♟</div>
                    <p style={s.modalEmpty}>
                      No other players are currently online.
                    </p>

                    <button
                      onClick={() => {
                        socketRef.current?.emit("chess_get_online");
                      }}
                      style={s.refreshBtn}
                    >
                      Refresh players
                    </button>
                  </div>
                ) : (
                  <div style={s.playerList}>
                    {onlinePlayers.map(player => (
                      <div
                        key={player.userId}
                        style={s.playerRow}
                      >
                        <div style={s.playerInfo}>
                          {player.profileImage ? (
                            <img
                              src={player.profileImage}
                              alt=""
                              style={s.avatar}
                            />
                          ) : (
                            <div style={s.avatarFallback}>
                              {player.fullName?.charAt(0)?.toUpperCase() || "?"}
                            </div>
                          )}

                          <div style={{ minWidth: 0 }}>
                            <div style={s.playerName}>
                              {player.fullName || "Unknown"}
                            </div>

                            {player.membership && (
                              <div style={s.membership}>
                                {player.membership}
                              </div>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => challengePlayer(player.userId)}
                          style={s.challengeBtn}
                          disabled={inviteBusy}
                        >
                          Challenge
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setShowOnlineList(false)}
                  style={s.closeBtn}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {incomingInvite && (
            <div style={s.modalOverlay}>
              <div
                style={s.inviteModal}
                onClick={event => event.stopPropagation()}
              >
                <div style={s.inviteIcon}>♟</div>

                <h3 style={s.inviteTitle}>
                  Chess Invitation
                </h3>

                <p style={s.inviteDescription}>
                  <strong>{incomingInvite.fromName}</strong> has challenged
                  you to an online chess game.
                </p>

                <div style={s.inviteActions}>
                  <button
                    onClick={declineInvitation}
                    disabled={inviteBusy}
                    style={s.declineBtn}
                  >
                    Decline
                  </button>

                  <button
                    onClick={acceptInvitation}
                    disabled={inviteBusy}
                    style={s.acceptBtn}
                  >
                    {inviteBusy ? "Please wait..." : "Accept"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body
      )
    : null;

  // ====================================================
  // MODE SELECTION SCREEN
  // ====================================================

  if (!gameStarted) {
    return (
      <>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={s.container}
        >
          <div style={s.headerRow}>
            <button
              onClick={() => navigate("/games")}
              style={s.pillBtn}
            >
              ← Games
            </button>

            <div>
              <h1 style={s.title}>Chess</h1>
              <p style={s.sub}>Choose a mode</p>
            </div>
          </div>

          <div style={s.modeContainer}>
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setMode("ai")}
              style={{
                ...s.modeCard,
                borderColor: mode === "ai" ? "#1d4ed8" : "#cbd5e1"
              }}
            >
              <span style={s.modeIcon}>♟</span>

              <div>
                <h3 style={s.modeTitle}>Play vs ZUCA</h3>
                <p style={s.modeDesc}>
                  Challenge the computer
                </p>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={showOnline}
              style={{
                ...s.modeCard,
                borderColor: "#3b82f6"
              }}
            >
              <span style={s.modeIcon}>Online</span>

              <div>
                <h3 style={s.modeTitle}>Play Online</h3>
                <p style={s.modeDesc}>
                  Challenge another ZUCA member
                </p>
              </div>
            </motion.div>
          </div>

          {mode === "ai" && (
            <div style={s.diffContainer}>
              <h2 style={s.diffTitle}>Choose Difficulty</h2>

              {[
                {
                  l: "easy",
                  c: "#16a34a",
                  n: "Easy",
                  d: "A relaxed game"
                },
                {
                  l: "medium",
                  c: "#d97706",
                  n: "Medium",
                  d: "More strategic moves"
                },
                {
                  l: "hard",
                  c: "#dc2626",
                  n: "Hard",
                  d: "A tougher opponent"
                }
              ].map(level => (
                <motion.div
                  key={level.l}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => startAI(level.l)}
                  style={{
                    ...s.diffCard,
                    borderColor: level.c
                  }}
                >
                  <span style={s.diffIcon}>{level.n}</span>

                  <div>
                    <h3 style={s.diffName}>{level.n}</h3>
                    <p style={s.diffDesc}>{level.d}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {message !== "Choose a mode to start" && (
            <p style={s.feedbackText}>{message}</p>
          )}
        </motion.div>

        {modals}
      </>
    );
  }

  // ====================================================
  // GAME SCREEN
  // ====================================================

  const whiteTurn = currentTurn === "white";

  const playerTurn = mode === "ai"
    ? whiteTurn
    : currentTurn === myColor;

  const whiteCheck = isInCheck(board, "white");
  const blackCheck = isInCheck(board, "black");

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={s.container}
      >
        <div style={s.headerRow}>
          <button onClick={reset} style={s.pillBtn}>
            ← Back
          </button>

          <div>
            <h1 style={s.title}>Chess</h1>

            <p style={s.sub}>
              {mode === "ai"
                ? `Playing against ZUCA (${difficulty})`
                : opponent
                  ? `Playing against ${opponent.name}`
                  : "Online game"}
            </p>
          </div>
        </div>

        <div
          style={{
            ...s.statusBar,
            background: gameOver
              ? "#fef2f2"
              : message.toLowerCase().includes("check")
                ? "#fffbeb"
                : aiThinking
                  ? "#eff6ff"
                  : "#f0fdf4",
            borderColor: gameOver
              ? "#ef4444"
              : message.toLowerCase().includes("check")
                ? "#d97706"
                : aiThinking
                  ? "#3b82f6"
                  : "#16a34a"
          }}
        >
          <span style={s.statusText}>{message}</span>
        </div>

        {mode === "online" && (
          <div style={s.gameInfo}>
            <div style={s.playerBadge}>
              <span style={s.playerBadgeLabel}>You play</span>
              <strong>{myColor.toUpperCase()}</strong>
            </div>

            <div style={s.playerBadge}>
              <span style={s.playerBadgeLabel}>Opponent</span>
              <strong>{opponent?.name || "Waiting..."}</strong>
            </div>
          </div>
        )}

        <div style={s.capturePanel}>
          <div style={s.captureRow}>
            <span style={s.captureLabel}>White pieces captured</span>
            <span style={s.capturePieces}>
              {capturedWhite.length ? capturedWhite.join(" ") : "—"}
            </span>
          </div>

          <div style={s.captureRow}>
            <span style={s.captureLabel}>Black pieces captured</span>
            <span style={s.capturePieces}>
              {capturedBlack.length ? capturedBlack.join(" ") : "—"}
            </span>
          </div>
        </div>

        <div
          style={{
            ...s.boardOuter,
            width: sq * 8 + 6,
            maxWidth: "calc(100vw - 24px)"
          }}
        >
          <div style={s.boardInner}>
            {board.map((row, rowIndex) => (
              <div key={rowIndex} style={s.boardRow}>
                {row.map((piece, colIndex) => {
                  const isDark = (rowIndex + colIndex) % 2 === 1;

                  const isSelected =
                    selected?.row === rowIndex &&
                    selected?.col === colIndex;

                  const isValid = validMoves.some(
                    move =>
                      move.row === rowIndex &&
                      move.col === colIndex
                  );

                  const isKingInCheck =
                    (piece === "♔" && whiteCheck) ||
                    (piece === "♚" && blackCheck);

                  const canClick =
                    !gameOver &&
                    !aiThinking &&
                    playerTurn;

                  return (
                    <div
                      key={colIndex}
                      onClick={() => handleClick(rowIndex, colIndex)}
                      style={{
                        ...s.square,
                        width: sq,
                        height: sq,
                        background: isSelected
                          ? "#fbbf24"
                          : isKingInCheck
                            ? "#f87171"
                            : isValid
                              ? piece
                                ? "#fecaca"
                                : "#bbf7d0"
                              : isDark
                                ? "#94a3b8"
                                : "#f1f5f9",
                        cursor: canClick ? "pointer" : "default"
                      }}
                    >
                      {colIndex === 0 && (
                        <span style={s.coord}>
                          {8 - rowIndex}
                        </span>
                      )}

                      {rowIndex === 7 && (
                        <span style={s.fileCoord}>
                          {String.fromCharCode(97 + colIndex)}
                        </span>
                      )}

                      {isValid && !piece && (
                        <span style={s.validDot} />
                      )}

                      {isValid && piece && (
                        <span style={s.validCapture} />
                      )}

                      <span
                        style={{
                          ...s.piece,
                          fontSize: Math.max(sq * 0.64, 19),
                          color: getPieceColor(piece) === "white"
                            ? "#ffffff"
                            : "#172033",
                          textShadow: getPieceColor(piece) === "white"
                            ? "0 1px 2px rgba(0,0,0,0.75)"
                            : "0 1px 1px rgba(255,255,255,0.35)"
                        }}
                      >
                        {piece}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div style={s.turnIndicator}>
          <span
            style={{
              ...s.turnDot,
              background: playerTurn ? "#16a34a" : "#94a3b8"
            }}
          />

          {gameOver
            ? "Game finished"
            : playerTurn
              ? "Your turn"
              : mode === "ai"
                ? "Computer's turn"
                : "Opponent's turn"}
        </div>

        <div style={s.controls}>
          {mode === "online" && !gameOver && (
            <button
              onClick={forfeit}
              style={s.dangerBtn}
            >
              Resign
            </button>
          )}

          {mode === "online" && gameOver && (
            <button
              onClick={rematch}
              style={s.ctrlBtn}
            >
              Request Rematch
            </button>
          )}

          <button
            onClick={reset}
            style={s.secondaryBtn}
          >
            Leave Game
          </button>
        </div>
      </motion.div>

      {modals}
    </>
  );
}

// ======================================================
// STYLES
// ======================================================

const s = {
  container: {
    minHeight: "100vh",
    boxSizing: "border-box",
    background: "#f8fafc",
    padding: "16px",
    fontFamily: "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    width: "100%",
    overflowX: "hidden"
  },

  headerRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "16px",
    width: "100%",
    maxWidth: "600px",
    flexWrap: "wrap"
  },

  pillBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 14px",
    background: "white",
    border: "1px solid #cbd5e1",
    borderRadius: "50px",
    color: "#475569",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  title: {
    fontSize: "clamp(19px,5vw,25px)",
    fontWeight: "750",
    color: "#172033",
    margin: 0
  },

  sub: {
    fontSize: "12px",
    color: "#64748b",
    margin: "3px 0 0"
  },

  statusBar: {
    boxSizing: "border-box",
    padding: "11px 16px",
    borderRadius: "10px",
    border: "1px solid",
    marginBottom: "12px",
    width: "100%",
    maxWidth: "500px",
    display: "flex",
    justifyContent: "center",
    minHeight: "42px"
  },

  statusText: {
    fontSize: "13px",
    fontWeight: "650",
    color: "#1e293b",
    textAlign: "center",
    lineHeight: 1.5
  },

  gameInfo: {
    width: "100%",
    maxWidth: "500px",
    display: "flex",
    gap: "8px",
    marginBottom: "10px"
  },

  playerBadge: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    padding: "9px 12px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "9px",
    overflow: "hidden"
  },

  playerBadgeLabel: {
    fontSize: "10px",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: "0.5px"
  },

  capturePanel: {
    width: "100%",
    maxWidth: "500px",
    marginBottom: "10px",
    display: "flex",
    flexDirection: "column",
    gap: "5px"
  },

  captureRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minHeight: "24px"
  },

  captureLabel: {
    minWidth: "145px",
    fontSize: "11px",
    color: "#64748b",
    fontWeight: "600"
  },

  capturePieces: {
    fontSize: "17px",
    color: "#334155",
    overflowWrap: "anywhere"
  },

  boardOuter: {
    boxSizing: "border-box",
    borderRadius: "5px",
    overflow: "hidden",
    boxShadow: "0 8px 28px rgba(15,23,42,0.17)",
    border: "3px solid #334155",
    flexShrink: 0
  },

  boardInner: {
    display: "flex",
    flexDirection: "column"
  },

  boardRow: {
    display: "flex"
  },

  square: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    transition: "background 0.12s",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent"
  },

  coord: {
    position: "absolute",
    top: 2,
    left: 3,
    fontSize: "9px",
    fontWeight: "700",
    color: "#334155",
    opacity: 0.65,
    pointerEvents: "none"
  },

  fileCoord: {
    position: "absolute",
    bottom: 1,
    right: 3,
    fontSize: "9px",
    fontWeight: "700",
    color: "#334155",
    opacity: 0.65,
    pointerEvents: "none"
  },

  piece: {
    cursor: "inherit",
    userSelect: "none",
    lineHeight: 1,
    zIndex: 1
  },

  validDot: {
    position: "absolute",
    width: "23%",
    height: "23%",
    borderRadius: "50%",
    background: "rgba(22,101,52,0.4)"
  },

  validCapture: {
    position: "absolute",
    inset: "4px",
    border: "3px solid rgba(185,28,28,0.5)",
    borderRadius: "50%"
  },

  turnIndicator: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    marginTop: "13px",
    fontSize: "12px",
    fontWeight: "650",
    color: "#475569"
  },

  turnDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%"
  },

  controls: {
    marginTop: "15px",
    display: "flex",
    gap: "9px",
    flexWrap: "wrap",
    justifyContent: "center"
  },

  ctrlBtn: {
    padding: "10px 18px",
    color: "white",
    background: "#1d4ed8",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "650",
    cursor: "pointer"
  },

  dangerBtn: {
    padding: "10px 18px",
    color: "white",
    background: "#dc2626",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "650",
    cursor: "pointer"
  },

  secondaryBtn: {
    padding: "10px 18px",
    color: "#334155",
    background: "#e2e8f0",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "650",
    cursor: "pointer"
  },

  modeContainer: {
    maxWidth: "400px",
    width: "100%",
    marginTop: "20px"
  },

  modeCard: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "17px",
    background: "white",
    borderRadius: "12px",
    border: "1px solid",
    marginBottom: "11px",
    cursor: "pointer",
    textAlign: "left"
  },

  modeIcon: {
    fontSize: "23px",
    fontWeight: "750",
    color: "#334155",
    minWidth: "48px",
    textAlign: "center"
  },

  modeTitle: {
    fontSize: "15px",
    fontWeight: "700",
    color: "#1e293b",
    margin: "0 0 4px"
  },

  modeDesc: {
    fontSize: "12px",
    color: "#64748b",
    margin: 0
  },

  diffContainer: {
    textAlign: "center",
    maxWidth: "380px",
    width: "100%",
    marginTop: "20px"
  },

  diffTitle: {
    fontSize: "20px",
    fontWeight: "750",
    color: "#1e293b",
    marginBottom: "16px"
  },

  diffCard: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "15px",
    background: "white",
    borderRadius: "11px",
    border: "1px solid",
    marginBottom: "10px",
    cursor: "pointer",
    textAlign: "left"
  },

  diffIcon: {
    fontSize: "13px",
    fontWeight: "750",
    minWidth: "58px",
    color: "#334155"
  },

  diffName: {
    fontSize: "14px",
    fontWeight: "700",
    color: "#1e293b",
    margin: "0 0 3px"
  },

  diffDesc: {
    fontSize: "12px",
    color: "#64748b",
    margin: 0
  },

  feedbackText: {
    marginTop: "18px",
    fontSize: "13px",
    color: "#475569",
    textAlign: "center"
  },

  // All modals are portalled to document.body.
  modalOverlay: {
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100vh",
    height: "100dvh",
    background: "rgba(15,23,42,0.68)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2147483000,
    padding: "16px",
    boxSizing: "border-box",
    overflowY: "auto",
    isolation: "isolate"
  },

  modal: {
    background: "white",
    borderRadius: "15px",
    padding: "20px",
    maxWidth: "390px",
    width: "100%",
    maxHeight: "min(80vh, 620px)",
    maxHeight: "min(80dvh, 620px)",
    overflowY: "auto",
    position: "relative",
    boxSizing: "border-box",
    boxShadow: "0 20px 60px rgba(0,0,0,0.25)"
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "12px",
    marginBottom: "16px"
  },

  modalTitle: {
    fontSize: "18px",
    fontWeight: "750",
    color: "#172033",
    margin: "0 0 4px"
  },

  modalSubtitle: {
    fontSize: "12px",
    color: "#64748b",
    margin: 0
  },

  modalCloseIcon: {
    border: "none",
    background: "#f1f5f9",
    color: "#475569",
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    fontSize: "22px",
    lineHeight: 1,
    cursor: "pointer",
    flexShrink: 0
  },

  emptyPlayers: {
    textAlign: "center",
    padding: "20px 10px"
  },

  emptyIcon: {
    fontSize: "35px",
    color: "#64748b",
    marginBottom: "8px"
  },

  modalEmpty: {
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6
  },

  refreshBtn: {
    marginTop: "10px",
    padding: "9px 15px",
    border: "1px solid #cbd5e1",
    background: "white",
    color: "#1d4ed8",
    borderRadius: "7px",
    fontWeight: "650",
    cursor: "pointer"
  },

  playerList: {
    display: "flex",
    flexDirection: "column",
    gap: "3px"
  },

  playerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    padding: "11px 4px",
    borderBottom: "1px solid #e2e8f0"
  },

  playerInfo: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0
  },

  avatar: {
    width: "39px",
    height: "39px",
    borderRadius: "50%",
    objectFit: "cover",
    flexShrink: 0
  },

  avatarFallback: {
    width: "39px",
    height: "39px",
    borderRadius: "50%",
    background: "#1e3a5f",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "15px",
    fontWeight: "750",
    flexShrink: 0
  },

  playerName: {
    fontWeight: "650",
    fontSize: "13px",
    color: "#1e293b",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },

  membership: {
    fontSize: "10px",
    color: "#94a3b8",
    marginTop: "3px"
  },

  challengeBtn: {
    color: "white",
    background: "#1d4ed8",
    border: "none",
    borderRadius: "7px",
    padding: "8px 11px",
    fontWeight: "650",
    fontSize: "11px",
    whiteSpace: "nowrap",
    cursor: "pointer",
    flexShrink: 0
  },

  closeBtn: {
    marginTop: "16px",
    width: "100%",
    padding: "10px",
    background: "#f1f5f9",
    color: "#334155",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: "650"
  },

  inviteModal: {
    background: "white",
    borderRadius: "16px",
    padding: "26px 22px",
    maxWidth: "360px",
    width: "100%",
    boxSizing: "border-box",
    textAlign: "center",
    boxShadow: "0 20px 60px rgba(0,0,0,0.25)"
  },

  inviteIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "50%",
    margin: "0 auto 15px",
    background: "#eff6ff",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "29px"
  },

  inviteTitle: {
    fontSize: "19px",
    fontWeight: "750",
    color: "#172033",
    margin: "0 0 10px"
  },

  inviteDescription: {
    fontSize: "13px",
    color: "#64748b",
    lineHeight: 1.7,
    margin: "0 0 22px"
  },

  inviteActions: {
    display: "flex",
    gap: "10px"
  },

  declineBtn: {
    flex: 1,
    padding: "11px",
    background: "#f1f5f9",
    color: "#334155",
    border: "none",
    borderRadius: "8px",
    fontWeight: "650",
    cursor: "pointer"
  },

  acceptBtn: {
    flex: 1,
    padding: "11px",
    background: "#1d4ed8",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "650",
    cursor: "pointer"
  }
};
