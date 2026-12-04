import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { PageImport } from "./ui/Importer";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {location.pathname === "/importer" ? <PageImport /> : <App />}
  </StrictMode>,
);
