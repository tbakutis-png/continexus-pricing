import React from "react";
import Calculator from "./calculator/Calculator";
import "./styles.css";

export default function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-mark">CX</span>
          <div>
            <div className="brand-name">CONTINEXUS</div>
            <div className="brand-sub">LTL Pricing Desk</div>
          </div>
        </div>
        <div className="topbar-meta">MVP scope — Italy → Lithuania</div>
      </header>
      <main className="main-area">
        <Calculator />
      </main>
    </div>
  );
}
