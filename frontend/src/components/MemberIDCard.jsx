import React from "react";
import zucaLogo from "../assets/zuca-logo.png";

const CARD_BG_URL =
  "https://dcxuxitorpfujfbtyhhn.supabase.co/storage/v1/object/public/certificates/ZETECH%20UNIVERSITY%20CATHOLIC%20(1).png";

export default function MemberIDCard({ user, profileImage, cardRef }) {
  const styles = {
    card: {
      position: "relative",
      width: "100%",
      maxWidth: 600,
      aspectRatio: "1.58 / 1",
      borderRadius: "clamp(8px, 2.6vw, 16px)",
      backgroundImage: `url('${CARD_BG_URL}')`,
      backgroundSize: "100% 100%",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      boxShadow: "0 14px 30px rgba(20,44,76,0.18)",
      boxSizing: "border-box",
      overflow: "hidden",
      fontFamily: "'Inter', sans-serif",
      containerType: "inline-size",
    },

    cardAvatar: {
      position: "absolute",
      top: "25%",
      right: "6%",
      width: "29%",
      height: "58%",
      borderRadius: "clamp(4px, 1.3cqw, 8px)",
      overflow: "hidden",
      background: "#f1f5f9",
      border: "clamp(1px, 0.33cqw, 2px) solid #19385f",
      boxShadow: "0 20px 30px rgb(1,1,53)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    cardAvatarImg: {
      width: "100%",
      height: "100%",
      objectFit: "cover",
    },
    cardAvatarLogo: {
      width: "70%",
      height: "70%",
      objectFit: "contain",
    },

    cardPersonInfo2: {
      position: "absolute",
      top: "15.6%",
      left: "9%",
      width: "60%",
      display: "flex",
      flexDirection: "column",
      gap: "2px",
    },
    cardTitle: {
      margin: 0,
      fontSize: "clamp(8px, 2.5cqw, 15px)",
      marginTop: "-2.83cqw",
      color: "#010153",
      fontWeight: 900,
      whiteSpace: "nowrap",
    },
    cardTitleRule: {
      width: "170%",
      marginLeft: "-23%",
      border: "none",
      borderTop: "clamp(1px, 0.33cqw, 2px) solid #010153",
      margin: "2px 0 0 -23%",
    },

    cardPersonInfo: {
      position: "absolute",
      top: "19%",
      left: "4%",
      width: "56%",
      display: "flex",
      flexDirection: "column",
      gap: "2px",
      overflow: "hidden",
    },
    cardName: {
      margin: 0,
      fontSize: "clamp(9px, 4.67cqw, 28px)",
      fontWeight: 900,
      color: "#0f172a",
      lineHeight: 1.1,
      textTransform: "uppercase",
      letterSpacing: "-0.5px",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
      maxWidth: "100%",
    },

    cardDetailsBox: {
      position: "absolute",
      bottom: "19%",
      left: "5%",
      width: "55%",
      display: "flex",
      flexDirection: "column",
      gap: "clamp(3px, 1.67cqw, 10px)",
    },
    cardDetailRow: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontSize: "clamp(7px, 2.67cqw, 16px)",
      fontWeight: 700,
      color: "#000000",
      borderBottom: "1px solid rgba(25, 56, 95, 0.15)",
      paddingBottom: "clamp(1px, 0.5cqw, 3px)",
      gap: "4px",
      minWidth: 0,
    },
    cardDetailLabel: {
      color: "#050016",
      textTransform: "uppercase",
      fontSize: "clamp(6.5px, 2.5cqw, 15px)",
      letterSpacing: "0.05em",
      whiteSpace: "nowrap",
      flexShrink: 0,
    },
    cardDetailValue: {
      minWidth: 0,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      textAlign: "right",
    },
  };

  return (
    <div style={styles.card} ref={cardRef}>
      {/* PROFILE PICTURE */}
      <div style={styles.cardAvatar}>
        {profileImage ? (
          <img
            src={profileImage}
            alt={user?.fullName}
            style={styles.cardAvatarImg}
          />
        ) : (
          <img src={zucaLogo} alt="ZUCA" style={styles.cardAvatarLogo} />
        )}
      </div>

      {/* HEADER */}
      <div style={styles.cardPersonInfo2}>
        <h4 style={styles.cardTitle}>ZUCA MEMBER IDENTIFICATION CARD</h4>
        <hr style={styles.cardTitleRule} />
      </div>

      {/* NAME */}
      <div style={styles.cardPersonInfo}>
                <h3 style={{ ...styles.cardName, fontSize: user?.fullName ? `clamp(8px, ${Math.min(4.67, 560 / Math.max(user.fullName.length, 1))}cqw, 28px)` : "clamp(12px, 4.67cqw, 28px)" }}>{user?.fullName || "Member Name"}</h3>
      </div>

      {/* DETAILS */}
      <div style={styles.cardDetailsBox}>
        <div style={styles.cardDetailRow}>
          <span style={styles.cardDetailLabel}>Membership :</span>
          <span style={styles.cardDetailValue}>
            {user?.membership_number || "—"}
          </span>
        </div>
        <div style={styles.cardDetailRow}>
          <span style={styles.cardDetailLabel}>Reg. No :</span>
          <span style={styles.cardDetailValue}>
            {user?.admissionNumber || "N/A"}
          </span>
        </div>
        <div style={styles.cardDetailRow}>
          <span style={styles.cardDetailLabel}>Jumuia :</span>
          <span style={styles.cardDetailValue}>
            {user?.homeJumuia?.name || "Not assigned"}
          </span>
        </div>
        <div style={styles.cardDetailRow}>
          <span style={styles.cardDetailLabel}>Role :</span>
          <span style={{ ...styles.cardDetailValue, textTransform: "uppercase" }}>
            {user?.role || "Member"}
          </span>
        </div>
        <div style={styles.cardDetailRow}>
         <div
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    gap: "4px",
  }}
>
  <span style={{ ...styles.cardDetailLabel, whiteSpace: "nowrap", flexShrink: 0 }}>
    Email :
  </span>
  <span
    style={{
      ...styles.cardDetailValue,
      whiteSpace: "nowrap",
      overflow: "visible",
      textOverflow: "clip",
      textAlign: "right",
      marginLeft: "auto",
      // Shrinks smoothly based on character count without needing cqw
      fontSize: user?.email
        ? `${Math.min(11, Math.max(6.5, 220 / user.email.length))}px`
        : "11px",
    }}
  >
    {user?.email || "N/A"}
  </span>
</div>

        </div>
        <div style={styles.cardDetailRow}>
          <span style={styles.cardDetailLabel}>Phone :</span>
          <span style={styles.cardDetailValue}>{user?.phone || "N/A"}</span>
        </div>
      </div>
    </div>
  );
}