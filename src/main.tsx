import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/funnel-sans";
import "@fontsource-variable/funnel-display";
import App, { createQueryClient } from "./App.tsx";
import { readInitialState } from "./ssr/initialState";
import "./index.css";

const root = document.getElementById("root")!;
const initial = readInitialState(document);
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App queryClient={createQueryClient(initial)} initial={initial} />
    </BrowserRouter>
  </React.StrictMode>
);

// A page the server rendered is taken over as it stands; any other starts empty.
if (initial) hydrateRoot(root, app);
else createRoot(root).render(app);
