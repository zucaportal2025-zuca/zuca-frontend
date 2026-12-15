import { createContext, useContext, useState, useCallback, useRef } from "react";

const FloatingPlayerContext = createContext(null);

export function FloatingPlayerProvider({ children }) {
  const [video, setVideo] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState(() => {
    try {
      const saved = localStorage.getItem("yt_float_pos");
      if (saved) return JSON.parse(saved);
    } catch {}
    return { x: 20, y: 20 };
  });
  const dragRef = useRef(null);
  const lastTimeRef = useRef(0);

  const openFloating = useCallback((v) => {
    setVideo((prev) => {
      if (
        prev &&
        prev.id === v.id &&
        (prev._startAt || 0) === (v._startAt || 0)
      ) return prev;
      return v;
    });
    setIsVisible(true);
    setIsMinimized(false);
  }, []);

  const closeFloating = useCallback(() => {
    setIsVisible(false);
    setVideo(null);
  }, []);

  const minimize = useCallback(() => setIsMinimized(true), []);
  const expand = useCallback(() => setIsMinimized(false), []);

  const setLastTime = useCallback((t) => {
    lastTimeRef.current = t || 0;
  }, []);

  const getLastTime = useCallback(() => lastTimeRef.current, []);

  const onDragStart = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: position.x,
      origY: position.y,
    };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  };

  const onDragMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPosition({
      x: Math.max(0, dragRef.current.origX - dx),
      y: Math.max(0, dragRef.current.origY - dy),
    });
  };

  const onDragEnd = (e) => {
    dragRef.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    try {
      localStorage.setItem("yt_float_pos", JSON.stringify(position));
    } catch {}
  };

  return (
    <FloatingPlayerContext.Provider
      value={{
        video, isVisible, isMinimized, position,
        openFloating, closeFloating, minimize, expand,
        onDragStart, onDragMove, onDragEnd,
        setLastTime, getLastTime,
      }}
    >
      {children}
    </FloatingPlayerContext.Provider>
  );
}

export const useFloatingPlayer = () => {
  const ctx = useContext(FloatingPlayerContext);
  if (!ctx) throw new Error("useFloatingPlayer must be used inside FloatingPlayerProvider");
  return ctx;
};