'use client';

import { useState, useEffect } from "react";
import styles from "./LeadGenPopup.module.css";
import { X } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db, COL_SITE_CONTENT, resolveImageUrl } from "@/lib/firebase";
import { parseSiteContent } from "@/lib/cms";

export default function LeadGenPopup() {
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [testTitle, setTestTitle] = useState("Discover Your Zenquillient Score");
  const [testContent, setTestContent] = useState("Take our free comprehensive Mindfulness Test on Google Forms to find the perfect guided path customized for your results.");
  const [testBtnText, setTestBtnText] = useState("Take the Test Now");
  const [testLink, setTestLink] = useState("");
  const [popupImage, setPopupImage] = useState("");

  useEffect(() => {
    if (isDismissed) return;

    const fetchConfig = async () => {
      if (!db) return;
      try {
        const snap = await getDoc(doc(db, COL_SITE_CONTENT, "popup_settings"));
        if (snap.exists()) {
          const parsed = parseSiteContent(snap.data() as Record<string, unknown>);
          if (parsed) {
            if (typeof parsed.title === "string") setTestTitle(parsed.title);
            if (typeof parsed.content === "string") setTestContent(parsed.content);
            if (typeof parsed.btnText === "string") setTestBtnText(parsed.btnText);
            if (typeof parsed.link === "string") setTestLink(parsed.link);
            if (typeof parsed.image === "string") setPopupImage(await resolveImageUrl(parsed.image));
          }
        }
      } catch {
        // silently fail
      }
    };
    fetchConfig();

    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 15000); // 15 seconds delay

    return () => clearTimeout(timer);
  }, [isDismissed]);

  const closePopup = () => {
    setIsVisible(false);
    setIsDismissed(true);
  };

  const hasAnyContent = testTitle || testContent || testBtnText || testLink || popupImage;
  if (!isVisible || !hasAnyContent) return null;

  return (
    <div className={styles.overlay}>
      <div className={`glass ${styles.popup}`}>
        <button
          className={styles.closeBtn}
          onClick={closePopup}
          aria-label="Close popup"
        >
          <X size={20} />
        </button>

        <div className={styles.content}>
          {testTitle && <h2 className="title-gradient" style={{ marginTop: 0 }}>{testTitle}</h2>}
          {testContent && <p>{testContent}</p>}

          {popupImage && (
            <div style={{ position: "relative", width: "100%", aspectRatio: "2/1", height: "auto", borderRadius: "12px", overflow: "hidden", marginBottom: "1rem" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={popupImage} alt="Popup Image" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          )}

          {testBtnText && testLink && (
            <a href={testLink} target="_blank" rel="noopener noreferrer" className="btn btn-accent" style={{ display: "inline-block", width: "100%", padding: "1rem", boxSizing: "border-box" }} onClick={closePopup}>
              {testBtnText}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
