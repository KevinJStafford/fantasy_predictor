import React from "react";
import App from "./components/App";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import ReactDOM from "react-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import ThemeRoot from "./components/ThemeRoot";

ReactDOM.render(
  <ErrorBoundary>
    <ThemeRoot>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeRoot>
  </ErrorBoundary>,
  document.getElementById("root")
);
