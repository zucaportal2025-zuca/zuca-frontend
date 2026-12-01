import {
  enable,
  disable,
  isEnabled,
  setFetchMethod,
} from "darkreader";

setFetchMethod(window.fetch);

const options = {
  brightness: 100,
  contrast: 110,
  sepia: 0,
  darkSchemeBackgroundColor: "#121212",
  darkSchemeTextColor: "#e5e7eb",
  lightSchemeBackgroundColor: "#ffffff",
  lightSchemeTextColor: "#1f2937",
};

export const enableDark = () => enable(options);

export const disableDark = () => disable();

export const toggleDark = () => {
  if (isEnabled()) {
    disableDark();
    localStorage.setItem("theme", "light");
  } else {
    enableDark();
    localStorage.setItem("theme", "dark");
  }
};

export const initializeDark = () => {
  const theme = localStorage.getItem("theme");

  if (theme === "dark") {
    enableDark();
  }
};