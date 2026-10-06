import { useState, useRef, useEffect } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolShell from "../shell/ToolShell";
import { readAsArrayBuffer, readAsDataURL } from "../lib/readFile";
import { withSuffix } from "../lib/download";

// ---------- helpers -----------------------------------------------------
const FONT_CSS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_SIZE_DEFAULT = 24;

export default function FillSignTool() {
  const [files, setFiles] = useState([]);
  const [items, setItems] = useState([]);   // { id, type, x, y, text, size, color }
  const [mode, setMode] = useState("text");  // "text" | "sign"
  const [canvasSize, setCanvasSize] = useState({ w: 400, h: 560 });

  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const drawingRef = useRef(false);
  const signatureCanvasRef = useRef(null);
  const [showSignPad, setShowSignPad] = useState(false);

  // Reset items when file changes
  useEffect(() => {
    setItems([]);
  }, [files]);

  // Render the PDF page as the background, then draw all items on top
  useEffect(() => {
    if (!files[0] || !canvasRef.current) return;
    let cancelled = false;

    async function draw() {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");

      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();

        const buf = await readAsArrayBuffer(files[0]);
        if (cancelled) return;
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const page = await pdf.getPage(1);
        if (cancelled) return;

        const viewport = page.getViewport({ scale: 1 });
        const maxW = 460;
        const scale = Math.min(maxW / viewport.width, 1);
        const scaled = page.getViewport({ scale });

        canvas.width = scaled.width;
        canvas.height = scaled.height;
        setCanvasSize({ w: canvas.width, h: canvas.height });

        await page.render({ canvasContext: ctx, viewport: scaled }).promise;
        if (cancelled) return;

        // Draw overlay items
        items.forEach((item) => {
          if (item.type === "text") {
            ctx.font = `bold ${item.size}px ${FONT_CSS}`;
            ctx.fillStyle = item.color;
            ctx.textBaseline = "top";
            ctx.fillText(item.text || "Tap to edit", item.x, item.y);
          } else if (item.type === "sign" && item.dataUrl) {
            // Draw signature image
            const img = new Image();
            img.src = item.dataUrl;
            // drawImage needs the image loaded — for the preview we just skip
            // the async and rely on the signature overlay being already cached
          }
        });
      } catch (e) {
        console.error("Fill & Sign render error:", e);
      }
    }

    draw();
    return () => { cancelled = true; };
  }, [files, items]);

  // ---------- canvas click: add item at click position ----------
  const onCanvasClick = (e) => {
    if (dragRef.current) return;    // ignore clicks during a drag
    if (!files[0]) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (mode === "text") {
      const id = Date.now();
      setItems((prev) => [
        ...prev,
        {
          id,
          type: "text",
          x,
          y,
          text: "Click to type",
          size: FONT_SIZE_DEFAULT,
          color: "#0f172a",
        },
      ]);
    } else if (mode === "sign") {
      setShowSignPad(true);
      // Store click position for when the signature is ready
      window.__signClickPos = { x, y };
    }
  };

  // ---------- drag items ----------
  const onItemMouseDown = (e, id) => {
    e.stopPropagation();
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const rect = canvasRef.current.getBoundingClientRect();
    dragRef.current = {
      id,
      offsetX: e.clientX - rect.left - item.x,
      offsetY: e.clientY - rect.top - item.y,
      moved: false,
    };
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      dragRef.current.moved = true;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left - dragRef.current.offsetX;
      const y = e.clientY - rect.top - dragRef.current.offsetY;
      setItems((prev) =>
        prev.map((it) =>
          it.id === dragRef.current.id ? { ...it, x, y } : it
        )
      );
    };
    const onUp = () => {
      if (dragRef.current) {
        // Delay resetting so onCanvasClick ignores the release
        setTimeout(() => { dragRef.current = null; }, 30);
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  // ---------- signature drawing ----------
  const startDraw = (e) => {
    drawingRef.current = true;
    const canvas = signatureCanvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };
  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    const canvas = signatureCanvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };
  const endDraw = () => {
    drawingRef.current = false;
  };
  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  const saveSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const pos = window.__signClickPos || { x: 40, y: 40 };

    const id = Date.now();
    setItems((prev) => [
      ...prev,
      { id, type: "sign", x: pos.x, y: pos.y, dataUrl, width: 160, height: 60 },
    ]);
    setShowSignPad(false);
  };

  // ---------- edit item ----------
  const editItem = (id) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (item.type === "text") {
      const next = window.prompt("Edit text:", item.text);
      if (next !== null) {
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, text: next } : it))
        );
      }
    }
  };
  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  // ---------- process: bake items into the PDF ----------
  const process = async ([file]) => {
    const buf = await readAsArrayBuffer(file);
    const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
    const page = pdf.getPage(0);
    const { width: pw, height: ph } = page.getSize();

    const helv = await pdf.embedFont(StandardFonts.HelveticaBold);

    // canvas is at scale = canvasSize.w / pw
    const scale = canvasSize.w / pw;

    for (const item of items) {
      const pdfX = item.x / scale;
      const pdfY = ph - (item.y / scale) - (item.size / scale);

      if (item.type === "text") {
        const hex = item.color.replace("#", "");
        const r = parseInt(hex.slice(0, 2), 16) / 255;
        const g = parseInt(hex.slice(2, 4), 16) / 255;
        const b = parseInt(hex.slice(4, 6), 16) / 255;

        page.drawText(item.text || "", {
          x: pdfX,
          y: pdfY,
          size: item.size / scale,
          font: helv,
          color: rgb(r, g, b),
        });
      } else if (item.type === "sign" && item.dataUrl) {
        const bytes = await (await fetch(item.dataUrl)).arrayBuffer();
        const img = await pdf.embedPng(bytes);
        const w = item.width / scale;
        const h = item.height / scale;
        page.drawImage(img, {
          x: pdfX,
          y: ph - (item.y / scale) - h,
          width: w,
          height: h,
        });
      }
    }

    return await pdf.save();
  };

  const outputName = files[0]
    ? withSuffix(files[0].name, "signed")
    : "zuca-signed.pdf";

  return (
    <>
      <ToolShell
        title="Fill & Sign"
        subtitle="Add text or a signature, then download"
        accept="application/pdf"
        files={files}
        setFiles={setFiles}
        onProcess={process}
        showPreview={false}
        outputName={outputName}
        processLabel="Download Signed PDF"
        options={
          <div className="pdf-options pdf-fs-options">
            <div className="pdf-fs-toolbar">
              <button
                type="button"
                className={mode === "text" ? "on" : ""}
                onClick={() => setMode("text")}
              >
                + Add text
              </button>
              <button
                type="button"
                className={mode === "sign" ? "on" : ""}
                onClick={() => setMode("sign")}
              >
                ✎ Add signature
              </button>
            </div>

            {files.length > 0 && (
              <div className="pdf-fs-stage">
                <p className="pdf-fs-hint">
                  {mode === "text"
                    ? "Click anywhere on the page to add text. Drag to move."
                    : "Click where the signature should go."}
                </p>
                <div className="pdf-fs-canvas-wrap">
                  <canvas
                    ref={canvasRef}
                    className="pdf-fs-canvas"
                    onClick={onCanvasClick}
                  />
                  {/* Drag handles for items */}
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="pdf-fs-item"
                      style={{
                        left: item.x,
                        top: item.y,
                        width: item.type === "text" ? 200 : item.width,
                        height: item.type === "text" ? item.size + 8 : item.height,
                      }}
                      onMouseDown={(e) => onItemMouseDown(e, item.id)}
                      onDoubleClick={() => editItem(item.id)}
                    >
                      <span className="pdf-fs-item-inner">
                        {item.type === "text" ? item.text : "signature"}
                      </span>
                      <button
                        type="button"
                        className="pdf-fs-item-x"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeItem(item.id);
                        }}
                        aria-label="Remove"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />

      {/* ============ SIGNATURE MODAL ============ */}
      {showSignPad && (
        <div className="pdf-fs-modal-overlay" onClick={() => setShowSignPad(false)}>
          <div className="pdf-fs-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Draw your signature</h3>
            <canvas
              ref={signatureCanvasRef}
              width={500}
              height={200}
              className="pdf-fs-sig-canvas"
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
            />
            <div className="pdf-fs-modal-actions">
              <button type="button" onClick={clearSignature}>Clear</button>
              <button type="button" onClick={() => setShowSignPad(false)}>Cancel</button>
              <button type="button" className="primary" onClick={saveSignature}>
                Use signature
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        /* Fill & Sign — toolbar, canvas, drag items, sign modal */
        .pdf-fs-options{
          flex-direction:column;
          align-items:stretch;
          gap:12px;
        }
        .pdf-fs-toolbar{
          display:flex;
          gap:6px;
        }
        .pdf-fs-toolbar button{
          flex:1;
          padding:9px 14px;
          border:1px solid #e2e8f0;
          border-radius:8px;
          background:#fff;
          font-family:inherit;
          font-size:12.5px;
          font-weight:700;
          color:#475569;
          cursor:pointer;
          transition:all .15s ease;
        }
        .pdf-fs-toolbar button:hover{
          border-color:#0f172a;
          color:#0f172a;
        }
        .pdf-fs-toolbar button.on{
          background:#0f172a;
          color:#fff;
          border-color:#0f172a;
        }

        .pdf-fs-stage{margin-top:6px;}
        .pdf-fs-hint{
          margin:0 0 10px;
          font-size:12px;
          color:#64748b;
          font-weight:500;
        }
        .pdf-fs-canvas-wrap{
          position:relative;
          max-width:460px;
          margin:0 auto;
          border:1px solid #e2e8f0;
          border-radius:10px;
          overflow:hidden;
          background:#f8fafc;
        }
        .pdf-fs-canvas{
          display:block;
          width:100%;
          cursor:crosshair;
        }
        .pdf-fs-item{
          position:absolute;
          cursor:move;
          outline:1px dashed rgba(15,23,42,.4);
          background:rgba(15,23,42,.04);
          border-radius:4px;
          user-select:none;
        }
        .pdf-fs-item-inner{
          display:block;
          padding:2px 4px;
          font:bold 24px ${FONT_CSS};
          color:#0f172a;
          white-space:nowrap;
          pointer-events:none;
        }
        .pdf-fs-item-x{
          position:absolute;
          top:-8px;
          right:-8px;
          width:18px;
          height:18px;
          border-radius:50%;
          background:#dc2626;
          color:#fff;
          border:2px solid #fff;
          font-size:10px;
          line-height:1;
          display:grid;
          place-items:center;
          cursor:pointer;
          padding:0;
        }

        /* Modal */
        .pdf-fs-modal-overlay{
          position:fixed;
          inset:0;
          z-index:1000;
          background:rgba(15,23,42,.6);
          display:grid;
          place-items:center;
          padding:16px;
          backdrop-filter:blur(4px);
        }
        .pdf-fs-modal{
          background:#fff;
          border-radius:16px;
          padding:20px;
          max-width:560px;
          width:100%;
          box-shadow:0 20px 40px -20px rgba(15,23,42,.5);
        }
        .pdf-fs-modal h3{
          margin:0 0 14px;
          font-size:16px;
          font-weight:800;
          color:#0f172a;
        }
        .pdf-fs-sig-canvas{
          display:block;
          width:100%;
          height:200px;
          background:#f8fafc;
          border:1px solid #e2e8f0;
          border-radius:10px;
          cursor:crosshair;
          touch-action:none;
        }
        .pdf-fs-modal-actions{
          display:flex;
          gap:8px;
          justify-content:flex-end;
          margin-top:14px;
        }
        .pdf-fs-modal-actions button{
          padding:9px 16px;
          border-radius:8px;
          border:1px solid #e2e8f0;
          background:#fff;
          font-family:inherit;
          font-size:13px;
          font-weight:700;
          color:#475569;
          cursor:pointer;
        }
        .pdf-fs-modal-actions button:hover{
          border-color:#0f172a;
          color:#0f172a;
        }
        .pdf-fs-modal-actions button.primary{
          background:#0f172a;
          color:#fff;
          border-color:#0f172a;
        }
        .pdf-fs-modal-actions button.primary:hover{
          opacity:.92;
        }
      `}</style>
    </>
  );
}