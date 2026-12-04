
import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Cropper from "react-easy-crop";
import {
  FiCalendar,
  FiCamera,
  FiCheck,
  FiImage,
  FiInfo,
  FiLoader,
  FiSave,
  FiTrash2,
  FiUpload,
  FiX,
  FiEye,
} from "react-icons/fi";

import BASE_URL from "../api";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

/* =========================================================
   IMAGE CROPPING HELPERS
========================================================= */

const createImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();

    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", reject);

    image.src = url;
  });

const getCroppedImage = async (imageSrc, pixelCrop) => {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Your browser could not process this image.");
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  context.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Could not prepare the cropped image."));
      },
      "image/jpeg",
      0.92
    );
  });

  return new File(
    [blob],
    `birthday-photo-${Date.now()}.jpg`,
    { type: "image/jpeg" }
  );
};

/* =========================================================
   COMPLETE PAGE CSS
========================================================= */

const birthdayPageStyles = `
.birthday-page,
.birthday-page * {
  box-sizing: border-box;
}

.birthday-page {
  --ink: #172033;
  --muted: #697386;
  --line: #e4e8ee;
  --surface: #ffffff;
  --page: #f5f6f8;
  --blue: #29466d;
  --blue-dark: #1e3657;
  --blue-light: #edf2f8;
  --success: #23764d;
  --danger: #b54747;

  width: 100%;
  min-height: 100vh;
  padding: clamp(16px, 3vw, 36px);
  color: var(--ink);
  background: var(--page);
  font-family: inherit;
}

.birthday-page button,
.birthday-page input,
.birthday-page textarea {
  font: inherit;
}

.birthday-page button {
  cursor: pointer;
}

.birthday-container {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

.birthday-header {
  margin-bottom: 26px;
}

.birthday-header h1 {
  margin: 0 0 8px;
  font-size: clamp(23px, 3vw, 30px);
  font-weight: 750;
  letter-spacing: -0.6px;
  color: var(--ink);
}

.birthday-header p {
  margin: 0;
  max-width: 650px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.7;
}

.birthday-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, .85fr);
  align-items: start;
  gap: 22px;
}

.birthday-card {
  min-width: 0;
  padding: clamp(18px, 2.5vw, 26px);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 2px 8px rgba(20, 35, 55, .035);
}

.birthday-card-heading {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 22px;
}

.birthday-card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  color: var(--blue);
  background: var(--blue-light);
  border-radius: 10px;
  font-size: 19px;
}

.birthday-card-heading h2 {
  margin: 1px 0 5px;
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
}

.birthday-card-heading p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
}

.birthday-section {
  padding: 19px 0;
  border-top: 1px solid var(--line);
}

.birthday-section:first-of-type {
  border-top: 0;
}

.birthday-section-title {
  margin: 0 0 13px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 700;
}

.birthday-field {
  margin-bottom: 19px;
}

.birthday-field:last-child {
  margin-bottom: 0;
}

.birthday-field label {
  display: block;
  margin-bottom: 7px;
  color: #344054;
  font-size: 13px;
  font-weight: 650;
}

.birthday-input,
.birthday-textarea {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 12px 13px;
  color: var(--ink);
  background: #fff;
  border: 1px solid #d9dee7;
  border-radius: 8px;
  outline: none;
  font-size: 14px;
  transition: border-color .18s, box-shadow .18s;
}

.birthday-input {
  min-height: 44px;
}

.birthday-textarea {
  min-height: 112px;
  resize: vertical;
  line-height: 1.6;
}

.birthday-input:focus,
.birthday-textarea:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(41, 70, 109, .10);
}

.birthday-input:disabled,
.birthday-textarea:disabled {
  background: #f4f5f7;
  cursor: not-allowed;
}

.birthday-help {
  margin: 7px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

/* BIRTHDAY PARTICIPATION */

.birthday-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.birthday-toggle-copy {
  min-width: 0;
}

.birthday-toggle-copy strong {
  display: block;
  margin-bottom: 5px;
  color: var(--ink);
  font-size: 14px;
}

.birthday-toggle-copy span {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.birthday-switch {
  position: relative;
  display: inline-flex;
  flex: 0 0 46px;
  width: 46px;
  height: 26px;
}

.birthday-switch input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.birthday-switch-track {
  position: absolute;
  inset: 0;
  background: #c9ced7;
  border-radius: 30px;
  transition: background .2s;
}

.birthday-switch-track::after {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  content: "";
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(0,0,0,.18);
  transition: transform .2s;
}

.birthday-switch input:checked + .birthday-switch-track {
  background: var(--blue);
}

.birthday-switch input:checked + .birthday-switch-track::after {
  transform: translateX(20px);
}

.birthday-switch input:focus-visible + .birthday-switch-track {
  outline: 3px solid rgba(41,70,109,.2);
  outline-offset: 3px;
}

/* BIRTHDAY PHOTO */

.birthday-photo-area {
  display: flex;
  align-items: flex-start;
  gap: 17px;
}

.birthday-photo-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 112px;
  width: 112px;
  height: 112px;
  overflow: hidden;
  color: #657186;
  background: #f1f3f6;
  border: 1px solid var(--line);
  border-radius: 10px;
}

.birthday-photo-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.birthday-photo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-size: 25px;
}

.birthday-photo-placeholder span {
  font-size: 10px;
  color: var(--muted);
}

.birthday-photo-actions {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 9px;
}

.birthday-photo-actions p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.birthday-file-input {
  display: none;
}

/* BUTTONS */

.birthday-button {
  display: inline-flex;
  min-height: 41px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 15px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 650;
  transition: background .18s, border-color .18s;
}

.birthday-button:disabled {
  opacity: .6;
  cursor: not-allowed;
}

.birthday-button-primary {
  color: #fff;
  background: var(--blue);
  border-color: var(--blue);
}

.birthday-button-primary:hover:not(:disabled) {
  background: var(--blue-dark);
  border-color: var(--blue-dark);
}

.birthday-button-secondary {
  color: #344054;
  background: #fff;
  border-color: #d9dee7;
}

.birthday-button-secondary:hover:not(:disabled) {
  background: #f6f7f9;
}

.birthday-button-danger {
  color: var(--danger);
  background: #fff;
  border-color: #ead3d3;
}

.birthday-button-danger:hover:not(:disabled) {
  background: #fff6f6;
}

.birthday-button-small {
  min-height: 34px;
  padding: 7px 10px;
  font-size: 12px;
}

/* VIEW PHOTOGRAPH BUTTON */

.birthday-view-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 8px 11px;
  color: #29466d;
  background: #edf2f8;
  border: 1px solid #dce5ef;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 650;
}

.birthday-view-button:hover {
  background: #e2eaf3;
}

/* SAVE BUTTON */

.birthday-save-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

/* NOTIFICATIONS */

.birthday-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.55;
}

.birthday-notice.success {
  color: #216443;
  background: #f0f8f3;
  border-color: #d1e9d9;
}

.birthday-notice.error {
  color: #a33e3e;
  background: #fff5f5;
  border-color: #f0d5d5;
}

.birthday-notice.info {
  color: #355276;
  background: #f1f5fa;
  border-color: #dce6f1;
}

/* BIRTHDAY ADVERT PREVIEW */

.birthday-preview-card {
  overflow: hidden;
}

.birthday-preview-heading {
  padding: 20px 21px;
  border-bottom: 1px solid var(--line);
}

.birthday-preview-heading h2 {
  margin: 0 0 5px;
  font-size: 16px;
  font-weight: 700;
}

.birthday-preview-heading p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.birthday-advert {
  margin: 17px;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 11px;
}

.birthday-advert-top {
  padding: 17px 16px 13px;
  text-align: center;
  background: #f3f6fa;
  border-bottom: 1px solid var(--line);
}

.birthday-advert-label {
  color: var(--blue);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 1.1px;
  text-transform: uppercase;
}

.birthday-advert-top h3 {
  margin: 8px 0 0;
  color: var(--ink);
  font-size: 19px;
  font-weight: 750;
}

.birthday-advert-image {
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: #f0f2f5;
}

.birthday-advert-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.birthday-advert-no-image {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 190px;
  align-items: center;
  justify-content: center;
  color: #8a94a5;
  font-size: 38px;
}

.birthday-advert-message {
  padding: 18px 17px;
  text-align: center;
}

.birthday-advert-message p {
  margin: 0;
  color: #465166;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.birthday-advert-footer {
  padding: 12px 15px;
  color: #687386;
  background: #f7f8fa;
  border-top: 1px solid var(--line);
  text-align: center;
  font-size: 10px;
  letter-spacing: .3px;
}

.birthday-preview-note {
  margin: 0 17px 17px;
  padding: 11px 12px;
  color: #657186;
  background: #f7f8fa;
  border-radius: 7px;
  font-size: 11px;
  line-height: 1.6;
}

/* LOADING */

.birthday-loading {
  display: flex;
  min-height: 240px;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--muted);
  font-size: 13px;
}

.birthday-spinner {
  animation: birthday-spin 1s linear infinite;
}

@keyframes birthday-spin {
  to {
    transform: rotate(360deg);
  }
}

/* IMAGE CROPPER MODAL */

.birthday-crop-modal {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(15, 23, 42, .78);
}

.birthday-crop-dialog {
  width: min(100%, 620px);
  padding: 22px;
  background: #fff;
  border: 1px solid #e2e7ed;
  border-radius: 15px;
  box-shadow: 0 24px 70px rgba(0,0,0,.28);
}

.birthday-crop-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 17px;
}

.birthday-crop-dialog-header h2 {
  margin: 0 0 5px;
  color: var(--ink);
  font-size: 18px;
  font-weight: 750;
}

.birthday-crop-dialog-header p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.birthday-crop-close {
  display: flex;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  color: #596579;
  background: #f3f5f7;
  border: 0;
  border-radius: 7px;
}

.birthday-crop-close:hover {
  background: #e9edf2;
}

.birthday-crop-stage {
  position: relative;
  width: 100%;
  height: min(55vh, 390px);
  min-height: 230px;
  overflow: hidden;
  background: #172033;
  border-radius: 9px;
}

.birthday-crop-zoom {
  display: flex;
  align-items: center;
  gap: 13px;
  margin: 18px 0;
}

.birthday-crop-zoom label {
  color: #344054;
  font-size: 12px;
  font-weight: 650;
}

.birthday-crop-zoom input {
  flex: 1;
  min-width: 0;
  accent-color: var(--blue);
}

.birthday-crop-zoom span {
  min-width: 35px;
  color: var(--muted);
  font-size: 12px;
  text-align: right;
}

.birthday-crop-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

/* FULL-SIZE PHOTOGRAPH VIEWER */

.birthday-viewer-overlay {
  position: fixed;
  inset: 0;
  z-index: 11000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, .88);
}

.birthday-viewer-dialog {
  position: relative;
  width: min(100%, 650px);
  max-height: 92vh;
  padding: 16px;
  overflow: auto;
  background: #fff;
  border-radius: 13px;
  box-shadow: 0 24px 70px rgba(0,0,0,.35);
}

.birthday-viewer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.birthday-viewer-header h3 {
  margin: 0;
  color: #172033;
  font-size: 16px;
  font-weight: 700;
}

.birthday-viewer-image {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  max-height: 70vh;
  overflow: hidden;
  background: #f1f3f6;
  border-radius: 9px;
}

.birthday-viewer-image img {
  display: block;
  max-width: 100%;
  max-height: 68vh;
  object-fit: contain;
}

/* RESPONSIVE */

@media (max-width: 850px) {
  .birthday-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .birthday-page {
    padding: 14px;
  }

  .birthday-layout {
    gap: 15px;
  }

  .birthday-card {
    padding: 17px;
    border-radius: 11px;
  }

  .birthday-photo-area {
    flex-direction: column;
  }

  .birthday-photo-preview {
    width: 120px;
    height: 120px;
    flex-basis: 120px;
  }

  .birthday-photo-actions {
    width: 100%;
  }

  .birthday-save-row {
    flex-direction: column;
  }

  .birthday-save-row .birthday-button {
    width: 100%;
  }

  .birthday-crop-dialog {
    padding: 15px;
  }

  .birthday-crop-stage {
    height: 55vh;
    min-height: 220px;
  }

  .birthday-crop-actions {
    flex-direction: column-reverse;
  }

  .birthday-crop-actions .birthday-button {
    width: 100%;
  }

  .birthday-viewer-dialog {
    padding: 12px;
  }
}
`;

/* =========================================================
   BIRTHDAY SETTINGS PAGE
========================================================= */

const ProfilePage = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [birthdayOptIn, setBirthdayOptIn] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const [birthdayMessage, setBirthdayMessage] = useState("");
  const [photo, setPhoto] = useState("");

  const [notice, setNotice] = useState(null);

  // Image cropper state
  const [cropImage, setCropImage] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  // Full-size photo viewer state
  const [viewPhoto, setViewPhoto] = useState(false);

  const token =
    localStorage.getItem("token") ||
    (() => {
      try {
        return JSON.parse(localStorage.getItem("user") || "{}")?.token;
      } catch {
        return null;
      }
    })();

  const authConfig = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  /* PHOTO URL */

  const getPhotoUrl = (value) => {
    if (!value) return "";

    if (
      value.startsWith("http://") ||
      value.startsWith("https://") ||
      value.startsWith("data:")
    ) {
      return value;
    }

    return `${BASE_URL}${value.startsWith("/") ? "" : "/"}${value}`;
  };

  const showNotice = (type, message) => {
    setNotice({ type, message });
  };

  /* LOAD MEMBER DETAILS */

  useEffect(() => {
    let active = true;

    const loadBirthdaySettings = async () => {
      try {
        const response = await axios.get(
          `${BASE_URL}/api/me`,
          authConfig
        );

        if (!active) return;

        const user = response.data?.user || response.data;

        setBirthdayOptIn(Boolean(user?.birthdayOptIn));

        setBirthDate(
          user?.birthDate
            ? String(user.birthDate).slice(0, 10)
            : ""
        );

        setBirthdayMessage(user?.birthdayMessage || "");
        setPhoto(user?.birthdayPhoto || "");
      } catch (error) {
        if (active) {
          showNotice(
            "error",
            error.response?.data?.message ||
              "Could not load your birthday settings. Please refresh and try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBirthdaySettings();

    return () => {
      active = false;
    };
  }, []);

  /* SAVE BIRTHDAY SETTINGS */

  const handleSave = async (event) => {
    event.preventDefault();

    if (saving || uploading) return;

    if (birthdayOptIn && !birthDate) {
      showNotice("error", "Please enter your date of birth.");
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      await axios.put(
        `${BASE_URL}/api/birthday/user-settings`,
        {
          birthdayOptIn,
          birthDate: birthDate || null,
          birthdayMessage: birthdayMessage.trim(),
        },
        authConfig
      );

      try {
        const cachedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...cachedUser,
            birthdayOptIn,
            birthDate: birthDate || null,
            birthdayMessage: birthdayMessage.trim(),
            birthdayPhoto: photo,
          })
        );
      } catch {
        // The server save remains successful if local caching fails.
      }

      showNotice("success", "Your birthday settings have been saved.");
    } catch (error) {
      showNotice(
        "error",
        error.response?.data?.message ||
          "Unable to save your birthday settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  /* SELECT PHOTO AND OPEN CROPPER */

  const handlePhotoSelection = (event) => {
    const file = event.target.files?.[0];

    // Allow selecting the same image again.
    event.target.value = "";

    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      showNotice(
        "error",
        "Please select a JPG, PNG, WEBP or GIF image."
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      showNotice(
        "error",
        "The selected image is larger than 10 MB. Please choose a smaller image."
      );
      return;
    }

    const imageUrl = URL.createObjectURL(file);

    setCropImage(imageUrl);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setNotice(null);
  };

  /* CROP COMPLETION */

  const onCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  /* CLOSE CROPPER */

  const closeCropper = () => {
    if (uploading) return;

    if (cropImage) {
      URL.revokeObjectURL(cropImage);
    }

    setCropImage(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  };

  /* CROP AND UPLOAD PHOTO */

  const handleConfirmCrop = async () => {
    if (!cropImage || !croppedAreaPixels || uploading) {
      showNotice("error", "Please adjust your photo before uploading.");
      return;
    }

    setUploading(true);
    setNotice(null);

    try {
      const croppedFile = await getCroppedImage(
        cropImage,
        croppedAreaPixels
      );

      const formData = new FormData();
      formData.append("photo", croppedFile);

      const response = await axios.post(
        `${BASE_URL}/api/birthday/upload-photo`,
        formData,
        {
          ...authConfig,
          headers: {
            ...authConfig.headers,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const uploadedPhoto =
        response.data?.photoUrl ||
        response.data?.birthdayPhoto ||
        response.data?.user?.birthdayPhoto;

      if (!uploadedPhoto) {
        throw new Error(
          "The server did not return the uploaded photo address."
        );
      }

      setPhoto(uploadedPhoto);

      try {
        const cachedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...cachedUser,
            birthdayPhoto: uploadedPhoto,
          })
        );
      } catch {
        // Ignore local cache errors.
      }

      URL.revokeObjectURL(cropImage);

      setCropImage(null);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);

      showNotice("success", "Your birthday photo has been uploaded.");
    } catch (error) {
      showNotice(
        "error",
        error.response?.data?.message ||
          error.message ||
          "Photo upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  /* REMOVE PHOTO */

  const handleRemovePhoto = async () => {
    if (!photo || uploading || saving) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove your birthday photo?"
    );

    if (!confirmed) return;

    setUploading(true);
    setNotice(null);

    try {
      await axios.put(
        `${BASE_URL}/api/birthday/user-settings`,
        { birthdayPhoto: null },
        authConfig
      );

      setPhoto("");
      setViewPhoto(false);

      try {
        const cachedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...cachedUser,
            birthdayPhoto: null,
          })
        );
      } catch {
        // Ignore local cache errors.
      }

      showNotice("success", "Your birthday photo has been removed.");
    } catch (error) {
      showNotice(
        "error",
        error.response?.data?.message ||
          "Could not remove your birthday photo. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  /* CLEAN UP TEMPORARY IMAGE */

  useEffect(() => {
    return () => {
      if (cropImage) {
        URL.revokeObjectURL(cropImage);
      }
    };
  }, [cropImage]);

  const photoUrl = getPhotoUrl(photo);

  /* =======================================================
     PAGE RENDER
  ======================================================== */

  return (
    <div className="birthday-page">
      <style>{birthdayPageStyles}</style>

      <div className="birthday-container">

        {/* PAGE HEADER */}

        <header className="birthday-header">
          <h1>Birthday settings</h1>

          <p>
            Manage your birthday details and choose whether your birthday
            can be shared with the Zetech University Catholic Action
            community.
          </p>
        </header>

        {/* NOTIFICATIONS */}

        {notice && (
          <div
            className={`birthday-notice ${notice.type}`}
            role="status"
          >
            {notice.type === "success" ? (
              <FiCheck size={17} />
            ) : (
              <FiInfo size={17} />
            )}

            <span>{notice.message}</span>
          </div>
        )}

        {loading ? (
          <div className="birthday-card birthday-loading">
            <FiLoader className="birthday-spinner" size={19} />
            Loading birthday settings...
          </div>
        ) : (
          <div className="birthday-layout">

            {/* LEFT: SETTINGS FORM */}

            <form
              className="birthday-card"
              onSubmit={handleSave}
            >

              <div className="birthday-card-heading">
                <div className="birthday-card-icon">
                  <FiCalendar />
                </div>

                <div>
                  <h2>Your birthday details</h2>
                  <p>Keep your information up to date.</p>
                </div>
              </div>

              {/* PARTICIPATION */}

              <section className="birthday-section">
                <h3 className="birthday-section-title">
                  Birthday participation
                </h3>

                <div className="birthday-toggle-row">
                  <div className="birthday-toggle-copy">
                    <strong>
                      Include me in birthday celebrations
                    </strong>

                    <span>
                      Allow your birthday to be recognised in the ZUCA
                      community.
                    </span>
                  </div>

                  <label className="birthday-switch">
                    <input
                      type="checkbox"
                      checked={birthdayOptIn}
                      onChange={(event) =>
                        setBirthdayOptIn(event.target.checked)
                      }
                    />

                    <span className="birthday-switch-track" />
                  </label>
                </div>
              </section>

              {/* PERSONAL DETAILS */}

              <section className="birthday-section">
                <h3 className="birthday-section-title">
                  Personal details
                </h3>

                <div className="birthday-field">
                  <label htmlFor="birthday-date">
                    Date of birth
                  </label>

                  <input
                    id="birthday-date"
                    className="birthday-input"
                    type="date"
                    value={birthDate}
                    onChange={(event) =>
                      setBirthDate(event.target.value)
                    }
                    disabled={!birthdayOptIn}
                  />

                  <p className="birthday-help">
                    Your date of birth is used to identify your birthday.
                    It is not displayed as part of the birthday advert.
                  </p>
                </div>

                <div className="birthday-field">
                  <label htmlFor="birthday-message">
                    Birthday message
                  </label>

                  <textarea
                    id="birthday-message"
                    className="birthday-textarea"
                    value={birthdayMessage}
                    onChange={(event) =>
                      setBirthdayMessage(event.target.value)
                    }
                    maxLength={300}
                    placeholder="Add a short message for your birthday advert..."
                    disabled={!birthdayOptIn}
                  />

                  <p className="birthday-help">
                    {birthdayMessage.length}/300 characters
                  </p>
                </div>
              </section>

              {/* BIRTHDAY PHOTOGRAPH */}

              <section className="birthday-section">
                <h3 className="birthday-section-title">
                  Birthday photograph
                </h3>

                <div className="birthday-photo-area">

                  <div className="birthday-photo-preview">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt="Your birthday photograph"
                      />
                    ) : (
                      <div className="birthday-photo-placeholder">
                        <FiImage />
                        <span>No photo selected</span>
                      </div>
                    )}
                  </div>

                  <div className="birthday-photo-actions">

                    <p>
                      Select a clear photograph. You can reposition and
                      crop it before uploading.
                    </p>

                    <label
                      htmlFor="birthday-photo-input"
                      className="birthday-button birthday-button-secondary"
                      style={{
                        opacity: birthdayOptIn ? 1 : 0.55,
                        cursor: birthdayOptIn
                          ? "pointer"
                          : "not-allowed",
                      }}
                    >
                      <FiUpload />
                      Choose photograph
                    </label>

                    <input
                      id="birthday-photo-input"
                      className="birthday-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handlePhotoSelection}
                      disabled={!birthdayOptIn || uploading}
                    />

                    {/* VIEW PHOTO */}

                    {photoUrl && (
                      <button
                        type="button"
                        className="birthday-view-button"
                        onClick={() => setViewPhoto(true)}
                        disabled={!birthdayOptIn}
                      >
                        <FiEye />
                        View photograph
                      </button>
                    )}

                    {/* REMOVE PHOTO */}

                    {photo && (
                      <button
                        type="button"
                        className="birthday-button birthday-button-danger birthday-button-small"
                        onClick={handleRemovePhoto}
                        disabled={uploading || !birthdayOptIn}
                      >
                        <FiTrash2 />
                        Remove photograph
                      </button>
                    )}

                    <p>
                      Accepted formats: JPG, PNG, WEBP and GIF.
                      Maximum file size: 10 MB.
                    </p>

                  </div>
                </div>
              </section>

              {/* SAVE SETTINGS */}

              <div className="birthday-save-row">
                <button
                  type="submit"
                  className="birthday-button birthday-button-primary"
                  disabled={saving || uploading}
                >
                  {saving ? (
                    <>
                      <FiLoader className="birthday-spinner" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FiSave />
                      Save changes
                    </>
                  )}
                </button>
              </div>

            </form>

            {/* RIGHT: BIRTHDAY ADVERT PREVIEW */}

            <aside className="birthday-card birthday-preview-card">

              <div className="birthday-preview-heading">
                <h2>Birthday advert preview</h2>

                <p>
                  This is an example of how your birthday advert may
                  appear.
                </p>
              </div>

              <div className="birthday-advert">

                <div className="birthday-advert-top">
                  <div className="birthday-advert-label">
                    Zetech University Catholic Action
                  </div>

                  <h3>Happy Birthday</h3>
                </div>

                <div className="birthday-advert-image">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Birthday advert preview"
                    />
                  ) : (
                    <div className="birthday-advert-no-image">
                      <FiCamera />
                    </div>
                  )}
                </div>

                <div className="birthday-advert-message">
                  <p>
                    {birthdayMessage.trim() ||
                      "Your birthday message will appear here."}
                  </p>
                </div>

                <div className="birthday-advert-footer">
                  ZUCA COMMUNITY
                </div>

              </div>

              <div className="birthday-preview-note">
                <FiInfo
                  style={{
                    display: "inline",
                    marginRight: 6,
                    verticalAlign: "middle",
                  }}
                />

                This is a preview. The final birthday advert may use
                the official ZUCA design.
              </div>

            </aside>

          </div>
        )}
      </div>

      {/* =====================================================
          IMAGE CROPPER MODAL
      ====================================================== */}

      {cropImage && (
        <div
          className="birthday-crop-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCropper();
            }
          }}
        >
          <div
            className="birthday-crop-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="birthday-crop-title"
          >

            <div className="birthday-crop-dialog-header">
              <div>
                <h2 id="birthday-crop-title">
                  Adjust your photograph
                </h2>

                <p>
                  Move the image and adjust the zoom to select the area
                  that should appear in your birthday advert.
                </p>
              </div>

              <button
                type="button"
                className="birthday-crop-close"
                onClick={closeCropper}
                disabled={uploading}
                aria-label="Close image cropper"
              >
                <FiX />
              </button>
            </div>

            <div className="birthday-crop-stage">
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="rect"
                showGrid
                objectFit="cover"
                restrictPosition
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="birthday-crop-zoom">
              <label htmlFor="birthday-zoom">
                Zoom
              </label>

              <input
                id="birthday-zoom"
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(event) =>
                  setZoom(Number(event.target.value))
                }
              />

              <span>{zoom.toFixed(1)}x</span>
            </div>

            <div className="birthday-crop-actions">

              <button
                type="button"
                className="birthday-button birthday-button-secondary"
                onClick={closeCropper}
                disabled={uploading}
              >
                Cancel
              </button>

              <button
                type="button"
                className="birthday-button birthday-button-primary"
                onClick={handleConfirmCrop}
                disabled={uploading || !croppedAreaPixels}
              >
                {uploading ? (
                  <>
                    <FiLoader className="birthday-spinner" />
                    Cropping and uploading...
                  </>
                ) : (
                  <>
                    <FiCheck />
                    Crop and upload
                  </>
                )}
              </button>

            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          FULL-SIZE BIRTHDAY PHOTOGRAPH VIEWER
      ====================================================== */}

      {viewPhoto && photoUrl && (
        <div
          className="birthday-viewer-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setViewPhoto(false);
            }
          }}
        >
          <div
            className="birthday-viewer-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Birthday photograph"
          >

            <div className="birthday-viewer-header">
              <h3>Birthday photograph</h3>

              <button
                type="button"
                className="birthday-crop-close"
                onClick={() => setViewPhoto(false)}
                aria-label="Close photograph"
              >
                <FiX />
              </button>
            </div>

            <div className="birthday-viewer-image">
              <img
                src={photoUrl}
                alt="Your uploaded birthday photograph"
              />
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default ProfilePage;
