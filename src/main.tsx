import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/funnel-sans";
import "@fontsource-variable/funnel-display";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
