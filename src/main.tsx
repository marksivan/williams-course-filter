import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { TimeFormatProvider } from "./context/TimeFormatContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TimeFormatProvider>
      <App />
    </TimeFormatProvider>
  </StrictMode>,
);
