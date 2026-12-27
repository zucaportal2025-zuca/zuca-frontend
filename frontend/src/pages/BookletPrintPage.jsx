import React from "react";
import { useParams, useSearchParams } from "react-router-dom";
import BookletModal from "../components/BookletModal";

/**
 * Print-only view of the booklet, used by the backend (Puppeteer)
 * to render the booklet to PDF for WhatsApp delivery.
 *
 * URL: /booklet/:massId/print?token=<jwt>&paper=A4&cols=2
 *
 * The token is written to localStorage so the existing BookletModal
 * fetch logic works without a logged-in browser session.
 */
const BookletPrintPage = () => {
  const { massId } = useParams();
  const [search] = useSearchParams();

  const token = search.get("token") || "";
  const paper = search.get("paper") || "A4";
  const cols = parseInt(search.get("cols") || "2", 10);

  // Seed token so BookletModal's fetch succeeds without a login session.
  if (token && !localStorage.getItem("token")) {
    localStorage.setItem("token", token);
  }

  // BookletModal reads paperSize/columns from its own state and defaults
  // to A4 / 2 cols. For now we just mount it in print mode; if you later
  // want ?paper= / ?cols= to take effect, we'll add props in a later step.
  return (
    <BookletModal
      program={{ id: massId }}
      onClose={() => {}}
      printMode
    />
  );
};

export default BookletPrintPage;