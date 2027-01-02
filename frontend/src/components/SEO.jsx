import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";

const SITE_NAME = "Zetech University Catholic Action (ZUCA)";
const BASE_URL = "https://zetechcatholicaction.com";
const DEFAULT_IMAGE = `${BASE_URL}/zuca-logo.png`;

const SOCIAL_LINKS = [
  "https://www.tiktok.com/@zetechcatholicaction",
  "https://www.instagram.com/zetechcatholicaction",
  "https://www.facebook.com/share/1ELDK56qEJ/",
];

const seoRoutes = {
  /* ================= LANDING / PUBLIC ================= */
  "/": {
    title: "Welcome | ZUCA",
    description:
      "Official Zetech University Catholic Action (ZUCA) portal. Access Mass schedules, announcements, prayers, hymns, events, and leadership info.",
  },
  "/home": {
    title: "Home | ZUCA",
    description:
      "Welcome to Zetech University Catholic Action (ZUCA). Explore our clubs, faith, and fellowship.",
  },
  "/landing": {
    title: "Welcome | ZUCA",
    description:
      "Discover Zetech University Catholic Action (ZUCA)  a vibrant student group committed to evangelism, faith, and fellowship.",
  },
  "/liturgical-calendar": {
    title: "Catholic Liturgical Calendar | ZUCA",
    description:
      "View the Catholic liturgical calendar, feast days, liturgical colours and daily Mass readings.",
  },
  "/prayer": {
    title: "Catholic Prayers | ZUCA",
    description:
      "Catholic prayers and spiritual resources from Zetech University Catholic Action (ZUCA).",
  },
  "/gallery": {
    title: "Gallery | ZUCA",
    description:
      "Browse photos and videos from Zetech University Catholic Action (ZUCA) events and activities.",
  },
  "/user-manual": {
    title: "User Manual | ZUCA",
    description:
      "Learn how to use the Zetech University Catholic Action (ZUCA) Portal.",
  },
  "/help": {
    title: "Help & FAQ | ZUCA",
    description:
      "Frequently asked questions and help resources for the ZUCA portal.",
  },
  "/privacy-policy": {
    title: "Privacy Policy | ZUCA",
    description:
      "Read the privacy policy for Zetech University Catholic Action (ZUCA).",
  },
  "/terms": {
    title: "Terms of Service | ZUCA",
    description:
      "Read the terms of service for Zetech University Catholic Action (ZUCA).",
  },
  "/cookies": {
    title: "Cookies Policy | ZUCA",
    description:
      "Read the cookies policy for Zetech University Catholic Action (ZUCA).",
  },
  "/login": {
    title: "Login | ZUCA",
    description:
      "Login to your Zetech Catholic Action (ZUCA) account to access announcements, Mass schedules, hymns and more.",
  },
  "/register": {
    title: "Register | ZUCA",
    description:
      "Create your Zetech Catholic Action (ZUCA) account and join the community.",
  },
  "/forgot-password": {
    title: "Forgot Password | ZUCA",
    description:
      "Reset your Zetech Catholic Action (ZUCA) account password.",
  },
  "/reset-password": {
    title: "Reset Password | ZUCA",
    description:
      "Set a new password for your Zetech Catholic Action (ZUCA) account.",
  },

  /* ================= MEMBER PORTAL ================= */
  "/dashboard": {
    title: "Dashboard | ZUCA",
    description:
      "Your ZUCA dashboard — announcements, Mass programs, contributions, schedules and more.",
  },
  "/announcements": {
    title: "Announcements | ZUCA",
    description:
      "Latest announcements and updates from Zetech University Catholic Action (ZUCA).",
  },
  "/member/attendance": {
    title: "Attendance | ZUCA",
    description:
      "Track and manage your attendance at ZUCA events and activities.",
  },
  "/member/attendance-history": {
    title: "Attendance History | ZUCA",
    description:
      "View your attendance history with Zetech University Catholic Action (ZUCA).",
  },
  "/mass-programs": {
    title: "Mass Programs | ZUCA",
    description:
      "View Mass schedules and programs from Zetech University Catholic Action (ZUCA).",
  },
  "/contributions": {
    title: "Contributions | ZUCA",
    description:
      "Manage and view your contributions to Zetech University Catholic Action (ZUCA).",
  },
  "/jumuia-contributions": {
    title: "Jumuia Contributions | ZUCA",
    description:
      "View and manage your Jumuia contributions within Zetech University Catholic Action.",
  },
  "/join-jumuia": {
    title: "Join a Jumuia | ZUCA",
    description:
      "Join a Jumuia small group within Zetech University Catholic Action (ZUCA).",
  },
  "/hymns": {
    title: "ZUCA hymn book | ZUCA",
    description:
      "Browse the ZUCA Catholic hymn book with lyrics and audio.",
  },
  "/chat": {
    title: "Chat | ZUCA",
    description:
      "Chat with fellow members of Zetech University Catholic Action (ZUCA).",
  },
  "/messenger": {
    title: "Messenger | ZUCA",
    description:
      "Send and receive messages within the ZUCA community.",
  },
  "/games": {
    title: "Games | ZUCA",
    description:
      "Play faith-based games with fellow ZUCA members — Chess, Bible Trivia, Snake and more.",
  },
  "/schedules": {
    title: "My Schedules | ZUCA",
    description:
      "View your scheduled events and activities with Zetech University Catholic Action (ZUCA).",
  },
  "/semester-registration": {
    title: "Semester Registration | ZUCA",
    description:
      "Register for the current semester with Zetech University Catholic Action (ZUCA).",
  },
  "/youtube": {
    title: "YouTube Hub | ZUCA",
    description:
      "Watch ZUCA content, performances and videos on our YouTube hub.",
  },
  "/executive": {
    title: "Executive | ZUCA",
    description:
      "Meet the executive leadership of Zetech University Catholic Action (ZUCA).",
  },
  "/executive/minutes": {
    title: "Executive Minutes | ZUCA",
    description:
      "View minutes from ZUCA executive meetings.",
  },
  "/feedback": {
    title: "Feedback | ZUCA",
    description:
      "Share your feedback with Zetech University Catholic Action (ZUCA).",
  },
  "/feedback/history": {
    title: "Feedback History | ZUCA",
    description:
      "View your submitted feedback to Zetech University Catholic Action (ZUCA).",
  },
  "/mass-readings": {
    title: "Mass Readings | ZUCA",
    description:
      "Read daily and Sunday Mass readings from Zetech University Catholic Action (ZUCA).",
  },
  "/mass-readings/upload": {
    title: "Upload Mass Readings | ZUCA",
    description:
      "Upload Mass readings to the ZUCA portal.",
  },
  "/profile": {
    title: "Profile | ZUCA",
    description:
      "View your ZUCA profile and account details.",
  },
  "/profile-settings": {
    title: "Profile Settings | ZUCA",
    description:
      "Update your ZUCA profile settings and preferences.",
  },
  "/minutes": {
    title: "Minutes | ZUCA",
    description:
      "View meeting minutes from Zetech University Catholic Action (ZUCA).",
  },

  /* ================= PDF TOOLS ================= */
  "/tools/pdf": {
    title: "PDF Tools | ZUCA",
    description:
      "Free PDF tools for ZUCA members — merge, split, rotate, watermark, protect and more.",
  },
  "/tools/pdf/image-to-pdf": {
    title: "Image to PDF | ZUCA",
    description: "Convert images to PDF using ZUCA PDF tools.",
  },
  "/tools/pdf/merge": {
    title: "Merge PDF | ZUCA",
    description: "Merge multiple PDF files into one with ZUCA PDF tools.",
  },
  "/tools/pdf/rotate": {
    title: "Rotate PDF | ZUCA",
    description: "Rotate PDF pages with ZUCA PDF tools.",
  },
  "/tools/pdf/page-numbers": {
    title: "Add Page Numbers to PDF | ZUCA",
    description: "Add page numbers to your PDF with ZUCA PDF tools.",
  },
  "/tools/pdf/watermark": {
    title: "Watermark PDF | ZUCA",
    description: "Add watermarks to your PDF with ZUCA PDF tools.",
  },
  "/tools/pdf/protect": {
    title: "Protect PDF | ZUCA",
    description: "Password-protect your PDF with ZUCA PDF tools.",
  },
  "/tools/pdf/split": {
    title: "Split PDF | ZUCA",
    description: "Split PDF files with ZUCA PDF tools.",
  },
  "/tools/pdf/fill-sign": {
    title: "Fill & Sign PDF | ZUCA",
    description: "Fill and sign PDF documents with ZUCA PDF tools.",
  },

  /* ================= GAMES ================= */
  "/games/tictactoe": {
    title: "Tic Tac Toe | ZUCA",
    description: "Play Tic Tac Toe with fellow ZUCA members.",
  },
  "/games/snake": {
    title: "Snake | ZUCA",
    description: "Play Snake with fellow ZUCA members.",
  },
  "/games/trivia": {
    title: "Bible Trivia | ZUCA",
    description: "Test your Bible knowledge with ZUCA Bible Trivia.",
  },
  "/games/chess": {
    title: "Chess | ZUCA",
    description: "Play Chess with fellow ZUCA members.",
  },

  /* ================= ADMIN ================= */
  "/admin": {
    title: "Admin Dashboard | ZUCA",
    description: "ZUCA admin dashboard — manage users, content and settings.",
  },
  "/admin/users": {
    title: "Users | ZUCA Admin",
    description: "Manage ZUCA users and roles.",
  },
  "/admin/roles": {
    title: "Role Management | ZUCA Admin",
    description: "Manage ZUCA roles and permissions.",
  },
  "/admin/activity": {
    title: "Activity | ZUCA Admin",
    description: "View recent activity across the ZUCA portal.",
  },
  "/admin/announcements": {
    title: "Announcements | ZUCA Admin",
    description: "Manage ZUCA announcements.",
  },
  "/admin/contributions": {
    title: "Contributions | ZUCA Admin",
    description: "Manage ZUCA contributions.",
  },
  "/admin/jumuia-management": {
    title: "Jumuia Management | ZUCA Admin",
    description: "Manage ZUCA Jumuia groups.",
  },
  "/admin/schedules": {
    title: "Schedules | ZUCA Admin",
    description: "Manage ZUCA schedules.",
  },
  "/admin/attendance": {
    title: "Attendance | ZUCA Admin",
    description: "Manage ZUCA attendance records.",
  },
  "/admin/attendance/overview": {
    title: "Attendance Overview | ZUCA Admin",
    description: "Overview of ZUCA attendance.",
  },
  "/admin/hymns": {
    title: "Hymns | ZUCA Admin",
    description: "Manage ZUCA hymns.",
  },
  "/admin/songs": {
    title: "Songs | ZUCA Admin",
    description: "Manage ZUCA songs.",
  },
  "/admin/pending-songs": {
    title: "Pending Songs | ZUCA Admin",
    description: "Review pending ZUCA songs.",
  },
  "/admin/prayers": {
    title: "Prayers | ZUCA Admin",
    description: "Manage ZUCA prayers.",
  },
  "/admin/media": {
    title: "Media | ZUCA Admin",
    description: "Manage ZUCA media.",
  },
  "/admin/analytics": {
    title: "YouTube Analytics | ZUCA Admin",
    description: "View ZUCA YouTube analytics.",
  },
  "/admin/security": {
    title: "Security | ZUCA Admin",
    description: "Manage ZUCA security settings.",
  },
  "/admin/chat": {
    title: "Chat Monitor | ZUCA Admin",
    description: "Monitor ZUCA chat activity.",
  },
  "/admin/messenger": {
    title: "Messenger | ZUCA Admin",
    description: "Manage ZUCA messenger.",
  },
  "/admin/email": {
    title: "Email Dashboard | ZUCA Admin",
    description: "Manage ZUCA email.",
  },
  "/admin/whatsapp": {
    title: "WhatsApp Bot | ZUCA Admin",
    description: "Manage the ZUCA WhatsApp bot.",
  },
  "/admin/feedback": {
    title: "Feedback | ZUCA Admin",
    description: "Review ZUCA feedback.",
  },
  "/admin/advertisements": {
    title: "Advertisements | ZUCA Admin",
    description: "Manage ZUCA advertisements.",
  },
  "/admin/birthday": {
    title: "Birthday Management | ZUCA Admin",
    description: "Manage ZUCA birthday celebrations.",
  },
  "/admin/ticker": {
    title: "Ticker Manager | ZUCA Admin",
    description: "Manage the ZUCA ticker.",
  },
  "/admin/semesters": {
    title: "Semesters | ZUCA Admin",
    description: "Manage ZUCA semesters.",
  },
  "/admin/semester-reports": {
    title: "Semester Reports | ZUCA Admin",
    description: "View ZUCA semester reports.",
  },
  "/admin/certificates": {
    title: "Certificates | ZUCA Admin",
    description: "Manage ZUCA certificates.",
  },
  "/admin/executive": {
    title: "Executive | ZUCA Admin",
    description: "Manage ZUCA executive members.",
  },
  "/admin/health-centre": {
    title: "Health Centre | ZUCA Admin",
    description: "Manage ZUCA health centre.",
  },
  "/admin/ocr-scanner": {
    title: "OCR Scanner | ZUCA Admin",
    description: "Scan documents with ZUCA OCR tools.",
  },
  "/admin/countdown-settings": {
    title: "Countdown Settings | ZUCA Admin",
    description: "Manage ZUCA countdown settings.",
  },
  "/admin/message-history": {
    title: "Message History | ZUCA Admin",
    description: "View ZUCA message history.",
  },
  "/admin/bank-payments": {
    title: "Bank Payments | ZUCA Admin",
    description: "Manage ZUCA bank payments.",
  },

  /* ================= ROLE PORTALS ================= */
  "/secretary": {
    title: "Secretary Portal | ZUCA",
    description: "Secretary portal for ZUCA — announcements, minutes and attendance.",
  },
  "/treasurer": {
    title: "Treasurer Portal | ZUCA",
    description: "Treasurer portal for ZUCA — contributions, reports and bank payments.",
  },
  "/treasurer/contributions": {
    title: "Contributions | ZUCA Treasurer",
    description: "Manage ZUCA contributions.",
  },
  "/treasurer/reports": {
    title: "Reports | ZUCA Treasurer",
    description: "View ZUCA treasurer reports.",
  },
  "/treasurer/notes": {
    title: "Notes | ZUCA Treasurer",
    description: "Manage ZUCA treasurer notes.",
  },
  "/treasurer/bank-payments": {
    title: "Bank Payments | ZUCA Treasurer",
    description: "Manage ZUCA bank payments.",
  },
  "/choir": {
    title: "Choir Moderator Portal | ZUCA",
    description: "Choir moderator portal for ZUCA — songs, hymns and broadcasts.",
  },
  "/choir/songs": {
    title: "Songs | ZUCA Choir",
    description: "Manage ZUCA choir songs.",
  },
  "/choir/hymns": {
    title: "Hymns | ZUCA Choir",
    description: "Manage ZUCA choir hymns.",
  },
  "/choir/whatsapp-broadcast": {
    title: "WhatsApp Broadcast | ZUCA Choir",
    description: "Send WhatsApp broadcasts to ZUCA choir members.",
  },
  "/leader": {
    title: "Jumuia Leader Portal | ZUCA",
    description: "Jumuia leader portal for ZUCA — manage your Jumuia.",
  },
  "/media-moderator": {
    title: "Media Moderator Portal | ZUCA",
    description: "Media moderator portal for ZUCA — manage media and advertisements.",
  },
  "/media-moderator/media": {
    title: "Media | ZUCA Media Moderator",
    description: "Manage ZUCA media.",
  },
  "/media-moderator/advertisements": {
    title: "Advertisements | ZUCA Media Moderator",
    description: "Manage ZUCA advertisements.",
  },

  /* ================= PAYMENT ================= */
  "/payment-success": {
    title: "Payment Successful | ZUCA",
    description: "Your payment to Zetech University Catholic Action (ZUCA) was successful.",
  },
};

export default function SEO() {
  const { pathname } = useLocation();

  const isDynamicPage =
    pathname.startsWith("/hymn/") ||
    pathname.startsWith("/readings/") ||
    pathname.startsWith("/jumuia/") ||
    pathname.startsWith("/pay/") ||
    pathname.startsWith("/gallery/") ||
    pathname.startsWith("/feedback/") ||
    pathname.startsWith("/mass-readings/") ||
    pathname.startsWith("/admin/feedback/") ||
    pathname.startsWith("/admin/attendance/") ||
    pathname.startsWith("/admin/minutes/") ||
    pathname.startsWith("/scan/") ||
    pathname.startsWith("/attendance/") ||
    pathname.startsWith("/booklet/") ||
    pathname.startsWith("/ai");

  if (isDynamicPage) return null;

  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const seo = seoRoutes[normalizedPath] || {
    title: SITE_NAME,
    description: "Official Zetech Catholic Action website.",
  };

  const url = BASE_URL + normalizedPath;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${BASE_URL}/#organization`,
        name: SITE_NAME,
        url: BASE_URL,
        logo: DEFAULT_IMAGE,
        sameAs: SOCIAL_LINKS,
      },
      {
        "@type": "WebSite",
        "@id": `${BASE_URL}/#website`,
        url: BASE_URL,
        name: SITE_NAME,
        publisher: { "@id": `${BASE_URL}/#organization` },
      },
    ],
  };

  return (
    <Helmet>
      {/* Primary SEO */}
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      <meta
        name="keywords"
        content="Zetech Catholic Action, ZUCA, Zetech University, Catholic Club, Kenya, Liturgical Calendar, Hymns, Prayer"
      />
      <meta name="author" content="Zetech Catholic Action" />
      <meta name="robots" content="index, follow" />
      <meta name="theme-color" content="#ffffff" />

      {/* Canonical */}
      <link rel="canonical" href={url} />

      {/* Open Graph */}
      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="en_KE" />
      <meta property="og:image" content={DEFAULT_IMAGE} />
      <meta property="og:image:alt" content="Zetech Catholic Action Logo" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      <meta name="twitter:image" content={DEFAULT_IMAGE} />

      {/* Structured data */}
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
  );
}