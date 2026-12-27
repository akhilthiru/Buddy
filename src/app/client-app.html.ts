import {
  calculateProfileCompletion,
  calculateRoomCompletion,
  calculateRoomRequiredProgress,
  isRoomLive,
  getRoomMissingRequiredFields,
  getMissingBasicFields,
} from '../lib/profile-progress.ts';
import { createAutoSaveController } from '../lib/auto-save.ts';
import { renderStatusDot, formatLastOnline } from '../lib/presence.ts';

export function renderClientAppHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#FF6B4A">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="Buddy">
  <meta property="og:image" content="/og-image.png">
  <meta name="twitter:image" content="/og-image.png">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
  <link rel="stylesheet" href="/tokens.css">
  <title>Buddy – Person-First Flatmate & Roommate Discovery | Thiruvananthapuram</title>
  <style>
    :root {
      --primary: var(--brand-primary);
      --primary-hover: var(--brand-primary-hover);
      --primary-active: var(--brand-primary-active);
      --on-primary: var(--brand-on-primary);
      --primary-dark: var(--brand-tint-text);
      --primary-light: var(--brand-tint);
      --primary-50: var(--brand-tint);
      --primary-100: var(--brand-tint);
      --primary-200: rgba(255, 107, 74, 0.35);
      --primary-300: rgba(255, 107, 74, 0.5);
      --accent: var(--brand-primary);
      --accent-dark: var(--brand-tint-text);
      --accent-light: var(--brand-tint);
      --bg: #F4F5F7;
      --card-bg: #FFFFFF;
      --card-border: rgba(15, 23, 42, 0.06);
      --card-divider: rgba(15, 23, 42, 0.06);
      --card-shadow: 0 2px 10px rgba(15, 23, 42, 0.045), 0 1px 2px rgba(15, 23, 42, 0.03);
      --card-radius: 16px;
      --card-padding: 18px;
      --card-gap: 12px;
      --surface-subtle: #F1F5F9;
      --pill-muted-bg: rgba(15, 23, 42, 0.035);
      --text: #0F172A;
      --text-muted: #64748B;
      --border: #E2E8F0;
      --verified-blue: #1D9BF0;
      --tooltip-bg: #0F172A;
      --tooltip-text: #FFFFFF;
      --success: #10B981;
      --room-progress-tint-start: rgba(16, 185, 129, 0.10);
      --room-progress-tint-end: rgba(16, 185, 129, 0.04);
      --room-progress-border: rgba(16, 185, 129, 0.24);
      --warning: #F59E0B;
      --danger: #EF4444;
      --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
      --shadow-md: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
      --shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05);
      --shadow-xl: 0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04);
    }

    @media (prefers-color-scheme: dark) {
      :root[data-supports-dark="true"]:not([data-theme="light"]) {
        --bg: #0F1115;
        --card-bg: #18181B;
        --card-border: rgba(255, 255, 255, 0.08);
        --card-divider: rgba(255, 255, 255, 0.08);
        --card-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
        --surface-subtle: #232730;
        --pill-muted-bg: rgba(255, 255, 255, 0.045);
        --text: #FAFAFA;
        --text-muted: #A1A1AA;
        --border: #27272A;
        --verified-blue: #38BDF8;
        --tooltip-bg: #F4F4F5;
        --tooltip-text: #111111;
        --brand-tint: #2E1612;
        --brand-tint-text: #FF856B;
        --room-progress-tint-start: rgba(16, 185, 129, 0.14);
        --room-progress-tint-end: rgba(16, 185, 129, 0.06);
        --room-progress-border: rgba(16, 185, 129, 0.28);
      }
    }
    :root[data-theme="dark"] {
      --bg: #0F1115;
      --card-bg: #18181B;
      --card-border: rgba(255, 255, 255, 0.08);
      --card-divider: rgba(255, 255, 255, 0.08);
      --card-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
      --surface-subtle: #232730;
      --pill-muted-bg: rgba(255, 255, 255, 0.045);
      --text: #FAFAFA;
      --text-muted: #A1A1AA;
      --border: #27272A;
      --verified-blue: #38BDF8;
      --tooltip-bg: #F4F4F5;
      --tooltip-text: #111111;
      --brand-tint: #2E1612;
      --brand-tint-text: #FF856B;
      --room-progress-tint-start: rgba(16, 185, 129, 0.14);
      --room-progress-tint-end: rgba(16, 185, 129, 0.06);
      --room-progress-border: rgba(16, 185, 129, 0.28);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html { overflow-x: clip; }
    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
    }

    /* Top Sticky App Header */
    .app-header {
      background: var(--card-bg);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 100;
      box-shadow: var(--shadow-sm);
    }
    .header-inner {
      max-width: 1280px;
      margin: 0 auto;
      height: 64px;
      padding: 0 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      text-decoration: none;
    }
    .brand-logo {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 0;
    }
    .brand-logo-img {
      height: 26px;
      width: auto;
      display: block;
    }
    .brand-label {
      font-weight: 900;
      font-size: 20px;
      line-height: 1;
      letter-spacing: -0.4px;
      text-transform: uppercase;
      color: var(--text);
    }
    .brand-pill {
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      font-size: 11px;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.5px;
    }
    .brand-location {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      background: var(--surface-subtle);
      padding: 4px 10px;
      border-radius: 20px;
      display: none;
    }
    @media (min-width: 640px) {
      .brand-location { display: flex; align-items: center; gap: 4px; }
    }

    /* Desktop Navigation Tabs in Header */
    .desktop-nav {
      display: none;
      align-items: center;
      gap: 6px;
    }
    @media (min-width: 860px) {
      .desktop-nav { display: flex; }
    }
    .nav-btn {
      padding: 8px 14px;
      border-radius: 8px;
      border: none;
      background: none;
      font-size: 14px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.15s ease;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .nav-btn:hover { background: #F1F5F9; color: var(--text); }
    .nav-btn.active { background: var(--brand-tint); color: var(--brand-tint-text); font-weight: 700; }
    .badge-count {
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      font-size: 11px;
      font-weight: 800;
      padding: 1px 6px;
      border-radius: 10px;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .persona-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--card-bg);
      border: 1px solid var(--border);
      padding: 4px 12px 4px 5px;
      border-radius: 24px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .persona-badge:hover { border-color: var(--primary); box-shadow: var(--shadow-sm); }
    .persona-badge img { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; display: block; }
    .persona-badge span { font-size: 13px; font-weight: 700; color: var(--text); }
    .persona-badge .header-avatar-fallback {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--surface-subtle);
      color: var(--text-muted);
      font-size: 11px;
      font-weight: 800;
      flex-shrink: 0;
    }
    .badge-incomplete {
      font-size: 10px;
      background: #FEF3C7;
      color: #92400E;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 10px;
    }

    /* Onboarding Mode: conversational Bumble-style flow without distraction */
    body.onboarding-mode .app-header,
    body.onboarding-mode .mobile-bottom-nav {
      display: none !important;
    }

    body.onboarding-mode {
      background: #F8FAFC;
    }
    body.onboarding-mode .app-main {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }

    /* Login & Authentication Gateway Card */
    .login-container {
      max-width: 440px;
      width: 100%;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid var(--border);
      border-radius: 24px;
      padding: 28px 24px;
      box-sizing: border-box;
      box-shadow: 0 20px 40px -15px rgba(0,0,0,0.07), 0 0 1px 1px rgba(0,0,0,0.04);
      text-align: center;
    }
    @media (max-width: 480px) {
      .login-container {
        padding: 24px 18px;
      }
    }
    .login-persona-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-top: 14px;
      text-align: left;
    }
    .login-persona-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: #F8FAFC;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .login-persona-chip:hover {
      border-color: var(--primary);
      background: var(--primary-50);
    }
    .login-persona-chip img {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      object-fit: cover;
    }
    .login-persona-chip .name {
      font-size: 12px;
      font-weight: 700;
      color: var(--text);
    }
    .login-persona-chip .role {
      font-size: 10px;
      color: var(--text-muted);
    }

    /* Mobile Bottom Navigation Bar (Screens < 860px) */
    .mobile-bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 60px;
      background: var(--card-bg);
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-around;
      align-items: center;
      z-index: 100;
      box-shadow: 0 -4px 10px rgba(0,0,0,0.03);
    }
    @media (min-width: 860px) {
      .mobile-bottom-nav { display: none; }
    }
    .m-nav-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--text-muted);
      cursor: pointer;
      background: none;
      border: none;
      flex: 1;
      height: 100%;
      font-size: 10px;
      font-weight: 600;
      position: relative;
    }
    .m-nav-item.active { color: var(--brand-tint-text); font-weight: 700; }
    .m-nav-icon { font-size: 18px; }

    /* Main Content Area */
    .app-main {
      flex: 1;
      max-width: 1280px;
      width: 100%;
      min-width: 0;
      margin: 0 auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      padding-bottom: 80px;
    }
    @media (max-width: 768px) {
      .app-main { padding: 10px 8px 80px 8px; }
    }
    @media (min-width: 860px) {
      .app-main { padding-bottom: 40px; }
    }

    .view-panel { display: none; width: 100%; min-width: 0; flex-direction: column; }
    .view-panel.active { display: flex; animation: fadeIn 0.2s ease-in; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

    /* -------------------------------------------------------------
       PROGRESSIVE CONVERSATIONAL ONBOARDING (BUMBLE-STYLE)
       ------------------------------------------------------------- */
    .wizard-container {
      max-width: 540px;
      width: 100%;
      margin: 20px auto;
      background: #FFFFFF;
      border: 1px solid var(--border);
      border-radius: 24px;
      padding: 32px 28px;
      box-shadow: var(--shadow-xl);
      box-sizing: border-box;
      overflow: hidden;
      position: relative;
    }
    @media (max-width: 600px) {
      .wizard-container {
        padding: 20px 16px;
        margin: 8px auto;
        border-radius: 20px;
        border: none;
        box-shadow: none;
        background: transparent;
      }
    }

    .onboarding-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 20px;
      min-height: 36px;
    }
    .onboarding-back-btn {
      background: #F1F5F9;
      border: none;
      padding: 7px 14px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: 700;
      color: var(--text);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .onboarding-back-btn:hover {
      background: #E2E8F0;
    }
    .onboarding-step-counter {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .onboarding-exit-btn {
      background: transparent;
      border: 1px solid var(--border);
      border-radius: 50%;
      width: 44px;
      height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--text);
      cursor: pointer;
      transition: all 0.15s ease;
      flex-shrink: 0;
    }
    .onboarding-exit-btn:hover {
      background: #F1F5F9;
      border-color: #CBD5E1;
      color: var(--text);
    }
    .wizard-dismiss-footer {
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: center;
    }
    .wizard-later-btn {
      background: none;
      border: none;
      color: var(--text-muted);
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      padding: 10px 18px;
      min-height: 44px;
      border-radius: 12px;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .wizard-later-btn:hover {
      background: #F1F5F9;
      color: var(--text);
    }

    .wizard-progress-bar {
      display: flex;
      justify-content: space-between;
      margin-bottom: 28px;
      position: relative;
      width: 100%;
      box-sizing: border-box;
    }
    .wizard-progress-bar::before {
      content: "";
      position: absolute;
      top: 14px;
      left: 18px;
      right: 18px;
      height: 3px;
      background: #E2E8F0;
      z-index: 1;
      border-radius: 2px;
    }
    .progress-fill {
      position: absolute;
      top: 14px;
      left: 18px;
      height: 3px;
      background: var(--primary);
      z-index: 2;
      transition: width 0.3s ease;
      width: 0%;
      max-width: calc(100% - 36px);
      border-radius: 2px;
    }
    .step-node {
      position: relative;
      z-index: 3;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      user-select: none;
      transition: transform 0.15s ease;
    }
    .step-node:hover .step-circle {
      border-color: var(--primary);
      transform: scale(1.1);
      box-shadow: 0 0 0 3px var(--primary-light);
    }
    .step-node:hover .step-label {
      color: var(--primary-dark);
    }
    .step-node:active {
      transform: scale(0.96);
    }
    .step-circle {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: white;
      border: 2px solid #CBD5E1;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 800;
      color: var(--text-muted);
      transition: all 0.2s;
    }
    .step-node.active .step-circle {
      border-color: var(--brand-primary);
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      box-shadow: 0 0 0 4px var(--brand-tint);
    }
    .step-node.completed .step-circle {
      border-color: var(--brand-primary);
      background: var(--brand-primary);
      color: var(--brand-on-primary);
    }
    .step-label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-muted);
    }
    .step-node.active .step-label { color: var(--brand-tint-text); font-weight: 800; }
    .step-node.completed .step-label { color: var(--brand-tint-text); }

    .wizard-step { display: none; flex-direction: column; gap: 20px; }
    .wizard-step.active { display: flex; animation: slideLeft 0.25s ease-out; }
    @keyframes slideLeft { from { transform: translateX(20px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }

    .step-title-group h2 { font-size: 24px; font-weight: 900; color: var(--text); letter-spacing: -0.5px; }
    .step-title-group p { font-size: 14px; color: var(--text-muted); margin-top: 6px; line-height: 1.5; }

    .form-group { display: flex; flex-direction: column; gap: 8px; }
    .form-group label { font-size: 13.5px; font-weight: 700; color: var(--text); }
    .form-group input, .form-group select, .form-group textarea {
      padding: 13px 16px;
      border: 1.5px solid var(--border);
      border-radius: 12px;
      font-size: 15px;
      outline: none;
      transition: border-color 0.15s;
    }
    .form-group input:focus, .form-group select:focus, .form-group textarea:focus {
      border-color: var(--brand-primary);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 600px) { .form-row { grid-template-columns: 1fr; } }

    /* Interactive Suburb Pills */
    .suburb-pills-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 6px;
    }
    .suburb-pill {
      padding: 7px 13px;
      border-radius: 20px;
      border: 1px solid var(--border);
      background: #F8FAFC;
      font-size: 13px;
      font-weight: 600;
      color: var(--text);
      cursor: pointer;
      transition: all 0.15s ease;
      user-select: none;
    }
    .suburb-pill:hover {
      border-color: var(--brand-primary);
      background: var(--brand-tint);
    }
    .suburb-pill.selected {
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      border-color: var(--brand-primary);
      box-shadow: 0 2px 4px rgba(255, 107, 74, 0.25);
    }

    /* Modality Cards in Wizard */
    .modality-cards-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }
    @media (max-width: 640px) { .modality-cards-grid { grid-template-columns: 1fr; } }
    .modality-select-card {
      border: 2px solid var(--border);
      border-radius: 16px;
      padding: 16px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: all 0.15s ease;
      background: white;
      position: relative;
    }
    .modality-select-card:hover { border-color: var(--primary); transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .modality-select-card.selected {
      border-color: var(--primary);
      background: var(--primary-50);
      box-shadow: 0 0 0 2px var(--primary);
    }
    .modality-icon { font-size: 28px; }
    .modality-title { font-size: 14px; font-weight: 800; color: var(--text); }
    .modality-desc { font-size: 12px; color: var(--text-muted); line-height: 1.4; }

    /* Lifestyle Question Cards */
    .lifestyle-question {
      background: #F8FAFC;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .question-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .question-title { font-size: 13px; font-weight: 700; color: var(--text); }

    /* Dedicated Full-Screen Selection Page & Overview Rows (Item 3) */
    /* Dedicated Full-Screen Selection Page & Overview Rows */
    .selection-overview-list {
      display: flex;
      flex-direction: column;
      margin-top: 4px;
      border-top: 1px solid var(--border-light, #F1F5F9);
    }
    .selection-overview-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 2px;
      background: transparent;
      border: none;
      border-bottom: 1px solid var(--border-light, #F1F5F9);
      cursor: pointer;
      transition: background 0.15s ease;
      min-height: 46px; /* Meets >=44px WCAG touch target */
      box-sizing: border-box;
      outline: none;
      width: 100%;
    }
    .selection-overview-row:hover {
      background: rgba(248, 250, 252, 0.8);
    }
    .selection-overview-row:focus-visible {
      background: rgba(241, 245, 249, 0.9);
      outline: 2px solid var(--brand-focus-ring);
      outline-offset: -2px;
    }
    .selection-overview-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1 1 auto;
      overflow: hidden;
    }
    .selection-overview-icon {
      width: 24px;
      min-width: 24px;
      max-width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted, #94A3B8);
      flex-shrink: 0;
    }
    .selection-overview-label {
      font-size: 13.5px;
      font-weight: 500; /* Regular weight */
      color: var(--text, #1E293B);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .selection-overview-right {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      flex-shrink: 0;
      max-width: 56%;
      min-width: 0;
    }
    .selection-overview-value {
      font-size: 13.5px;
      font-weight: 400; /* Matching size, regular/lighter weight */
      color: var(--text-secondary, #64748B); /* Secondary lighter color */
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-align: right;
    }
    .selection-overview-value.empty {
      color: var(--text-muted, #94A3B8);
      font-weight: 400;
      font-style: normal; /* In the same position and style as filled values */
    }
    .selection-overview-chevron {
      width: 12px;
      min-width: 12px;
      max-width: 12px;
      font-size: 16px;
      color: #94A3B8;
      line-height: 1;
      font-weight: 400;
      flex-shrink: 0;
      text-align: right;
    }

    /* Dedicated Full-Screen Selection Modal Page */
    .fullscreen-selection-overlay {
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: white;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      box-sizing: border-box;
      padding-top: env(safe-area-inset-top, 0px);
      padding-bottom: env(safe-area-inset-bottom, 0px);
      padding-left: env(safe-area-inset-left, 0px);
      padding-right: env(safe-area-inset-right, 0px);
      animation: selectionSlideUp 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes selectionSlideUp {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .fullscreen-selection-container {
      display: flex;
      flex-direction: column;
      min-height: 100%;
      max-width: 580px;
      margin: 0 auto;
      width: 100%;
      box-sizing: border-box;
    }
    .fullscreen-selection-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 18px;
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      background: white;
      z-index: 10;
    }
    .fullscreen-selection-close-btn {
      background: transparent;
      border: 1px solid var(--border);
      border-radius: 50%;
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .fullscreen-selection-close-btn:hover {
      background: #F1F5F9;
      border-color: #CBD5E1;
    }
    .fullscreen-selection-category {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }
    .fullscreen-selection-body {
      flex: 1;
      padding: 28px 22px 20px 22px;
      display: flex;
      flex-direction: column;
    }
    .fullscreen-selection-hero {
      text-align: center;
      margin-bottom: 24px;
    }
    .fullscreen-selection-hero-icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 12px auto;
      color: var(--brand-primary);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .fullscreen-selection-hero-title {
      font-size: 21px;
      font-weight: 800;
      color: var(--text);
      margin: 0 0 6px 0;
      letter-spacing: -0.02em;
      line-height: 1.3;
    }
    .fullscreen-selection-hero-subtext {
      font-size: 13.5px;
      color: var(--text-muted);
      margin: 0;
      line-height: 1.45;
    }
    .fullscreen-selection-options {
      display: flex;
      flex-direction: column;
      gap: 11px;
      flex: 1;
    }
    .selection-option-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px 17px;
      border: 1.5px solid var(--border);
      border-radius: 16px;
      background: white;
      cursor: pointer;
      min-height: 52px;
      transition: all 0.16s ease;
      box-sizing: border-box;
      text-align: left;
      outline: none;
    }
    .selection-option-card:hover {
      border-color: var(--brand-primary);
      background: var(--brand-tint);
    }
    .selection-option-card:focus-visible {
      border-color: var(--brand-primary);
      outline: 2px solid var(--brand-focus-ring);
      outline-offset: 2px;
    }
    .selection-option-card.selected {
      border-color: var(--brand-primary);
      background: var(--brand-tint);
      box-shadow: 0 0 0 1px var(--brand-primary);
    }
    .selection-option-content {
      flex: 1;
      min-width: 0;
      padding-right: 12px;
    }
    .selection-option-title {
      font-size: 14.5px;
      font-weight: 700;
      color: var(--text);
      margin-bottom: 2px;
    }
    .selection-option-desc {
      font-size: 12.5px;
      color: var(--text-muted);
      line-height: 1.4;
    }
    .selection-option-indicator {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 2px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .selection-option-card.selected .selection-option-indicator {
      border-color: var(--brand-primary);
      background: var(--brand-primary);
      color: var(--brand-on-primary);
    }
    .selection-option-indicator svg {
      display: none;
    }
    .selection-option-card.selected .selection-option-indicator svg {
      display: block;
    }
    .fullscreen-selection-skip-btn {
      background: transparent;
      border: none;
      font-size: 14px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      padding: 10px 16px;
      min-height: 44px;
      min-width: 44px;
      transition: color 0.15s ease;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .fullscreen-selection-skip-btn:hover {
      color: var(--text);
    }
    .fullscreen-selection-footer {
      padding: 14px 20px;
      border-top: 1px solid var(--border);
      background: white;
      position: sticky;
      bottom: 0;
      z-index: 10;
    }

    /* Interests Card (Profile Overview) */
    .interests-card-clickable {
      cursor: pointer;
    }
    .interests-card-heading-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }
    .interests-card-action-btn {
      width: 36px;
      height: 36px;
      margin-right: -4px;
      background: transparent;
      border: none;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .interests-card-plus-circle {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #F1F5F9;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #475569;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .interests-card-clickable:hover .interests-card-plus-circle {
      background: #E2E8F0;
      color: #0F172A;
    }
    .interests-card-chevron {
      color: #9CA3AF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .interests-card-subtitle {
      font-size: 13px;
      color: var(--text-muted);
      margin: 0 0 12px 0;
    }
    .interests-empty-hint {
      font-size: 13px;
      color: #9CA3AF;
    }
    .interests-overview-badges-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      width: 100%;
      min-width: 0;
    }
    .interests-overview-badge {
      display: inline-flex;
      align-items: center;
      flex: 0 0 auto;
      gap: 6px;
      width: auto;
      max-width: 100%;
      min-width: 0;
      min-height: 30px;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-subtle);
      border: 1px solid var(--card-divider);
      color: var(--text);
      font-size: 13px;
      font-weight: 500;
      line-height: 1.25;
      white-space: nowrap;
      box-sizing: border-box;
    }
    .interests-overview-badge-icon {
      font-size: 14px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
      flex-shrink: 0;
    }

    /* Dedicated Full-Screen Interests & Furnishing Selection Overlays */
    body.interests-overlay-open .mobile-bottom-nav,
    body.furnishing-overlay-open .mobile-bottom-nav {
      display: none !important;
    }
    .interests-overlay-root {
      z-index: 99999;
      height: 100dvh;
      overflow: hidden;
      padding-bottom: 0;
    }
    .interests-overlay-container {
      height: 100%;
      max-height: 100dvh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .interests-overlay-body {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 12px 20px 92px 20px;
    }
    .interests-counter-text {
      font-size: 13.5px;
      font-weight: 600;
      color: #64748B;
      padding: 4px 0 8px 0;
      text-align: left;
    }
    .interests-categories-list {
      padding: 0;
    }
    .interests-cat-block {
      padding: 20px 0;
      border-bottom: 1px solid #E5E7EB;
      margin-bottom: 0;
    }
    .interests-cat-block:first-child {
      padding-top: 8px;
    }
    .interests-cat-block:last-child {
      border-bottom: none;
      padding-bottom: 8px;
    }
    .interests-cat-title {
      font-size: 16px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 12px;
      display: flex;
      align-items: baseline;
      gap: 6px;
    }
    .interests-cat-count {
      font-size: 13px;
      font-weight: 500;
      color: #6B7280;
    }
    .interests-pills-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      width: 100%;
      min-width: 0;
    }
    .interest-pill-badge {
      height: 34px;
      padding: 6px 10px;
      border-radius: 9999px;
      border: 1px solid #E5E7EB;
      background: #FFFFFF;
      font-size: 13px;
      font-weight: 500;
      color: #111111;
      display: inline-flex;
      align-items: center;
      flex: 0 0 auto;
      width: auto;
      max-width: 100%;
      white-space: nowrap;
      gap: 6px;
      cursor: pointer;
      user-select: none;
      transition: all 0.15s ease;
      outline: none;
      box-sizing: border-box;
    }
    .interest-pill-badge:hover:not(.disabled) {
      border-color: #D1D5DB;
      background: #F9FAFB;
    }
    .interest-pill-badge:focus-visible {
      border-color: #111111;
      box-shadow: 0 0 0 2px rgba(17, 17, 17, 0.2);
    }
    .interest-pill-badge.selected {
      border-color: #111111;
      background: #111111;
      color: #FFFFFF;
      font-weight: 600;
    }
    .interest-pill-badge.disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .interest-pill-icon {
      font-size: 14px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
      flex-shrink: 0;
    }
    .profile-minimal-actions {
      margin-top: 24px;
      padding: 0 0 calc(92px + env(safe-area-inset-bottom, 0px)) 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .profile-minimal-action-btn {
      background: transparent;
      border: none;
      padding: 0 12px;
      min-height: 44px;
      width: 200px;
      max-width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 15px;
      font-weight: 500;
      cursor: pointer;
      text-align: center;
      border-radius: 8px;
      transition: background 0.12s ease;
    }
    .profile-minimal-action-btn:hover:not(:disabled),
    .profile-minimal-action-btn:active:not(:disabled) {
      background: #F3F4F6;
    }
    .profile-minimal-action-btn:focus-visible {
      outline: 2px solid #111111;
      outline-offset: 2px;
    }
    .profile-minimal-action-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .profile-logout-btn {
      color: #111111;
    }
    .profile-delete-btn {
      color: #B91C1C;
    }
    .profile-minimal-divider {
      width: 40%;
      max-width: 160px;
      height: 1px;
      background: #E5E7EB;
    }
    .interest-pill-label {
      line-height: 1.2;
    }
    .interest-pill-action {
      font-size: 14px;
      font-weight: 700;
      margin-left: 1px;
      color: #64748B;
      line-height: 1;
    }
    .interest-pill-badge.selected .interest-pill-action {
      color: white;
    }
    .interest-show-more-btn {
      background: none;
      border: none;
      padding: 0;
      min-height: 44px;
      font-size: 14px;
      font-weight: 600;
      color: #111111;
      cursor: pointer;
      text-decoration: none;
      margin-top: 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .interest-show-more-btn:hover {
      color: #000000;
      opacity: 0.75;
    }
    .interests-sticky-footer {
      position: sticky;
      bottom: 0;
      left: 0;
      right: 0;
      flex-shrink: 0;
      padding: 12px 20px calc(12px + env(safe-area-inset-bottom, 0px));
      background: #FFFFFF;
      border-top: 1px solid #E5E7EB;
      box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);
      z-index: 20;
    }
    .interests-continue-btn {
      width: 100%;
      height: 48px;
      min-height: 48px;
      border-radius: 9999px;
      background: #111111;
      color: white;
      padding: 0 20px;
      font-weight: 700;
      font-size: 15px;
      border: none;
      cursor: pointer;
      display: flex;
      justify-content: center;
      align-items: center;
      transition: background 0.15s ease;
    }
    .interests-continue-btn:hover:not(:disabled) {
      background: #1E293B;
    }
    .interests-continue-btn:disabled {
      background: #E5E7EB;
      color: #9CA3AF;
      cursor: not-allowed;
    }

    /* Bumble-style Option Selection Cards */
    .option-cards-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 10px;
    }
    .option-select-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 13px 16px;
      background: #FFFFFF;
      border: 1.5px solid var(--border);
      border-radius: 14px;
      cursor: pointer;
      transition: all 0.15s ease;
      user-select: none;
    }
    .option-select-card:hover {
      border-color: #CBD5E1;
      background: #F8FAFC;
    }
    .option-select-card.selected {
      border-color: var(--primary);
      background: var(--primary-50);
      box-shadow: 0 0 0 1.5px var(--primary);
    }
    .option-icon {
      font-size: 22px;
      line-height: 1;
      flex-shrink: 0;
    }
    .option-content {
      flex: 1;
      min-width: 0;
    }
    .option-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--text);
      line-height: 1.25;
    }
    .option-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 2px;
      line-height: 1.3;
    }
    .option-radio {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2px solid #CBD5E1;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s ease;
      background: white;
    }
    .option-select-card.selected .option-radio {
      border-color: var(--brand-primary);
      background: var(--brand-primary);
    }
    .option-select-card.selected .option-radio::after {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--brand-on-primary);
    }

    /* Buttons */
    .btn {
      padding: 12px 20px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      border: none;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .btn-primary { background: var(--brand-primary); color: var(--brand-on-primary); }
    .btn-primary:hover { background: var(--brand-primary-hover); }
    .btn-primary:active { background: var(--brand-primary-active); }
    .btn-secondary { background: var(--brand-ink); color: #FFFFFF; }
    .btn-secondary:hover { opacity: 0.88; }
    .btn-outline { background: white; border: 1.5px solid var(--brand-ink); color: var(--brand-ink); }
    .btn-outline:hover { background: var(--brand-tint); border-color: var(--brand-ink); color: var(--brand-ink); }
    .wizard-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 24px;
      width: 100%;
      box-sizing: border-box;
    }
    .wizard-actions .btn {
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      min-height: 44px;
      box-sizing: border-box;
    }
    .wizard-actions .btn-primary {
      flex: 1 1 auto;
      justify-content: center;
    }
    .wizard-actions .btn-secondary,
    .wizard-actions .btn-outline {
      flex: 0 1 auto;
    }
    @media (max-width: 520px) {
      .wizard-actions {
        flex-direction: column-reverse;
        gap: 8px;
      }
      .wizard-actions .btn {
        width: 100%;
        justify-content: center;
        white-space: normal;
        text-align: center;
      }
    }

    /* -------------------------------------------------------------
       SCREEN: DISCOVERY STAGE (RESPONSIVE FLUID LAYOUT)
       ------------------------------------------------------------- */
    .discover-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      max-width: 520px;
      margin: 0 auto;
      width: 100%;
      min-width: 0;
    }

    .card-deck-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      width: 100%;
      min-width: 0;
    }
    .card-stack {
      width: 100%;
      min-width: 0;
      min-height: 480px;
      position: relative;
    }
    .swipe-card {
      position: relative;
      width: 100%;
      min-width: 0;
      border-radius: var(--card-radius);
      background: transparent;
      box-shadow: none;
      border: none;
      overflow: visible;
      display: flex;
      flex-direction: column;
      gap: var(--card-gap);
      cursor: grab;
      user-select: none;
      touch-action: pan-y;
      transition: transform 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.2s;
    }
    .swipe-card.is-back-card {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 100%;
      pointer-events: none;
      overflow: hidden;
      opacity: 0;
    }
    .card-stack:has(.swipe-card.dragging) .swipe-card.is-back-card {
      opacity: 0.7;
    }
    .swipe-card.dragging { cursor: grabbing; transition: none; }

    /* Reusable InfoCard, PropertyRow & ParamBadge */
    .info-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--card-radius);
      padding: 14px 16px;
      box-shadow: var(--card-shadow);
      display: flex;
      flex-direction: column;
      gap: 10px;
      position: relative;
      min-width: 0;
    }
    .info-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }
    .info-card-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.03em;
      text-transform: uppercase;
      margin: 0;
    }
    .info-card-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .property-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .property-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      font-size: 13.5px;
      line-height: 1.45;
      min-width: 0;
      padding: 2px 0;
    }
    .property-row-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--text-muted);
      font-weight: 500;
      flex-shrink: 0;
      min-width: 0;
    }
    .property-row-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--surface-subtle);
      color: var(--text-muted);
      flex-shrink: 0;
    }
    .property-row-icon[data-icon="wallet"] { background: #DCFCE7; color: #15803D; }
    .property-row-icon[data-icon="bills"] { background: #ECFDF5; color: #059669; }
    .property-row-icon[data-icon="vibe"] { background: #F3E8FF; color: #7E22CE; }
    .property-row-icon[data-icon="calendar"] { background: #DBEAFE; color: #2563EB; }
    .property-row-icon[data-icon="users"] { background: #E0F2FE; color: #0284C7; }
    .property-row-icon[data-icon="sleep"] { background: #EDE9FE; color: #6D28D9; }
    .property-row-icon[data-icon="home"],
    .property-row-icon[data-icon="pin"] { background: #FEE2E2; color: #DC2626; }
    .property-row-icon svg {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }
    .property-row-label {
      color: var(--text-muted);
      font-weight: 600;
      white-space: nowrap;
    }
    .property-row-val {
      color: var(--text);
      font-weight: 600;
      text-align: right;
      word-break: break-word;
      overflow-wrap: anywhere;
      min-width: 0;
    }
    @media (max-width: 380px) {
      .property-row {
        gap: 8px;
        font-size: 13px;
      }
      .property-row-label {
        white-space: normal;
      }
    }

    /* Plain hybrid label: value rows (Work and education) */
    .plain-kv-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .plain-kv-row {
      font-size: 14px;
      line-height: 1.45;
      color: var(--text);
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .plain-kv-label {
      color: var(--text-muted);
      font-weight: 500;
      margin-right: 4px;
    }
    .plain-kv-val {
      color: var(--text);
      font-weight: 400;
    }

    /* Inline Parameter Badges (<ParamBadge parameter option />) */
    .param-badges-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      width: 100%;
      min-width: 0;
    }
    .param-badge {
      --icon-bg: rgba(15, 23, 42, 0.06);
      --icon-fg: #475569;
      position: relative;
      display: inline-flex;
      align-items: center;
      flex: 0 0 auto;
      gap: 6px;
      background: var(--surface-subtle);
      border: 1px solid var(--card-divider);
      color: var(--text);
      font-size: 13px;
      font-weight: 500;
      line-height: 1.25;
      padding: 4px 10px;
      min-height: 30px;
      border-radius: 999px;
      cursor: pointer;
      text-align: left;
      width: auto;
      max-width: 100%;
      min-width: 0;
      white-space: nowrap;
      box-sizing: border-box;
      transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .param-badge::after {
      content: '';
      position: absolute;
      left: -2px;
      right: -2px;
      top: 50%;
      transform: translateY(-50%);
      min-height: 44px;
      border-radius: 999px;
    }
    .param-badge[data-param="location"] {
      --icon-bg: #FEE2E2;
      --icon-fg: #DC2626;
    }
    .param-badge[data-param="budget"] {
      --icon-bg: #DCFCE7;
      --icon-fg: #15803D;
    }
    .param-badge[data-param="moveInFlexibility"] {
      --icon-bg: #DBEAFE;
      --icon-fg: #2563EB;
    }
    .param-badge[data-param="occupation"] {
      --icon-bg: #FEF3C7;
      --icon-fg: #B45309;
    }
    .param-badge[data-param="collegeOrCompany"],
    .param-badge[data-param="education"],
    .param-badge[data-param="workMode"] {
      --icon-bg: #FFEDD5;
      --icon-fg: #C2410C;
    }
    .param-badge[data-param="sleep"] {
      --icon-bg: #EDE9FE;
      --icon-fg: #6D28D9;
    }
    .param-badge[data-param="cleanliness"] {
      --icon-bg: #E0E7FF;
      --icon-fg: #4F46E5;
    }
    .param-badge[data-param="vibe"] {
      --icon-bg: #F3E8FF;
      --icon-fg: #7E22CE;
    }
    .param-badge[data-param="roomPetsAllowed"] {
      --icon-bg: #FFEDD5;
      --icon-fg: #C2410C;
    }
    .param-badge[data-param="roomCookingAllowed"] {
      --icon-bg: #FEF3C7;
      --icon-fg: #D97706;
    }
    .param-badge[data-param="food"] {
      --icon-bg: #D1FAE5;
      --icon-fg: #059669;
    }
    .param-badge[data-param="visitors"],
    .param-badge[data-param="roomVisitorsPolicy"] {
      --icon-bg: #E0F2FE;
      --icon-fg: #0284C7;
    }
    .param-badge[data-param="sharing"] {
      --icon-bg: #CFFAFE;
      --icon-fg: #0891B2;
    }
    .param-badge[data-param="bills"] {
      --icon-bg: #DCFCE7;
      --icon-fg: #16A34A;
    }
    .param-badge[data-param="smoking"],
    .param-badge[data-param="roomSubstancePolicy"] {
      --icon-bg: #FFE4E6;
      --icon-fg: #BE123C;
    }
    .param-badge[data-param="drinking"] {
      --icon-bg: #FAE8FF;
      --icon-fg: #A21CAF;
    }
    .param-badge[data-param="gender"],
    .param-badge[data-param="preferredGender"],
    .param-badge[data-param="pronouns"] {
      --icon-bg: #E2E8F0;
      --icon-fg: #475569;
    }
    .param-badge[data-param="languages"] {
      --icon-bg: #CCFBF1;
      --icon-fg: #0F766E;
    }
    .param-badge[data-param="height"] {
      --icon-bg: #E7E5E4;
      --icon-fg: #57534E;
    }
    .param-badge[data-param="religion"],
    .param-badge[data-param="kids"] {
      --icon-bg: #FCE7F3;
      --icon-fg: #BE185D;
    }
    .param-badge[data-param="zodiac"],
    .param-badge[data-param="politics"] {
      --icon-bg: #EDE9FE;
      --icon-fg: #7C3AED;
    }
    .param-badge.is-muted {
      background: var(--pill-muted-bg);
      border-color: var(--card-divider);
      color: var(--text-muted);
      --icon-bg: rgba(15, 23, 42, 0.05);
      --icon-fg: var(--text-muted);
    }
    .param-badge:hover,
    .param-badge:focus-visible,
    .match-tip-wrap.is-open > .param-badge {
      background: var(--surface-subtle);
      border-color: var(--card-border);
      color: var(--text);
    }
    .param-badge.is-muted:hover,
    .param-badge.is-muted:focus-visible,
    .match-tip-wrap.is-open > .param-badge.is-muted {
      background: var(--surface-subtle);
      border-color: var(--card-border);
      color: var(--text);
    }
    .param-badge-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: var(--icon-bg);
      color: var(--icon-fg);
      flex-shrink: 0;
    }
    .param-badge-icon svg {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
    }
    @media (prefers-color-scheme: dark) {
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge {
        background: var(--surface-subtle);
        border-color: var(--card-divider);
        color: var(--text);
        --icon-bg: rgba(148, 163, 184, 0.18);
        --icon-fg: #CBD5E1;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="location"] {
        --icon-bg: rgba(248, 113, 113, 0.2);
        --icon-fg: #F87171;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="budget"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="bills"] {
        --icon-bg: rgba(74, 222, 128, 0.18);
        --icon-fg: #4ADE80;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="moveInFlexibility"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="visitors"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="roomVisitorsPolicy"] {
        --icon-bg: rgba(96, 165, 250, 0.18);
        --icon-fg: #60A5FA;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="occupation"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="workMode"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="collegeOrCompany"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="education"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="roomCookingAllowed"] {
        --icon-bg: rgba(251, 191, 36, 0.18);
        --icon-fg: #FBBF24;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="sleep"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="cleanliness"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="vibe"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="zodiac"],
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="politics"] {
        --icon-bg: rgba(167, 139, 250, 0.18);
        --icon-fg: #A78BFA;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge[data-param="roomPetsAllowed"] {
        --icon-bg: rgba(251, 146, 60, 0.18);
        --icon-fg: #FB923C;
      }
      :root[data-supports-dark="true"]:not([data-theme="light"]) .param-badge.is-muted {
        background: var(--pill-muted-bg);
        border-color: var(--card-divider);
        color: var(--text-muted);
        --icon-bg: rgba(255, 255, 255, 0.06);
        --icon-fg: var(--text-muted);
      }
    }
    :root[data-theme="dark"] .param-badge {
      background: var(--surface-subtle);
      border-color: var(--card-divider);
      color: var(--text);
      --icon-bg: rgba(148, 163, 184, 0.18);
      --icon-fg: #CBD5E1;
    }
    :root[data-theme="dark"] .param-badge[data-param="location"] {
      --icon-bg: rgba(248, 113, 113, 0.2);
      --icon-fg: #F87171;
    }
    :root[data-theme="dark"] .param-badge[data-param="budget"],
    :root[data-theme="dark"] .param-badge[data-param="bills"] {
      --icon-bg: rgba(74, 222, 128, 0.18);
      --icon-fg: #4ADE80;
    }
    :root[data-theme="dark"] .param-badge[data-param="moveInFlexibility"],
    :root[data-theme="dark"] .param-badge[data-param="visitors"],
    :root[data-theme="dark"] .param-badge[data-param="roomVisitorsPolicy"] {
      --icon-bg: rgba(96, 165, 250, 0.18);
      --icon-fg: #60A5FA;
    }
    :root[data-theme="dark"] .param-badge[data-param="occupation"],
    :root[data-theme="dark"] .param-badge[data-param="workMode"],
    :root[data-theme="dark"] .param-badge[data-param="collegeOrCompany"],
    :root[data-theme="dark"] .param-badge[data-param="education"],
    :root[data-theme="dark"] .param-badge[data-param="roomCookingAllowed"] {
      --icon-bg: rgba(251, 191, 36, 0.18);
      --icon-fg: #FBBF24;
    }
    :root[data-theme="dark"] .param-badge[data-param="sleep"],
    :root[data-theme="dark"] .param-badge[data-param="cleanliness"],
    :root[data-theme="dark"] .param-badge[data-param="vibe"],
    :root[data-theme="dark"] .param-badge[data-param="zodiac"],
    :root[data-theme="dark"] .param-badge[data-param="politics"] {
      --icon-bg: rgba(167, 139, 250, 0.18);
      --icon-fg: #A78BFA;
    }
    :root[data-theme="dark"] .param-badge[data-param="roomPetsAllowed"] {
      --icon-bg: rgba(251, 146, 60, 0.18);
      --icon-fg: #FB923C;
    }
    :root[data-theme="dark"] .param-badge.is-muted {
      background: var(--pill-muted-bg);
      border-color: var(--card-divider);
      color: var(--text-muted);
      --icon-bg: rgba(255, 255, 255, 0.06);
      --icon-fg: var(--text-muted);
    }
    .param-badge-text {
      min-width: 0;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .match-bio-divider {
      padding-top: 6px;
    }

    /* Shared Photo Hero Card (Profile + Room) */
    .match-hero-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--card-radius);
      padding: 0;
      box-shadow: var(--card-shadow);
      display: flex;
      flex-direction: column;
      gap: 0;
      position: relative;
      overflow: visible;
    }
    .match-hero-card.is-photo-hero,
    .match-hero-card.is-room-hero {
      padding: 0;
      gap: 0;
    }

    /* Accessible Tooltip Component (Desktop hover/focus + Mobile tap-to-toggle) */
    .match-tip-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      flex: 0 0 auto;
      width: auto;
      max-width: 100%;
      min-width: 0;
    }
    .match-tip-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      cursor: pointer;
      line-height: 1;
      transition: transform 0.15s ease, background-color 0.15s ease;
    }
    .match-tip-trigger:not(.param-badge) {
      background: transparent;
      border: none;
      color: inherit;
    }
    .match-tip-trigger:focus-visible {
      outline: 2px solid var(--brand-focus-ring);
      outline-offset: 2px;
    }
    .match-tip-trigger.verify-icon-btn {
      color: var(--verified-blue);
      min-width: 44px;
      min-height: 44px;
      padding: 10px;
      margin: -10px -8px;
      flex-shrink: 0;
    }
    .match-tip-trigger.verify-icon-btn:hover {
      background: rgba(56, 189, 248, 0.16);
    }
    .match-tip-bubble {
      display: none;
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(calc(-50% + var(--tip-shift, 0px))) translateY(4px);
      background: var(--tooltip-bg);
      color: var(--tooltip-text);
      font-size: 12px;
      font-weight: 500;
      line-height: 1.4;
      padding: 7px 11px;
      border-radius: 10px;
      width: max-content;
      max-width: min(250px, calc(100vw - 32px));
      white-space: normal;
      text-align: left;
      box-shadow: var(--shadow-md);
      pointer-events: none;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s ease;
      z-index: 60;
    }
    .card-top-badges .match-tip-bubble,
    .match-tip-wrap.is-flipped-down > .match-tip-bubble {
      bottom: auto;
      top: calc(100% + 8px);
      transform: translateX(calc(-50% + var(--tip-shift, 0px))) translateY(-4px);
    }
    .match-tip-wrap.is-open > .match-tip-bubble,
    .match-tip-wrap.is-hover-open > .match-tip-bubble,
    .match-tip-wrap.is-focus-open > .match-tip-bubble {
      display: block;
      opacity: 1;
      visibility: visible;
      transform: translateX(calc(-50% + var(--tip-shift, 0px))) translateY(0);
    }
    @media (hover: hover) and (pointer: fine) {
      .match-tip-wrap:hover > .match-tip-bubble,
      .match-tip-wrap:focus-within > .match-tip-bubble {
        display: block;
        opacity: 1;
        visibility: visible;
        transform: translateX(calc(-50% + var(--tip-shift, 0px))) translateY(0);
      }
    }

    .card-photo-box {
      width: 100%;
      height: 360px;
      position: relative;
      background: #1E293B;
      border-radius: var(--card-radius);
      flex-shrink: 0;
    }
    .match-hero-card.is-room-hero .card-photo-box {
      border-bottom-left-radius: 0;
      border-bottom-right-radius: 0;
    }
    @media (max-width: 480px) {
      .card-photo-box {
        height: 330px;
      }
    }
    .card-photo-media {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      overflow: hidden;
    }
    .card-photo { width: 100%; height: 100%; object-fit: cover; display: block; cursor: pointer; }
    .card-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgba(15, 23, 42, 0.92) 0%,
        rgba(15, 23, 42, 0.52) 40%,
        rgba(15, 23, 42, 0.08) 70%,
        rgba(15, 23, 42, 0.34) 100%
      );
      pointer-events: none;
    }
    .card-top-badges {
      position: absolute;
      top: max(12px, env(safe-area-inset-top, 12px));
      left: max(12px, env(safe-area-inset-left, 12px));
      right: max(12px, env(safe-area-inset-right, 12px));
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      z-index: 5;
      pointer-events: none;
    }
    .card-top-badges > * {
      pointer-events: auto;
    }
    .compat-badge {
      background: rgba(15, 23, 42, 0.76);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.22);
      font-size: 12.5px;
      font-weight: 800;
      padding: 6px 12px;
      border-radius: 999px;
      min-height: 44px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .compat-badge-trigger {
      padding: 0;
      margin: 0;
    }
    .compat-badge svg {
      color: #2DD4BF;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
    }
    .stamp-badge {
      position: absolute;
      top: 30px;
      font-size: 26px;
      font-weight: 900;
      padding: 6px 16px;
      border-radius: 12px;
      border: 4px solid;
      text-transform: uppercase;
      letter-spacing: 2px;
      opacity: 0;
      pointer-events: none;
      z-index: 10;
      transition: opacity 0.1s;
    }
    .stamp-like { right: 24px; color: #10B981; border-color: #10B981; transform: rotate(15deg); }
    .stamp-pass { left: 24px; color: #EF4444; border-color: #EF4444; transform: rotate(-15deg); }

    .card-info-overlay {
      position: absolute;
      bottom: max(14px, env(safe-area-inset-bottom, 14px));
      left: max(14px, env(safe-area-inset-left, 14px));
      right: max(14px, env(safe-area-inset-right, 14px));
      color: #FFFFFF;
      z-index: 4;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      min-width: 0;
    }
    .card-name-age {
      font-size: 22px;
      font-weight: 800;
      line-height: 1.2;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 6px;
      max-width: 100%;
      min-width: 0;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    }
    .card-name-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin: 0;
      font-size: inherit;
      font-weight: inherit;
      line-height: inherit;
      color: #FFFFFF;
    }
    .match-hero-modality-overlay {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.24);
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .verify-icon { color: var(--verified-blue); font-size: 17px; display: inline-flex; align-items: center; }
    .card-workplace { font-size: 13px; font-weight: 600; color: #E2E8F0; margin-top: 2px; display: flex; align-items: center; gap: 5px; max-width: 100%; }

    /* Unified Cards & Icon Chips (Profile + Room) */
    .match-hero-facts {
      padding: 14px 16px;
      background: var(--card-bg);
      border-top: 1px solid var(--card-border);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .match-hero-facts-row {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      flex-wrap: wrap;
      gap: 6px;
    }
    .match-hero-modality {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--brand-tint);
      color: var(--brand-tint-text);
      border: 1px solid rgba(255, 107, 74, 0.22);
      max-width: 100%;
    }
    .match-hero-rent-pill {
      display: inline-flex;
      align-items: center;
      font-size: 13px;
      font-weight: 800;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--brand-primary);
      color: var(--brand-on-primary);
    }
    .match-hero-subline {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--text);
      line-height: 1.4;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .match-carousel-counter {
      background: rgba(15, 23, 42, 0.72);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 9px;
      border-radius: 999px;
      backdrop-filter: blur(4px);
    }
    .match-carousel-dots {
      position: absolute;
      bottom: 8px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 5px;
      z-index: 4;
    }
    .match-carousel-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.45);
    }
    .match-carousel-dot.active {
      background: #FFFFFF;
      transform: scale(1.2);
    }
    .match-sections-body {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--card-gap);
      flex: 1;
      min-width: 0;
      background: transparent;
    }
    .match-detail-section {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--card-radius);
      padding: var(--card-padding);
      box-shadow: var(--card-shadow);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .match-section-heading {
      font-size: 13px;
      font-weight: 800;
      color: var(--text);
      letter-spacing: -0.01em;
    }
    .match-bio-text {
      font-size: 14px;
      font-weight: 400;
      line-height: 1.5;
      color: var(--text);
      margin: 0;
    }
    .match-chips-sublabel {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      margin-bottom: 6px;
    }
    .match-chips-group + .match-chips-group {
      margin-top: 6px;
    }
    .match-chips-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      width: 100%;
      min-width: 0;
    }
    .match-chip {
      display: inline-flex;
      align-items: center;
      flex: 0 0 auto;
      gap: 6px;
      width: auto;
      max-width: 100%;
      min-width: 0;
      background: var(--surface-subtle);
      border: 1px solid var(--card-divider);
      color: var(--text);
      font-size: 13px;
      font-weight: 500;
      padding: 4px 10px;
      min-height: 30px;
      border-radius: 999px;
      line-height: 1.25;
      white-space: nowrap;
      box-sizing: border-box;
    }
    .match-chip > span,
    .interests-overview-badge > span:not(.interests-overview-badge-icon) {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .match-chip svg,
    .match-hero-subline svg {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
      color: var(--text-muted);
    }
    .match-chip[data-icon="sparkle"] svg {
      color: #B45309;
    }
    .match-chip[data-icon="heart"] svg {
      color: #BE185D;
    }
    .match-photo-prompt-img {
      width: 100%;
      max-height: 280px;
      object-fit: cover;
      border-radius: 12px;
      display: block;
    }
    .match-prompt-item {
      background: transparent;
      border: none;
      border-radius: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .match-prompt-q {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
    }
    .match-prompt-a {
      font-size: 14px;
      font-weight: 500;
      color: var(--text);
      line-height: 1.45;
    }

    /* Thumb-zone / Action Buttons */
    .action-controls {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 18px;
      padding: 10px 0;
      width: 100%;
    }
    .action-btn {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      box-shadow: var(--shadow-md);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .action-btn:hover { transform: scale(1.1); box-shadow: var(--shadow-lg); }
    .action-btn:active { transform: scale(0.95); }
    .action-rewind { width: 46px; height: 46px; color: var(--warning); font-size: 20px; }
    .action-pass { color: var(--danger); font-size: 26px; }
    .action-superlike { width: 46px; height: 46px; color: #3B82F6; font-size: 20px; }
    .action-like { color: var(--primary); font-size: 28px; }

    /* -------------------------------------------------------------
       RESPONSIVE MATCHES: MODERN DESKTOP TILE GRID & MOBILE LIST
       ------------------------------------------------------------- */
    .matches-listing-wrapper {
      width: 100%;
      max-width: 1100px;
      margin: 0 auto;
    }
    .matches-header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
      margin-bottom: 22px;
      background: var(--card-bg);
      padding: 16px 18px;
      border: none;
      border-radius: 14px;
      box-shadow: none;
    }
    .match-count-pill {
      background: var(--primary-light);
      color: var(--primary-dark);
      font-size: 12px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 20px;
    }
    .match-filter-tabs {
      display: flex;
      gap: 6px;
      background: var(--surface-subtle);
      padding: 4px;
      border-radius: 10px;
    }
    .match-filter-tab {
      border: none;
      background: none;
      font-size: 12.5px;
      font-weight: 700;
      color: var(--text-muted);
      padding: 6px 14px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .match-filter-tab.active {
      background: var(--card-bg);
      color: var(--text);
      box-shadow: none;
    }

    /* Desktop Tile/Card Grid */
    .desktop-match-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 16px;
    }
    @media (max-width: 768px) {
      .desktop-match-grid { display: none !important; }
    }

    .match-tile-card {
      background: transparent;
      border: none;
      border-radius: 14px;
      overflow: visible;
      box-shadow: none;
      transition: transform 0.2s ease;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .match-tile-card:hover {
      transform: none;
      box-shadow: none;
      border-color: transparent;
    }
    .match-tile-photo-box {
      position: relative;
      width: 100%;
      height: 200px;
      overflow: hidden;
      background: #0F172A;
    }
    .match-tile-photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.35s ease;
    }
    .match-tile-card:hover .match-tile-photo {
      transform: scale(1.04);
    }
    .match-tile-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.85) 0%, rgba(15, 23, 42, 0.2) 50%, rgba(0,0,0,0) 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 14px;
    }
    .match-tile-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .match-compat-gauge {
      background: rgba(13, 148, 136, 0.95);
      color: white;
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 11.5px;
      font-weight: 800;
      backdrop-filter: blur(4px);
      box-shadow: 0 2px 6px rgba(0,0,0,0.2);
    }
    .match-tile-name-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
      color: white;
    }
    .match-tile-name {
      font-size: 18px;
      font-weight: 900;
      letter-spacing: -0.3px;
    }
    .match-tile-age {
      font-size: 14px;
      opacity: 0.9;
      font-weight: 600;
    }

    .match-tile-body {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 9px;
      flex: 1;
    }
    .match-tile-work {
      font-size: 13px;
      color: var(--text-muted);
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .match-modality-pill {
      background: var(--primary-50);
      color: var(--primary-dark);
      font-size: 11.5px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 6px;
      width: fit-content;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .match-suburb-line {
      font-size: 12.5px;
      color: var(--text);
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .match-harmony-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 2px;
    }
    .match-harmony-chip {
      background: #F1F5F9;
      color: #334155;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
    }
    .match-tile-footer {
      padding: 10px 12px;
      background: var(--card-bg);
      border-radius: 14px;
      border-top: none;
      display: flex;
      gap: 10px;
    }

    /* Mobile Match Listing Experience (Screens < 768px) */
    .mobile-matches-view {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    @media (min-width: 769px) {
      .mobile-matches-view { display: none !important; }
    }
    .mobile-new-matches-tray {
      display: flex;
      gap: 14px;
      overflow-x: auto;
      padding: 8px 4px 16px 4px;
      margin-bottom: 12px;
      scrollbar-width: none;
    }
    .mobile-new-matches-tray::-webkit-scrollbar { display: none; }
    .mobile-tray-bubble {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      flex-shrink: 0;
    }
    .mobile-tray-avatar-wrap {
      position: relative;
    }
    .mobile-tray-avatar {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      object-fit: cover;
      border: 2.5px solid var(--primary);
      padding: 1px;
    }
    .mobile-tray-name {
      font-size: 12px;
      font-weight: 700;
      color: var(--text);
      max-width: 64px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
    }
    .mobile-tray-compat {
      font-size: 10px;
      font-weight: 800;
      color: var(--primary-dark);
      background: var(--primary-50);
      padding: 1px 6px;
      border-radius: 8px;
    }

    .mobile-conv-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .chat-conv-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      max-width: 780px;
      margin: 0 auto;
    }
    .chat-conv-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: var(--card-bg);
      border-radius: 14px;
      border: none;
      box-shadow: none;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .chat-conv-row:hover {
      background: var(--surface-subtle);
    }
    .chat-filter-tabs {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 12px;
    }
    .chat-filter-tab {
      border: 1px solid var(--border);
      background: var(--card-bg);
      color: var(--text-muted);
      font-size: 13px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 999px;
      cursor: pointer;
    }
    .chat-filter-tab.active {
      background: var(--brand-tint);
      border-color: var(--brand-primary);
      color: var(--brand-tint-text);
    }
    .chat-conv-avatar-btn {
      position: relative;
      width: 50px;
      height: 50px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      cursor: zoom-in;
      flex-shrink: 0;
    }
    .chat-conv-avatar {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      object-fit: cover;
      display: block;
    }
    .status-dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #94A3B8;
      flex-shrink: 0;
    }
    .status-dot.is-online {
      background: var(--success);
    }
    .status-dot.is-offline {
      background: #94A3B8;
    }
    .status-dot.status-dot-avatar {
      position: absolute;
      bottom: 1px;
      right: 1px;
      width: 11px;
      height: 11px;
      border: 2px solid var(--card-bg);
    }
    .chat-conv-presence {
      font-size: 11.5px;
      color: var(--text-muted);
      line-height: 1.2;
    }
    .chat-row-actions {
      position: relative;
      flex-shrink: 0;
      display: flex;
      align-items: center;
    }
    .chat-row-menu-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .chat-row-menu-btn:hover {
      background: var(--surface-subtle);
      color: var(--text);
    }
    .chat-row-menu {
      position: absolute;
      top: 34px;
      right: 0;
      min-width: 112px;
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 4px;
      display: none;
      z-index: 25;
      box-shadow: var(--shadow-md);
    }
    .chat-row-menu.active {
      display: block;
    }
    .chat-row-menu-item {
      width: 100%;
      text-align: left;
      padding: 8px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .chat-row-menu-item:hover {
      background: var(--surface-subtle);
    }
    .chat-conv-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .chat-conv-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .chat-conv-name {
      font-size: 15px;
      font-weight: 700;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .chat-conv-time {
      font-size: 11.5px;
      color: var(--text-muted);
      flex-shrink: 0;
    }
    .chat-conv-bottom {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .chat-conv-snippet {
      font-size: 13px;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chat-conv-snippet.unread {
      color: var(--text);
      font-weight: 600;
    }
    .chat-unread-badge {
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      font-size: 11px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .chat-avatar-tap-btn {
      padding: 0;
      border: none;
      background: transparent;
      border-radius: 50%;
      cursor: zoom-in;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .msg-meta {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      margin-top: 4px;
      font-size: 10px;
      opacity: 0.78;
    }
    .msg-status-label.is-read {
      font-weight: 700;
      opacity: 1;
    }
    .photo-viewer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 420;
      background: rgba(0, 0, 0, 0.92);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 16px;
      gap: 12px;
    }
    .photo-viewer-backdrop.active {
      display: flex;
    }
    .photo-viewer-close {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: none;
      background: rgba(255, 255, 255, 0.16);
      color: #FFFFFF;
      font-size: 20px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .photo-viewer-img {
      max-width: 92vw;
      max-height: 80vh;
      object-fit: contain;
      border-radius: 12px;
    }
    .photo-viewer-caption {
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 600;
    }
    .partner-profile-modal-box {
      max-width: 480px;
      width: 100%;
      max-height: 88vh;
      overflow-y: auto;
      padding: 12px;
      background: var(--bg);
      border-radius: 16px;
      text-align: left;
      position: relative;
    }
    .partner-profile-modal-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      padding: 0 4px;
    }
    @media (min-width: 769px) {
      .desktop-match-grid.chat-conv-list {
        display: flex;
        grid-template-columns: none;
      }
    }

    /* Active Chat Container (Minimal Flat Mobile-First Layout) */
    .active-chat-container {
      display: flex;
      flex-direction: column;
      height: calc(100dvh - 140px);
      max-height: 760px;
      max-width: 780px;
      margin: 0 auto;
      width: 100%;
      background: transparent;
      border: none;
      border-radius: 14px;
      overflow: visible;
      box-shadow: none;
      gap: 8px;
    }
    @media (max-width: 768px) {
      .active-chat-container {
        height: calc(100dvh - 124px);
        border-radius: 12px;
      }
    }
    .conv-top-row { display: flex; justify-content: space-between; align-items: baseline; }
    .conv-name { font-size: 14px; font-weight: 700; }
    .conv-snippet { font-size: 12px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px; }

    /* Active Chat View */
    .active-chat-pane {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: transparent;
      gap: 8px;
    }
    .chat-header {
      padding: 10px 12px;
      background: var(--card-bg);
      border-bottom: none;
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .chat-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .chat-partner-box {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      cursor: pointer;
    }
    .chat-partner-avatar { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
    .chat-partner-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .chat-partner-name { font-size: 15px; font-weight: 700; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .chat-partner-status { font-size: 11.5px; color: var(--text-muted); font-weight: 500; }
    .chat-header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      position: relative;
      flex-shrink: 0;
    }
    .chat-icon-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: var(--text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .chat-icon-btn:hover { background: var(--surface-subtle); }
    .chat-more-menu {
      position: absolute;
      top: 44px;
      right: 0;
      min-width: 150px;
      background: var(--card-bg);
      border-radius: 12px;
      padding: 6px;
      border: 1px solid var(--border);
      display: none;
      flex-direction: column;
      gap: 4px;
      z-index: 30;
    }
    .chat-more-menu.active { display: flex; }
    .chat-more-item {
      width: 100%;
      text-align: left;
      padding: 9px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .chat-more-item:hover { background: var(--surface-subtle); }
    .chat-more-item.danger { color: var(--danger); }

    .chat-safety-banner {
      background: var(--brand-tint);
      border-bottom: none;
      border-radius: 12px;
      padding: 8px 12px;
      font-size: 11.5px;
      color: var(--brand-tint-text);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .messages-stream {
      flex: 1;
      padding: 14px;
      background: var(--card-bg);
      border-radius: 14px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .msg-bubble {
      max-width: 78%;
      padding: 10px 14px;
      border-radius: 16px;
      font-size: 13.5px;
      line-height: 1.45;
      word-break: break-word;
    }
    .msg-out {
      align-self: flex-end;
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      border-bottom-right-radius: 4px;
    }
    .msg-in {
      align-self: flex-start;
      background: var(--surface-subtle);
      color: var(--text);
      border: none;
      border-bottom-left-radius: 4px;
      box-shadow: none;
    }
    .msg-time { font-size: 10px; opacity: 0.7; margin-top: 4px; text-align: right; }
    .msg-warning {
      background: var(--brand-tint);
      border: none;
      color: var(--danger);
      font-size: 11.5px;
      padding: 8px 12px;
      border-radius: 10px;
      margin-top: 4px;
    }

    .chat-input-bar {
      padding: 8px 10px;
      background: var(--card-bg);
      border-top: none;
      border-radius: 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chat-input {
      flex: 1;
      padding: 10px 14px;
      border: none;
      background: var(--surface-subtle);
      color: var(--text);
      border-radius: 999px;
      font-size: 14px;
      outline: none;
    }
    .chat-input:focus { outline: 2px solid var(--brand-focus-ring); }
    .chat-send-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    /* -------------------------------------------------------------
       CONFIRMATION & SHARED MODALS
       ------------------------------------------------------------- */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(15, 23, 42, 0.75);
      backdrop-filter: blur(4px);
      z-index: 200;
      display: none;
      justify-content: center;
      align-items: center;
      padding: 20px;
    }
    .modal-backdrop.active { display: flex; }
    .modal-box {
      background: white;
      border-radius: 24px;
      padding: 36px 28px;
      max-width: 420px;
      width: 100%;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      box-shadow: var(--shadow-xl);
      animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    @keyframes popIn { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }

    /* -------------------------------------------------------------
       SCREEN: UNIFIED PROFILE & ACCOUNT MANAGEMENT (RESPONSIVE)
       ------------------------------------------------------------- */
    .profile-view-wrap {
      max-width: 680px;
      margin: 0 auto;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 20px;
      box-sizing: border-box;
      padding: 0 16px;
    }
    .profile-card {
      background: white;
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 24px;
      box-shadow: var(--shadow-sm);
      box-sizing: border-box;
    }
    #prof-sec-room-entry {
      background: var(--card-bg);
      transition: background 0.25s ease, border-color 0.25s ease;
    }
    #prof-sec-room-entry.has-room-progress {
      background: linear-gradient(
        90deg,
        var(--room-progress-tint-start) 0%,
        var(--room-progress-tint-end) calc(max(var(--room-progress, 0%) - 6%, 0%)),
        transparent calc(min(var(--room-progress, 0%) + 10%, 100%))
      ), var(--card-bg);
    }
    #prof-sec-room-entry.has-room-progress.is-room-progress-complete {
      background: linear-gradient(
        135deg,
        var(--room-progress-tint-start) 0%,
        var(--room-progress-tint-end) 100%
      ), var(--card-bg);
      border-color: var(--room-progress-border);
    }
    .profile-header-card {
      background: white;
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 22px 24px;
      display: flex;
      align-items: center;
      gap: 18px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      box-sizing: border-box;
      transition: box-shadow 0.2s ease;
    }
    .profile-avatar-wrap {
      position: relative;
      flex-shrink: 0;
    }
    .profile-avatar-btn {
      background: transparent;
      border: none;
      padding: 0;
      cursor: pointer;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .profile-avatar-btn:focus-visible {
      outline: 2px solid var(--brand-focus-ring);
      outline-offset: 3px;
    }
    .profile-avatar-btn.is-field-error .profile-header-avatar {
      outline: 2px solid var(--danger);
      box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.2);
    }
    .profile-header-avatar {
      width: 76px;
      height: 76px;
      border-radius: 50%;
      object-fit: cover;
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      outline: 2px solid var(--primary-100);
      display: block;
    }
    .profile-avatar-fallback {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--surface-subtle);
      color: var(--text-muted);
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 0.02em;
      user-select: none;
    }
    .profile-avatar-badge-btn {
      position: absolute;
      bottom: -2px;
      right: -2px;
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      border: 2px solid white;
      border-radius: 50%;
      width: 26px;
      height: 26px;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.15);
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .profile-avatar-badge-btn:hover {
      transform: scale(1.1);
      background: var(--brand-primary-hover);
    }
    .profile-header-details {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .profile-name-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .profile-name-title {
      font-size: 21px;
      font-weight: 800;
      color: var(--text);
      letter-spacing: -0.02em;
      line-height: 1.25;
      margin: 0;
    }
    .profile-location-text {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      gap: 5px;
      line-height: 1.4;
      margin-top: 1px;
    }
    .profile-actions-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .profile-change-card {
      background: white;
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 18px 22px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      box-sizing: border-box;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .profile-change-card:hover {
      border-color: var(--primary-200);
      box-shadow: 0 3px 10px rgba(255, 107, 74, 0.08);
    }
    .profile-change-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .profile-change-title-group {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .profile-change-title {
      font-size: 15px;
      font-weight: 800;
      color: var(--text);
      letter-spacing: -0.01em;
      margin: 0;
    }
    .profile-change-badge {
      font-size: 12px;
      font-weight: 800;
      color: var(--brand-tint-text);
      background: var(--brand-tint);
      border: 1px solid rgba(255, 107, 74, 0.25);
      padding: 2px 8px;
      border-radius: 12px;
      line-height: 1.3;
    }
    .profile-change-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 1px solid var(--border);
      background: #F8FAFC;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.2s ease;
      padding: 0;
      flex-shrink: 0;
    }
    .profile-change-btn:hover {
      background: var(--brand-tint);
      color: var(--brand-tint-text);
      border-color: var(--brand-primary);
      transform: translateX(2px);
    }
    .profile-change-progress-bg {
      width: 100%;
      height: 6px;
      background: #F1F5F9;
      border-radius: 999px;
      overflow: hidden;
    }
    .profile-change-progress-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--brand-primary), var(--brand-primary-active));
      border-radius: 999px;
      transition: width 0.35s ease;
    }
    .comp-progress-ring {
      width: 24px;
      height: 24px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .comp-progress-ring svg {
      display: block;
      width: 24px;
      height: 24px;
    }
    .comp-progress-ring-track {
      fill: none;
      stroke: var(--border);
      stroke-width: 2.75;
    }
    .comp-progress-ring-arc {
      fill: none;
      stroke: var(--accent);
      stroke-width: 2.75;
      stroke-linecap: round;
      transition: stroke-dashoffset 0.35s ease, stroke 0.2s ease;
    }
    .comp-progress-ring.is-complete .comp-progress-ring-arc {
      stroke: var(--success);
    }
    .comp-progress-ring.is-verified .comp-progress-ring-arc {
      stroke: var(--info, #1D4ED8);
    }
    .comp-progress-ring-tick {
      fill: none;
      stroke: var(--info, #1D4ED8);
      stroke-width: 2.25;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    @media (max-width: 600px) {
      .profile-view-wrap {
        padding: 0 12px;
        gap: 14px;
      }
      .profile-header-card {
        padding: 16px 18px;
        gap: 15px;
        border-radius: 18px;
      }
      .profile-header-avatar {
        width: 68px;
        height: 68px;
      }
      .profile-avatar-badge-btn {
        width: 24px;
        height: 24px;
        font-size: 11px;
        bottom: -1px;
        right: -1px;
      }
      .profile-name-title {
        font-size: 18px;
      }
      .profile-location-text {
        font-size: 13px;
      }
      .profile-change-card {
        padding: 15px 18px;
        border-radius: 18px;
      }
      .profile-change-title {
        font-size: 14.5px;
      }
      .profile-change-btn {
        width: 30px;
        height: 30px;
      }
      .profile-card {
        padding: 18px 16px;
      }
      .profile-actions-bar {
        flex-direction: column;
        gap: 10px;
      }
      .profile-actions-bar .btn {
        width: 100%;
        justify-content: center;
      }
    }

    /* Profile Section Highlights */
    .section-highlight {
      outline: 3px solid var(--brand-focus-ring) !important;
      box-shadow: 0 0 0 6px rgba(255, 107, 74, 0.25), var(--shadow-lg) !important;
      transform: translateY(-2px);
      transition: all 0.3s ease;
    }

    /* Preferences Button in Top Header */
    .mobile-pref-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      background: var(--surface-subtle);
      border: 1.5px solid var(--border);
      border-radius: 50%;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.2s ease;
      padding: 0;
      flex-shrink: 0;
    }
    .mobile-pref-btn:hover {
      background: var(--brand-tint);
      border-color: var(--brand-primary);
      color: var(--brand-tint-text);
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(255, 107, 74, 0.14);
    }
    .mobile-pref-btn.active {
      background: var(--brand-tint);
      border-color: var(--brand-primary);
      color: var(--brand-tint-text);
    }
    .mobile-pref-btn:active {
      transform: translateY(0);
    }

    /* Dedicated Matching Preferences & Profile Strength Pages (matches Full-Screen Selection / Suggestion Page) */
    body.preferences-mode .app-header,
    body.preferences-mode .mobile-bottom-nav,
    body.profile-completion-mode .app-header,
    body.profile-completion-mode .mobile-bottom-nav {
      display: none !important;
    }
    body.preferences-mode,
    body.profile-completion-mode {
      background: #FFFFFF;
    }
    body.preferences-mode .app-main,
    body.profile-completion-mode .app-main {
      max-width: 100%;
      width: 100%;
      min-height: 100vh;
      margin: 0;
      padding: 0;
    }
    .preferences-close-bar {
      display: flex;
      align-items: center;
      padding: 14px 18px 4px 18px;
      position: sticky;
      top: 0;
      background: #FFFFFF;
      z-index: 10;
    }
    .preferences-body {
      padding: 8px 22px 12px 22px;
      display: flex;
      flex-direction: column;
    }
    .preferences-title {
      font-size: 22px;
      font-weight: 800;
      color: var(--text);
      margin: 0 0 16px 0;
      letter-spacing: -0.02em;
      line-height: 1.3;
      text-align: center;
    }
    .preferences-title:focus {
      outline: none;
    }
    .preferences-form-bare {
      display: flex;
      flex-direction: column;
    }
    .preferences-form-bare .selection-overview-list {
      margin-top: 0;
    }
    .preferences-alert {
      display: none;
      padding: 11px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .preferences-alert.error {
      display: block;
      background: #FEF2F2;
      color: #991B1B;
      border: 1px solid #FECACA;
    }
    .preferences-alert.success {
      display: block;
      background: #ECFDF5;
      color: #065F46;
      border: 1px solid #A7F3D0;
    }
    .preferences-budget-input {
      width: 116px;
      padding: 8px 10px;
      min-height: 40px;
      border: 1.5px solid var(--border);
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      text-align: right;
      color: var(--text);
      background: #FFFFFF;
    }
    .preferences-budget-input:focus {
      outline: none;
      border-color: var(--brand-primary);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }
    .preferences-footer {
      padding: 16px 22px 24px 22px;
      background: #FFFFFF;
    }
    .preferences-save-btn {
      width: 100%;
      justify-content: center;
      min-height: 46px;
      border-radius: 14px;
      padding: 13px;
      font-size: 15px;
      font-weight: 800;
    }
    @media (max-width: 640px) {
      .preferences-body {
        padding: 8px 18px 12px 18px;
      }
      .preferences-footer {
        padding: 14px 18px calc(20px + env(safe-area-inset-bottom, 0px)) 18px;
      }
    }
    @media (max-width: 860px) {
      .mobile-pref-btn {
        width: 34px;
        height: 34px;
      }
      #headerProfileBadge { display: none !important; }
      #headerLogoutBtn { display: none !important; }
    }

    /* Quick Jump Section Pills */
    .quick-jump-pill {
      background: white;
      border: 1px solid var(--border);
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 12.5px;
      font-weight: 700;
      color: var(--text);
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .quick-jump-pill:hover {
      background: var(--primary-light);
      border-color: var(--primary);
      color: var(--primary-dark);
    }

    /* Profile Strength Page (Redesigned Airy 2-Column Tiles) */
    .completion-summary-bar {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 20px;
    }
    .completion-summary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .completion-cards-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      width: 100%;
      box-sizing: border-box;
      padding-bottom: 24px;
    }
    .completion-section-tile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 10px;
      padding: 26px 16px 22px 16px;
      min-height: 184px;
      width: 100%;
      background: var(--surface, #FFFFFF);
      border: 1.5px solid var(--border);
      border-radius: 22px;
      box-shadow: var(--shadow-sm);
      cursor: pointer;
      box-sizing: border-box;
      outline: none;
      transition: border-color 0.16s ease, background 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
    }
    .completion-section-tile:hover {
      border-color: var(--brand-primary);
      background: var(--brand-tint);
      transform: translateY(-1px);
      box-shadow: var(--shadow-md);
    }
    .completion-section-tile:focus-visible {
      border-color: var(--brand-primary);
      outline: 2px solid var(--brand-focus-ring);
      outline-offset: 2px;
    }
    .completion-tile-ring-corner {
      position: absolute;
      top: 14px;
      right: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .completion-tile-icon {
      width: 48px;
      height: 48px;
      border-radius: 16px;
      background: var(--surface-subtle, #F4F4F5);
      color: var(--text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .completion-tile-icon .tile-icon-accent {
      stroke: var(--brand-primary);
    }
    .completion-section-tile.is-complete .completion-tile-icon {
      background: var(--success-bg, #DCFCE7);
      color: var(--success, #15803D);
    }
    .completion-section-tile.is-complete .completion-tile-icon .tile-icon-accent {
      stroke: var(--success, #15803D);
    }
    .completion-section-tile.is-verified .completion-tile-icon {
      background: var(--info-bg, #DBEAFE);
      color: var(--info, #1D4ED8);
    }
    .completion-section-tile.is-verified .completion-tile-icon .tile-icon-accent {
      stroke: var(--info, #1D4ED8);
    }
    .completion-tile-name {
      font-size: 15px;
      font-weight: 800;
      color: var(--text);
      line-height: 1.25;
      letter-spacing: -0.01em;
      min-width: 0;
    }
    .completion-tile-status {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-muted);
      line-height: 1.3;
    }
    @media (max-width: 600px) {
      .completion-cards-grid {
        gap: 12px;
      }
      .completion-section-tile {
        min-height: 176px;
        padding: 24px 12px 18px 12px;
        border-radius: 20px;
      }
      .completion-tile-ring-corner {
        top: 11px;
        right: 11px;
      }
    }
    @media (max-width: 319px) {
      .completion-cards-grid {
        grid-template-columns: 1fr;
      }
    }

    /* Section Auto-Save Indicator & Inline Errors */
    .section-title-cluster {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      min-width: 0;
    }
    .section-save-status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      line-height: 1.2;
      min-height: 18px;
    }
    .save-status-saving {
      color: var(--text-muted);
    }
    .save-status-saved {
      color: var(--success, #15803D);
    }
    .save-status-error {
      color: var(--danger, #B91C1C);
    }
    .section-retry-btn {
      background: var(--danger-bg, #FEE2E2);
      color: var(--danger, #B91C1C);
      border: 1px solid rgba(185, 28, 28, 0.28);
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }
    .section-retry-btn:hover {
      filter: brightness(0.96);
    }
    .section-inline-error {
      display: none;
      margin-top: 6px;
      font-size: 12px;
      font-weight: 700;
      color: var(--danger, #B91C1C);
    }
    .section-inline-error.visible {
      display: block;
    }
    .is-field-error {
      border-color: var(--danger, #B91C1C) !important;
      background-color: #FEF2F2 !important;
    }
    .selection-overview-row.is-field-error {
      border: 1.5px solid var(--danger, #B91C1C) !important;
      border-radius: 10px;
      padding-left: 8px;
      padding-right: 8px;
      background-color: #FEF2F2 !important;
    }
    .interest-field-error {
      display: none;
      margin-top: 4px;
      font-size: 12px;
      font-weight: 700;
      color: var(--danger, #B91C1C);
    }
    .interest-field-error.visible {
      display: block;
    }
    .incomplete-missing-list {
      list-style: none;
      padding: 0;
      margin: 0 0 18px 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
      text-align: left;
    }
    .incomplete-missing-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px;
      border-radius: 10px;
      border: 1.5px solid var(--danger, #B91C1C);
      background: #FEF2F2;
      color: var(--danger, #B91C1C);
      font-size: 13px;
      font-weight: 700;
    }
    .incomplete-missing-tag {
      font-size: 11px;
      font-weight: 700;
      color: var(--danger, #B91C1C);
      opacity: 0.9;
    }
    .room-card-required-error {
      border-color: rgba(185, 28, 28, 0.55) !important;
    }
    .room-subsections-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
      transition: opacity 0.18s ease, filter 0.18s ease;
    }
    .room-subsections-disabled {
      opacity: 0.48;
      pointer-events: none;
      user-select: none;
      filter: grayscale(0.2);
    }
    .modality-gate-banner {
      margin-top: 8px;
      padding: 10px 12px;
      border-radius: 12px;
      background: #FEF2F2;
      border: 1px solid rgba(185, 28, 28, 0.32);
      color: var(--danger, #B91C1C);
      font-size: 12.5px;
      font-weight: 700;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .modality-gate-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .modality-gate-link {
      color: var(--danger, #B91C1C);
      font-weight: 800;
      text-decoration: underline;
      cursor: pointer;
      background: none;
      border: none;
      padding: 0;
      font-size: 12.5px;
    }

    /* Mobile Responsive Form Grid & Select Dropdown Fix */
    .form-grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 12px;
      width: 100%;
      box-sizing: border-box;
    }
    .profile-card select {
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      padding: 10px 32px 10px 12px;
      border: 1.5px solid var(--border);
      border-radius: 10px;
      font-size: 13.5px;
      background-color: white;
      background-image: url("data:image/svg+xml,%3Csvg width='12' height='12' viewBox='0 0 12 12' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M2.5 4.5L6 8L9.5 4.5' stroke='%2364748B' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
    }
    .profile-card select:focus {
      border-color: var(--primary);
      outline: none;
      box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.15);
    }
    .profile-card {
      overflow: visible !important;
    }
    .profile-view-wrap {
      overflow-x: hidden;
      max-width: 680px;
      width: 100%;
      margin: 0 auto;
      box-sizing: border-box;
    }
    #view-profile.view-panel.active.auth-center-panel {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .profile-view-wrap.auth-center-wrap {
      flex: 1;
      min-height: calc(100dvh - 165px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: safe center;
      width: 100%;
      max-width: 100%;
      padding: 16px 4px;
      margin: 0 auto;
      box-sizing: border-box;
    }
    @media (min-width: 860px) {
      .profile-view-wrap.auth-center-wrap {
        min-height: calc(100dvh - 125px);
        padding: 16px;
      }
    }
    .profile-view-wrap.auth-center-wrap .login-container {
      margin: auto;
      max-width: 440px;
      width: 100%;
    }
    @media (max-width: 600px) {
      .form-grid-2col {
        grid-template-columns: 1fr !important;
        gap: 10px;
      }
      .profile-card select, .profile-card input, .profile-card textarea {
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
      }
    }

    /* Map-based Location Search & Chips */
    .loc-search-wrap {
      position: relative;
      width: 100%;
      box-sizing: border-box;
    }
    .loc-search-input {
      width: 100%;
      padding: 10px 38px 10px 34px !important;
      border: 1.5px solid var(--border);
      border-radius: 10px;
      font-size: 13.5px;
      background: white;
      box-sizing: border-box;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .loc-search-input:focus {
      border-color: var(--brand-primary);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }
    .loc-spinner {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      width: 16px;
      height: 16px;
      border: 2px solid #E2E8F0;
      border-top-color: var(--brand-primary);
      border-radius: 50%;
      animation: locSpin 0.6s linear infinite;
      pointer-events: none;
    }
    @keyframes locSpin {
      to { transform: translateY(-50%) rotate(360deg); }
    }
    .loc-suggestions-dropdown {
      position: absolute;
      left: 0;
      right: 0;
      width: 100%;
      max-width: calc(100vw - 24px);
      background: white;
      border: 1.5px solid var(--primary-200);
      border-radius: 12px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08);
      z-index: 9999;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      margin: 0;
      padding: 4px 0;
      box-sizing: border-box;
    }
    .loc-suggestion-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 9px 14px;
      cursor: pointer;
      transition: background 0.12s ease;
      border-bottom: 1px solid #F1F5F9;
      text-align: left;
    }
    .loc-suggestion-item:last-child {
      border-bottom: none;
    }
    .loc-suggestion-item:hover, .loc-suggestion-item.active {
      background: var(--brand-tint);
    }
    .loc-suggestion-item.already-selected {
      background: #F8FAFC;
    }
    .loc-sugg-icon {
      font-size: 14px;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .loc-sugg-content {
      flex: 1;
      min-width: 0;
    }
    .loc-sugg-title {
      font-size: 13.5px;
      font-weight: 700;
      color: var(--text);
      line-height: 1.3;
    }
    .loc-sugg-subtitle {
      font-size: 11.5px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }
    .loc-empty-item, .loc-error-item {
      padding: 12px 14px;
      font-size: 12.5px;
      text-align: center;
      color: var(--text-muted);
    }
    .loc-error-item {
      color: #B45309;
      background: #FFFBEB;
    }
    .selected-loc-chips-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      min-height: 28px;
      align-items: center;
    }
    .loc-gps-btn {
      margin-top: 8px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--surface-subtle);
      border: 1px solid var(--card-border);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 999px;
      cursor: pointer;
    }
    .loc-gps-btn:hover { background: var(--brand-tint); color: var(--brand-tint-text); }
    .loc-reselect-warning {
      margin-top: 6px;
      padding: 8px 10px;
      border-radius: 10px;
      background: #FEF3C7;
      color: #92400E;
      font-size: 12px;
      font-weight: 600;
      line-height: 1.4;
    }
    .discover-distance-bar {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 0;
      border-bottom: 1px solid #F1F5F9;
    }
    .discover-distance-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .discover-distance-label {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }
    .discover-distance-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-subtle);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      border: 1px solid transparent;
    }
    .discover-distance-chip.is-active {
      background: var(--brand-tint);
      color: var(--brand-tint-text);
      cursor: pointer;
    }
    .discover-slider-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .discover-slider-row input[type="range"] {
      width: 100%;
      accent-color: var(--brand-primary);
      cursor: pointer;
      height: 22px;
    }
    .discover-slider-ticks {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--text-muted);
      font-weight: 500;
    }
    .discover-loc-banner {
      width: 100%;
      background: #FEF3C7;
      border: 1px solid rgba(217, 119, 6, 0.25);
      color: #92400E;
      border-radius: 14px;
      padding: 10px 14px;
      margin-bottom: 12px;
      font-size: 12.5px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .discover-loc-banner-btn {
      background: #92400E;
      color: #FFFFFF;
      border: none;
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
    }
    .chat-conv-dist {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-muted);
      margin-top: 2px;
    }
    .loc-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #F1F5F9;
      border: 1px solid var(--border);
      color: var(--text);
      padding: 5px 10px 5px 12px;
      border-radius: 20px;
      font-size: 12.5px;
      font-weight: 600;
      transition: all 0.15s ease;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      animation: chipPop 0.15s ease-out;
    }
    @keyframes chipPop {
      from { transform: scale(0.92); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .loc-chip:hover {
      border-color: var(--brand-primary);
      background: var(--brand-tint);
    }
    .loc-chip-pin {
      font-size: 12px;
      line-height: 1;
    }
    .loc-chip-text {
      max-width: 180px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .loc-chip-remove {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #E2E8F0;
      border: none;
      color: #475569;
      font-size: 13px;
      font-weight: bold;
      line-height: 1;
      cursor: pointer;
      padding: 0;
      transition: all 0.15s ease;
      margin-left: 2px;
    }
    .loc-chip-remove:hover {
      background: #EF4444;
      color: white;
    }

    /* Room Photos Grid & Upload UX */
    .room-upload-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border: 1.5px dashed #CBD5E1;
      border-radius: 14px;
      background: #F8FAFC;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .room-photos-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
      gap: 12px;
    }
    .room-photo-tile {
      position: relative;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid var(--border);
      background: #0F172A;
      aspect-ratio: 4 / 3;
    }
    .room-photo-tile img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .room-photo-order-badge {
      position: absolute;
      top: 8px;
      left: 8px;
      background: rgba(15, 23, 42, 0.8);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 999px;
    }
    .room-photo-actions {
      position: absolute;
      bottom: 6px;
      right: 6px;
      left: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
    }
    .room-photo-action-btn {
      min-width: 28px;
      height: 28px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.25);
      background: rgba(15, 23, 42, 0.82);
      color: #FFFFFF;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 7px;
    }
    .room-photo-action-btn:hover:not(:disabled) {
      background: #1E293B;
    }
    .room-photo-action-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .room-photo-remove-btn {
      background: rgba(185, 28, 28, 0.9);
    }
    .room-photo-remove-btn:hover {
      background: #B91C1C !important;
    }

    /* Match Has Room Badge & Profile/Room View Toggle */
    .match-tile-badge-cluster {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .match-has-room-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: #FFFFFF;
      color: var(--brand-tint-text);
      border: 1px solid rgba(255, 107, 74, 0.35);
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14);
    }
    .match-home-toggle-btn {
      width: 44px;
      height: 44px;
      min-width: 44px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(15, 23, 42, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.15s ease;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
      padding: 0;
    }
    .match-home-toggle-btn:hover {
      transform: scale(1.06);
      background: rgba(15, 23, 42, 0.88);
    }
    .match-home-toggle-btn.active {
      background: var(--brand-primary);
      color: var(--brand-on-primary);
      border-color: var(--brand-primary);
    }
    .match-home-toggle-inline {
      border: 1px solid var(--border);
      box-shadow: var(--shadow-sm);
    }
    .match-room-specs-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-top: 2px;
    }
    .match-room-spec-item {
      background: #F8FAFC;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 7px 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .match-room-spec-label {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--text-muted);
    }
    .match-room-spec-val {
      font-size: 12.5px;
      font-weight: 800;
      color: var(--text);
    }
    .match-room-photo-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: none;
      background: rgba(15, 23, 42, 0.65);
      color: #FFFFFF;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      z-index: 4;
    }
    .match-room-photo-prev { left: 8px; }
    .match-room-photo-next { right: 8px; }
    .mobile-match-card {
      background: transparent;
      border: none;
      border-radius: 14px;
      overflow: visible;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  </style>
</head>
<body class="">

  <!-- TOP APPLICATION HEADER (FLUID RESPONSIVE) -->
  <header class="app-header">
    <div class="header-inner">
      <div class="brand" onclick="navigateTab('discover')">
        <div class="brand-logo">
          <img src="/logo/buddy-mark.svg" alt="" class="brand-logo-img" aria-hidden="true">
          <span class="brand-label">BUDDY</span>
        </div>
        <div class="brand-location" id="headerBrandLocation">
          📍 Across India
        </div>
      </div>

      <!-- Desktop Nav Links -->
      <nav class="desktop-nav">
        <button class="nav-btn active" id="dnav-discover" onclick="navigateTab('discover')">
          🔥 Discover
        </button>
        <button class="nav-btn" id="dnav-chats" onclick="navigateTab('chats')">
          💬 Chats
          <span class="badge-count" id="headerChatsBadge" style="display: none;">0</span>
        </button>
        <button class="nav-btn" id="dnav-profile" onclick="navigateTab('profile')">
          👤 Profile
        </button>
      </nav>

      <!-- Action items: Unified Profile Entry Point -->
      <div class="header-actions">
        <!-- Preferences Button -->
        <button id="headerMobilePrefBtn" class="mobile-pref-btn" onclick="navigateTab('preferences')" title="Matching Preferences" aria-label="Matching Preferences">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="4" y1="21" x2="4" y2="14"></line>
            <line x1="4" y1="10" x2="4" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12" y2="3"></line>
            <line x1="20" y1="21" x2="20" y2="16"></line>
            <line x1="20" y1="12" x2="20" y2="3"></line>
            <line x1="1" y1="14" x2="7" y2="14"></line>
            <line x1="9" y1="8" x2="15" y2="8"></line>
            <line x1="17" y1="16" x2="23" y2="16"></line>
          </svg>
        </button>

        <!-- Web Header: Avatar Only as Centralised Profile Entry Point -->
        <div class="persona-badge" id="headerProfileBadge" onclick="navigateTab('profile')" title="My Profile & Account" style="display: none;">
          <span id="headerAvatarSlot"><img id="headerUserAvatar" src="" alt="Avatar" style="display: none;"></span>
          <span id="headerUserName">Profile</span>
          <span id="headerIncompletePill" class="badge-incomplete" style="display: none;">Incomplete</span>
        </div>
      </div>
    </div>
  </header>

  <!-- MAIN VIEWPORT -->
  <main class="app-main">

    <!-- =========================================================
         VIEW 1: REGISTRATION & ONBOARDING WIZARD (CONVERSATIONAL BUMBLE-STYLE)
         ========================================================= -->
    <section id="view-registration" class="view-panel">
      <div class="wizard-container">
        
        <!-- Onboarding Top Bar with Back Button & Step Counter -->
        <div class="onboarding-top-bar">
          <button class="onboarding-back-btn" id="obBackBtn" onclick="goBackOnboardingStep()" style="display: none;">
            ← Back
          </button>
          <span class="onboarding-step-counter" id="obStepCounter">Question 1 of 12</span>
          <button type="button" id="wizardExitBtn" class="onboarding-exit-btn" onclick="cancelOnboarding()" title="Close registration wizard" aria-label="Close registration wizard">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <!-- 5 Subsections Progress Bar with Completion Ticks -->
        <div class="wizard-progress-bar">
          <div class="progress-fill" id="wizardProgressFill"></div>
          <div class="step-node active" id="node-step-1" onclick="goToOnboardingStep(1)" role="button" tabindex="0" title="Jump to Basics">
            <div class="step-circle" id="circle-step-1">1</div>
            <span class="step-label">Basics</span>
          </div>
          <div class="step-node" id="node-step-2" onclick="goToOnboardingStep(3)" role="button" tabindex="0" title="Jump to About Me">
            <div class="step-circle" id="circle-step-2">2</div>
            <span class="step-label">About</span>
          </div>
          <div class="step-node" id="node-step-3" onclick="goToOnboardingStep(4)" role="button" tabindex="0" title="Jump to Housing Preferences">
            <div class="step-circle" id="circle-step-3">3</div>
            <span class="step-label">Housing</span>
          </div>
          <div class="step-node" id="node-step-4" onclick="goToOnboardingStep(6)" role="button" tabindex="0" title="Jump to Lifestyle & Habits">
            <div class="step-circle" id="circle-step-4">4</div>
            <span class="step-label">Lifestyle</span>
          </div>
          <div class="step-node" id="node-step-5" onclick="goToOnboardingStep(10)" role="button" tabindex="0" title="Jump to Optional Hosting & Finish">
            <div class="step-circle" id="circle-step-5">5</div>
            <span class="step-label">Finish</span>
          </div>
        </div>

        <!-- SUBSECTION 1: BASICS & IDENTITY -->
        <!-- STEP 1: DISPLAY NAME -->
        <div class="wizard-step active" id="reg-step-1">
          <div class="step-title-group">
            <h2>What should we call you? 👋</h2>
            <p>Your name is how potential flatmates and roommates will know you on Buddy.</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Your Full Name</label>
            <input type="text" id="regName" value="Kiran Kumar" placeholder="e.g. Kiran Kumar" onkeypress="if(event.key==='Enter') goToOnboardingStep(2)">
          </div>

          <div class="wizard-actions">
            <div></div>
            <button class="btn btn-primary" onclick="goToOnboardingStep(2)">Next: Preferences →</button>
          </div>
        </div>

        <!-- STEP 2: GENDER & PREFERRED GENDER -->
        <div class="wizard-step" id="reg-step-2">
          <div class="step-title-group">
            <h2>Gender & Living Preferences</h2>
            <p>Tell us your gender and who you are comfortable sharing an apartment or flat with.</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>I identify as</label>
            <input type="hidden" id="regGender" value="MALE">
            <div class="option-cards-list" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
              <div class="option-select-card selected" style="padding: 10px; justify-content: center; text-align: center; margin-bottom: 0;" data-val="MALE" onclick="pickOptionCard('regGender', 'MALE', this)">
                <div class="option-title">👨 Male</div>
              </div>
              <div class="option-select-card" style="padding: 10px; justify-content: center; text-align: center; margin-bottom: 0;" data-val="FEMALE" onclick="pickOptionCard('regGender', 'FEMALE', this)">
                <div class="option-title">👩 Female</div>
              </div>
              <div class="option-select-card" style="padding: 10px; justify-content: center; text-align: center; margin-bottom: 0;" data-val="NON_BINARY" onclick="pickOptionCard('regGender', 'NON_BINARY', this)">
                <div class="option-title">🧑 Other</div>
              </div>
            </div>
          </div>

          <div class="form-group" style="margin-top: 16px;">
            <label>I prefer living with</label>
            <input type="hidden" id="regPrefGender" value="ANY">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="ANY" onclick="pickOptionCard('regPrefGender', 'ANY', this)">
                <div class="option-icon">🌈</div>
                <div class="option-content">
                  <div class="option-title">Any Gender</div>
                  <div class="option-desc">Open-minded co-living environment</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="MALE" onclick="pickOptionCard('regPrefGender', 'MALE', this)">
                <div class="option-icon">👨</div>
                <div class="option-content">
                  <div class="option-title">Male Flatmates Only</div>
                  <div class="option-desc">All-male flat arrangement</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="FEMALE" onclick="pickOptionCard('regPrefGender', 'FEMALE', this)">
                <div class="option-icon">👩</div>
                <div class="option-content">
                  <div class="option-title">Female Flatmates Only</div>
                  <div class="option-desc">All-female flat arrangement</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(3)">Next: Profile Info →</button>
          </div>
        </div>

        <!-- SUBSECTION 2: ABOUT -->
        <!-- STEP 3: AGE & OCCUPATION -->
        <div class="wizard-step" id="reg-step-3">
          <div class="step-title-group">
            <h2>When's your birthday & what do you do?</h2>
            <p>Age verification ensures a safe 18+ community across cities.</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Date of Birth</label>
            <input type="date" id="regBirthDate" value="1998-05-15">
          </div>

          <div class="form-group" style="margin-top: 12px;">
            <label>Occupation & Company or College</label>
            <input type="text" id="regOccupation" value="Frontend Engineer @ IBS Software" placeholder="e.g. Software Engineer @ Infosys, Student @ CET" onkeypress="if(event.key==='Enter') goToOnboardingStep(4)">
          </div>

          <div class="form-group" style="margin-top: 12px;">
            <label>Short Bio (Optional)</label>
            <textarea id="regBio" rows="2" placeholder="Tell potential flatmates a little about your routine and vibe...">Techie looking for a relaxed, clean flatmate near Technopark Phase I. Non-smoker, enjoys football on weekends and quiet evenings.</textarea>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(4)">Next: Housing →</button>
          </div>
        </div>

        <!-- SUBSECTION 3: HOUSING SITUATION -->
        <!-- STEP 4: HOUSING MODALITY -->
        <div class="wizard-step" id="reg-step-4">
          <div class="step-title-group">
            <h2>What's your current housing situation?</h2>
            <p>In Buddy, accommodation is completely optional! Choose what fits your status:</p>
          </div>

          <div class="modality-cards-grid" style="margin-top: 12px;">
            <div class="modality-select-card" data-modality="MODALITY_1" onclick="pickModalityCard('MODALITY_1', this)">
              <div class="modality-icon">🏠</div>
              <div class="modality-title">Have a Room</div>
              <div class="modality-desc">I have a flat/room and am searching for a flatmate to move in.</div>
            </div>

            <div class="modality-select-card" data-modality="MODALITY_2" onclick="pickModalityCard('MODALITY_2', this)">
              <div class="modality-icon">🛏</div>
              <div class="modality-title">Need a Room</div>
              <div class="modality-desc">I am actively looking for an existing room in a flat shared with compatible people.</div>
            </div>

            <div class="modality-select-card" data-modality="MODALITY_3" onclick="pickModalityCard('MODALITY_3', this)">
              <div class="modality-icon">🔄</div>
              <div class="modality-title">Want to Relocate</div>
              <div class="modality-desc">Currently renting, but want to relocate to a new area with a compatible flatmate.</div>
            </div>

            <div class="modality-select-card selected" data-modality="MODALITY_4" onclick="pickModalityCard('MODALITY_4', this)">
              <div class="modality-icon">🤝</div>
              <div class="modality-title">Team-Up First</div>
              <div class="modality-desc">Person-first! Find a compatible flatmate first, then flat-hunt together in TVM.</div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(5)">Next: Location →</button>
          </div>
        </div>

        <!-- STEP 5: LOCATION & BUDGET -->
        <div class="wizard-step" id="reg-step-5">
          <div class="step-title-group">
            <h2>Where & what budget?</h2>
            <p>Choose your city or neighborhood and maximum monthly budget per head.</p>
          </div>

          <div class="form-group" style="margin-top: 14px; position: relative;">
            <label for="regLocSearchInput">Location</label>
            <div class="loc-search-wrap" id="regLocSearchWrap">
              <div style="position: relative; display: flex; align-items: center;">
                <span style="position: absolute; left: 11px; font-size: 13px; color: var(--text-muted); pointer-events: none;">🔍</span>
                <input type="text" id="regLocSearchInput" class="loc-search-input" placeholder="Search area, neighbourhood or city (e.g. Koramangala, Kakkanad, Kazhakkoottam)..." autocomplete="off" oninput="handleLocSearchInput(this.value, 'onboarding')" onkeydown="handleLocSearchKeydown(event, 'onboarding')" onfocus="handleLocSearchFocus('onboarding')">
                <div id="regLocSearchSpinner" class="loc-spinner" style="display: none;"></div>
              </div>
              <div id="regLocSuggestionsDropdown" class="loc-suggestions-dropdown" style="display: none;" role="listbox"></div>
            </div>
            <button type="button" class="loc-gps-btn" onclick="useCurrentLocationFor('onboarding')">📍 Use current location</button>
            <div id="regSelectedLocationChip" class="selected-loc-chips-wrap"></div>
            <input type="hidden" id="regSuburbs" value="">
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Max Budget per Person (₹ INR / Month)</label>
            <input type="number" id="regMaxBudget" value="9500" min="2000" step="500">
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(6)">Next: Daily Rhythm →</button>
          </div>
        </div>

        <!-- SUBSECTION 4: CORE LIFESTYLE -->
        <!-- STEP 6: SLEEP RHYTHM -->
        <div class="wizard-step" id="reg-step-6">
          <div class="step-title-group">
            <h2>🌙 Sleep Schedule & Daily Rhythm</h2>
            <p>Daily routines impact living harmony the most. When are you awake and sleeping?</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Sleep Schedule</label>
            <input type="hidden" id="regSleep" value="EARLY_BIRD">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="EARLY_BIRD" onclick="pickOptionCard('regSleep', 'EARLY_BIRD', this)">
                <div class="option-icon">🌅</div>
                <div class="option-content">
                  <div class="option-title">Early Bird</div>
                  <div class="option-desc">Sleep by 10:30 PM, awake by 6:30 AM</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="NIGHT_OWL" onclick="pickOptionCard('regSleep', 'NIGHT_OWL', this)">
                <div class="option-icon">🦉</div>
                <div class="option-content">
                  <div class="option-title">Night Owl</div>
                  <div class="option-desc">Sleep 1:00 AM+, awake 9:00 AM+</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="FLEXIBLE" onclick="pickOptionCard('regSleep', 'FLEXIBLE', this)">
                <div class="option-icon">⚡</div>
                <div class="option-content">
                  <div class="option-title">Flexible Routine</div>
                  <div class="option-desc">Adapts to work shifts and weekend schedules</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(7)">Next: Cleanliness →</button>
          </div>
        </div>

        <!-- STEP 7: CLEANLINESS -->
        <div class="wizard-step" id="reg-step-7">
          <div class="step-title-group">
            <h2>🧹 Cleanliness & Kitchen Sink Standards</h2>
            <p>How clean do you keep your common areas and kitchen sink?</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Cleanliness Level</label>
            <input type="hidden" id="regClean" value="METICULOUS">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="METICULOUS" onclick="pickOptionCard('regClean', 'METICULOUS', this)">
                <div class="option-icon">✨</div>
                <div class="option-content">
                  <div class="option-title">Meticulous</div>
                  <div class="option-desc">Dishes washed immediately, spotless common spaces</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="MODERATE" onclick="pickOptionCard('regClean', 'MODERATE', this)">
                <div class="option-icon">🧼</div>
                <div class="option-content">
                  <div class="option-title">Moderate</div>
                  <div class="option-desc">Cleaned daily, tidy by end of day</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="RELAXED" onclick="pickOptionCard('regClean', 'RELAXED', this)">
                <div class="option-icon">🛋️</div>
                <div class="option-content">
                  <div class="option-title">Relaxed</div>
                  <div class="option-desc">Casual living, scheduled weekly cleanings</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(8)">Next: Dietary Policy →</button>
          </div>
        </div>

        <!-- STEP 8: DIETARY POLICY -->
        <div class="wizard-step" id="reg-step-8">
          <div class="step-title-group">
            <h2>🍲 Food & Kitchen Sharing Policy</h2>
            <p>Do you cook non-veg, require a pure vegetarian kitchen, or eat eggs?</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Dietary Type</label>
            <input type="hidden" id="regDiet" value="NON_VEGETARIAN">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="NON_VEGETARIAN" onclick="pickOptionCard('regDiet', 'NON_VEGETARIAN', this)">
                <div class="option-icon">🍗</div>
                <div class="option-content">
                  <div class="option-title">Non-Vegetarian</div>
                  <div class="option-desc">Cooking meat & non-veg at home is completely fine</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="STRICT_VEGETARIAN" onclick="pickOptionCard('regDiet', 'STRICT_VEGETARIAN', this)">
                <div class="option-icon">🥦</div>
                <div class="option-content">
                  <div class="option-title">Strict Vegetarian</div>
                  <div class="option-desc">Requires pure veg-only kitchen environment</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="EGGETARIAN" onclick="pickOptionCard('regDiet', 'EGGETARIAN', this)">
                <div class="option-icon">🍳</div>
                <div class="option-content">
                  <div class="option-title">Eggetarian</div>
                  <div class="option-desc">Vegetarian diet with eggs allowed in kitchen</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-secondary" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(9)">Next: Smoking Habits →</button>
          </div>
        </div>

        <!-- STEP 9: SMOKING & SUBSTANCES -->
        <div class="wizard-step" id="reg-step-9">
          <div class="step-title-group">
            <h2>🚭 Smoking & Substance Habits</h2>
            <p>Smoke-free living is an important boundary for many roommates.</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Smoking Preference</label>
            <input type="hidden" id="regSmoke" value="NON_SMOKER_STRICT">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="NON_SMOKER_STRICT" onclick="pickOptionCard('regSmoke', 'NON_SMOKER_STRICT', this)">
                <div class="option-icon">🚭</div>
                <div class="option-content">
                  <div class="option-title">Strict Non-Smoker</div>
                  <div class="option-desc">Zero smoking permitted inside flat or on balcony</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="BALCONY_ONLY" onclick="pickOptionCard('regSmoke', 'BALCONY_ONLY', this)">
                <div class="option-icon">🌿</div>
                <div class="option-content">
                  <div class="option-title">Balcony Only</div>
                  <div class="option-desc">Smoking permitted outside on open balcony only</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="SMOKER" onclick="pickOptionCard('regSmoke', 'SMOKER', this)">
                <div class="option-icon">💨</div>
                <div class="option-content">
                  <div class="option-title">Smoker Friendly</div>
                  <div class="option-desc">Comfortable sharing with casual smokers</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-outline" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-secondary" onclick="goToOnboardingStep(10)">Optional (2m) →</button>
            <button class="btn btn-primary" onclick="finishMandatoryAndLaunch()">Finish &amp; Explore 🚀</button>
          </div>
        </div>

        <!-- STEP 10: HOUSEHOLD VIBE & HOSTING (ENHANCEMENT 5) -->
        <div class="wizard-step" id="reg-step-10">
          <div class="step-title-group">
            <h2>🎉 Household Vibe & Hosting Preferences</h2>
            <p>Do you prefer a tranquil retreat with minimal guests, or a socially active home with friends over?</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Household Hosting & Vibe</label>
            <input type="hidden" id="regVibe" value="BALANCED_CASUAL">
            <div class="option-cards-list">
              <div class="option-select-card" data-val="QUIET_SANCTUARY" onclick="pickOptionCard('regVibe', 'QUIET_SANCTUARY', this)">
                <div class="option-icon">🧘</div>
                <div class="option-content">
                  <div class="option-title">Quiet Sanctuary</div>
                  <div class="option-desc">Tranquil, peaceful retreat with minimal or no guests</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card selected" data-val="BALANCED_CASUAL" onclick="pickOptionCard('regVibe', 'BALANCED_CASUAL', this)">
                <div class="option-icon">⚖️</div>
                <div class="option-content">
                  <div class="option-title">Balanced & Casual</div>
                  <div class="option-desc">Quiet on workdays, occasional friends over with notice</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="SOCIALLY_ACTIVE" onclick="pickOptionCard('regVibe', 'SOCIALLY_ACTIVE', this)">
                <div class="option-icon">🎉</div>
                <div class="option-content">
                  <div class="option-title">Socially Active</div>
                  <div class="option-desc">Loves hosting friends, casual dinners & weekend gatherings</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="wizard-actions">
            <button class="btn btn-outline" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-secondary" onclick="finishMandatoryAndLaunch()">Skip for Now</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(11)">Next: Trust Badge →</button>
          </div>
        </div>

        <!-- SUBSECTION 5: TRUST BADGE & FINISH -->
        <!-- STEP 11: OPTIONAL TRUST BADGE -->
        <div class="wizard-step" id="reg-step-11">
          <div class="step-title-group">
            <h2>Claim Your Verified Trust Badge ⭐</h2>
            <p><strong>Optional:</strong> Verified profiles from Technopark IT firms and Trivandrum colleges receive 3x more replies. You can verify now or skip and do it later!</p>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Institution / Workplace Type</label>
            <input type="hidden" id="regInstType" value="CORPORATE">
            <div class="option-cards-list">
              <div class="option-select-card selected" data-val="CORPORATE" onclick="pickOptionCard('regInstType', 'CORPORATE', this)">
                <div class="option-icon">💼</div>
                <div class="option-content">
                  <div class="option-title">Technopark Professional</div>
                  <div class="option-desc">Infosys, TCS, UST, Allianz, IBS Software, etc.</div>
                </div>
                <div class="option-radio"></div>
              </div>
              <div class="option-select-card" data-val="ACADEMIC" onclick="pickOptionCard('regInstType', 'ACADEMIC', this)">
                <div class="option-icon">🎓</div>
                <div class="option-content">
                  <div class="option-title">College Student</div>
                  <div class="option-desc">CET Trivandrum, University of Kerala, etc.</div>
                </div>
                <div class="option-radio"></div>
              </div>
            </div>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>Institutional Email (Optional)</label>
            <input type="email" id="regInstEmail" value="kiran.kumar@infosys.com" placeholder="name@company.com or name@cet.ac.in">
          </div>

          <div class="wizard-actions">
            <button class="btn btn-outline" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-secondary" onclick="finishMandatoryAndLaunch()">Skip for Now</button>
            <button class="btn btn-primary" onclick="goToOnboardingStep(12)">Next: Photo →</button>
          </div>
        </div>

        <!-- STEP 12: OPTIONAL PROFILE PHOTO & READY TO LAUNCH -->
        <div class="wizard-step" id="reg-step-12">
          <div class="step-title-group">
            <h2>Add a Profile Photo 📸</h2>
            <p><strong>Optional:</strong> Profiles with photos get 4x more replies. Pick an avatar or finish and add one later.</p>
          </div>

          <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 16px 0;">
            <img id="regPhotoPreview" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80" style="width: 88px; height: 88px; border-radius: 50%; object-fit: cover; border: 3px solid var(--brand-primary); box-shadow: 0 4px 12px rgba(255, 107, 74, 0.22);">
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-outline" style="font-size: 11px; padding: 4px 10px;" onclick="setRegAvatar('https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80')">Photo 1</button>
              <button class="btn btn-outline" style="font-size: 11px; padding: 4px 10px;" onclick="setRegAvatar('https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80')">Photo 2</button>
              <button class="btn btn-outline" style="font-size: 11px; padding: 4px 10px;" onclick="setRegAvatar('https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80')">Photo 3</button>
              <button class="btn btn-outline" style="font-size: 11px; padding: 4px 10px;" onclick="setRegAvatar('https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80')">Photo 4</button>
            </div>
          </div>

          <div class="form-group">
            <label>Photo URL (Optional)</label>
            <input type="text" id="regPhotoUrl" value="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80" oninput="document.getElementById('regPhotoPreview').src = this.value">
          </div>

          <div class="wizard-actions">
            <button class="btn btn-outline" onclick="goBackOnboardingStep()">← Back</button>
            <button class="btn btn-secondary" onclick="finishMandatoryAndLaunch()">Skip for Now</button>
            <button class="btn btn-primary" onclick="finishMandatoryAndLaunch()">
              Start Discovering 🚀
            </button>
          </div>
        </div>

        <div class="wizard-dismiss-footer">
          <button type="button" id="wizardDoLaterBtn" class="wizard-later-btn" onclick="dismissRegistrationWizard()">
            I'll do this later
          </button>
        </div>

      </div>
    </section>

    <!-- =========================================================
         VIEW 2: DISCOVERY STAGE (FLUID RESPONSIVE DECK)
         ========================================================= -->
    <section id="view-discover" class="view-panel active">
      <div class="discover-stage">
        <div id="discoverLocationBanner" class="discover-loc-banner" style="display: none;"></div>
        <div id="swipeChatPromptBanner" class="discover-loc-banner" style="display: none; background: #ECFDF5; border-color: #A7F3D0; color: #065F46;"></div>
        <div class="card-deck-wrapper">
          <div class="card-stack" id="cardStack">
            <!-- Cards populated dynamically -->
          </div>

          <!-- Action Buttons -->
          <div class="action-controls">
            <button class="action-btn action-pass" onclick="handlePass()" title="Reject" aria-label="Reject candidate">✕</button>
            <button class="action-btn action-like" onclick="handleLike()" title="Love" aria-label="Love candidate">♥</button>
          </div>
        </div>
      </div>
    </section>

    <!-- =========================================================
         VIEW 3: RESPONSIVE CHATS & CONVERSATIONS
         ========================================================= -->
    <section id="view-chats" class="view-panel">
      <!-- 1. CHAT LIST VIEW -->
      <div id="chatsListingContainer" class="matches-listing-wrapper">
        <div class="matches-header-bar">
          <div style="display: flex; align-items: center; gap: 10px;">
            <h2 style="font-size: 22px; font-weight: 800; color: var(--text);">Chats</h2>
            <span class="match-count-pill" id="chatsHeaderPill">0</span>
          </div>
        </div>
        <div class="chat-filter-tabs" role="tablist" aria-label="Chat filter">
          <button type="button" id="chatTabAll" class="chat-filter-tab active" role="tab" aria-selected="true" onclick="setChatFilter('all')">All</button>
          <button type="button" id="chatTabUnread" class="chat-filter-tab" role="tab" aria-selected="false" onclick="setChatFilter('unread')">Unread</button>
        </div>
        <div id="chatsLocationBanner" class="discover-loc-banner" style="display: none;"></div>

        <!-- Desktop Chat List (Screens >= 768px) -->
        <div class="desktop-match-grid chat-conv-list" id="desktopChatGrid">
          <!-- Populated dynamically with conversation rows -->
        </div>

        <!-- Mobile Chat List (Screens < 768px) -->
        <div class="mobile-matches-view" id="mobileChatsView">
          <div class="mobile-conv-list chat-conv-list" id="mobileConvList">
            <!-- Populated dynamically with conversation rows -->
          </div>
        </div>
      </div>

      <!-- 2. ACTIVE CONVERSATION / CHAT WINDOW -->
      <div id="activeChatContainer" class="active-chat-container" style="display: none;">
        <div class="chat-header">
          <div class="chat-header-left">
            <button type="button" class="chat-icon-btn" onclick="closeChatAndBackToList()" aria-label="Back to chats" title="Back to chats">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <button type="button" id="chatAvatarBtn" class="chat-avatar-tap-btn" onclick="event.stopPropagation(); openPhotoViewer(document.getElementById('chatAvatar').src, document.getElementById('chatName').textContent)" aria-label="View profile photo" title="View photo">
              <img id="chatAvatar" src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80" class="chat-partner-avatar" alt="Partner">
            </button>
            <div class="chat-partner-box" id="chatHeaderProfileBtn" role="button" tabindex="0" onclick="viewPartnerProfileFromChat()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();viewPartnerProfileFromChat();}">
              <div style="min-width: 0;">
                <div class="chat-partner-name-row">
                  <span class="chat-partner-name" id="chatName">Chat</span>
                  <span id="chatHeaderDot"></span>
                </div>
                <div class="chat-partner-status" id="chatStatus" style="display: none;"></div>
              </div>
            </div>
          </div>
          <div class="chat-header-actions">
            <button type="button" id="chatMoreBtn" class="chat-icon-btn" onclick="toggleChatMoreMenu(event)" aria-label="More options" title="More options">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="5" r="1"></circle>
                <circle cx="12" cy="12" r="1"></circle>
                <circle cx="12" cy="19" r="1"></circle>
              </svg>
            </button>
            <div id="chatMoreMenu" class="chat-more-menu" role="menu">
              <button type="button" class="chat-more-item" onclick="toggleChatMoreMenu(); viewPartnerProfileFromChat()">View profile</button>
              <button type="button" class="chat-more-item danger" onclick="toggleChatMoreMenu(); openBlockConfirmModal()">Block user</button>
            </div>
          </div>
        </div>

        <div class="chat-safety-banner">
          🛡 Privacy First: Phone numbers, emails, and UPI handles are automatically masked until mutual trust is established.
        </div>

        <div class="messages-stream" id="msgStream">
          <!-- Messages injected dynamically -->
        </div>

        <div id="chatDisabledNotice" style="display: none; padding: 10px 14px; border-radius: 12px; background: var(--surface-subtle); color: var(--text-muted); font-size: 13px; font-weight: 600; text-align: center;">
          This conversation is no longer active.
        </div>

        <div class="chat-input-bar" id="chatInputBar">
          <input type="text" id="chatInputBox" class="chat-input" placeholder="Type a message..." oninput="handleChatTyping()" onkeypress="if(event.key==='Enter') sendChatMessage()">
          <button type="button" id="chatSendBtn" class="chat-send-btn" onclick="sendChatMessage()" aria-label="Send message" title="Send message">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13"></line>
              <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>
          </button>
        </div>
      </div>
    </section>

    <!-- =========================================================
         VIEW 4: ROOM DETAILS (OPENED FROM PROFILE > ADD ROOM)
         ========================================================= -->
    <section id="view-room" class="view-panel">
      <div id="roomContainer" class="profile-view-wrap">
        <!-- Dynamically rendered by renderRoomView() -->
      </div>
    </section>

    <!-- =========================================================
         VIEW 5: UNIFIED PROFILE & ACCOUNT MANAGEMENT
         ========================================================= -->
    <section id="view-profile" class="view-panel">
      <div id="profileContainer" class="profile-view-wrap">
        <!-- Dynamically rendered by renderProfileView() -->
      </div>
    </section>

    <!-- =========================================================
         VIEW 6: PROFILE STRENGTH PAGE
         ========================================================= -->
    <section id="view-profile-completion" class="view-panel" aria-labelledby="profileCompletionTitle">
      <div class="fullscreen-selection-container">
        <div class="preferences-close-bar">
          <button type="button" id="profileCompletionCloseBtn" class="fullscreen-selection-close-btn" onclick="navigateTab('profile')" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div id="completionDashboardContainer" class="preferences-body">
          <!-- Dynamically rendered by renderProfileCompletionDashboard() -->
        </div>
      </div>
    </section>

    <!-- =========================================================
         VIEW 7: MATCHING PREFERENCES PAGE (/preferences)
         ========================================================= -->
    <section id="view-preferences" class="view-panel" aria-labelledby="preferencesPageTitle">
      <div class="fullscreen-selection-container">
        <div class="preferences-close-bar">
          <button type="button" id="preferencesCloseBtn" class="fullscreen-selection-close-btn" onclick="handlePreferencesBack()" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form id="preferencesForm" class="preferences-form-bare" onsubmit="event.preventDefault(); savePreferencesPage();">
          <div class="preferences-body">
            <h1 id="preferencesPageTitle" class="preferences-title" tabindex="-1">Match Preferences</h1>

            <div id="preferencesAlertBox" class="preferences-alert" role="status" aria-live="polite"></div>

            <div class="selection-overview-list" id="prefOverviewList">
              <!-- Rendered Overview Rows for Preferences -->
            </div>
          </div>

          <div class="preferences-footer">
            <button type="submit" id="preferencesSaveBtn" class="btn btn-primary preferences-save-btn">
              Save Preferences ✔
            </button>
          </div>
        </form>
      </div>
    </section>

  </main>

  <!-- MOBILE BOTTOM BAR -->
  <nav class="mobile-bottom-nav">
    <button class="m-nav-item active" id="mnav-discover" onclick="navigateTab('discover')">
      <span class="m-nav-icon">🔥</span>
      <span>Discover</span>
    </button>
    <button class="m-nav-item" id="mnav-chats" onclick="navigateTab('chats')">
      <span class="m-nav-icon">💬</span>
      <span>Chats</span>
    </button>
    <button class="m-nav-item" id="mnav-profile" onclick="navigateTab('profile')">
      <span class="m-nav-icon">👤</span>
      <span>Profile</span>
    </button>
  </nav>

  <!-- GUEST ACTION PROMPT MODAL -->
  <div class="modal-backdrop" id="guestPromptModal">
    <div class="modal-box" style="text-align: center; max-width: 380px;">
      <img src="/logo/buddy-mark.svg" alt="" style="height: 36px; width: auto; display: block; margin: 0 auto 12px auto;">
      <h2 style="font-size: 20px; font-weight: 800; color: var(--text);">Sign In to Buddy</h2>
      <p style="font-size: 13.5px; color: var(--text-muted); margin: 8px 0 20px 0; line-height: 1.5;" id="guestPromptText">
        Please sign in or create a quick account to connect with flatmates and save your preferences.
      </p>
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <button class="btn btn-primary" style="width: 100%; border-radius: 12px; padding: 12px; font-weight: 800;" onclick="closeGuestPromptModal(); navigateTab('profile');">
          Sign In / Create Account →
        </button>
        <button class="btn btn-outline" style="width: 100%; border-radius: 12px; padding: 10px;" onclick="closeGuestPromptModal()">
          Keep Browsing
        </button>
      </div>
    </div>
  </div>

  <!-- FULL-SCREEN PHOTO VIEWER MODAL -->
  <div id="photoViewerModal" class="photo-viewer-backdrop" role="dialog" aria-modal="true" aria-label="Profile photo preview" onclick="if(event.target===this) closePhotoViewer()">
    <button type="button" id="photoViewerCloseBtn" class="photo-viewer-close" onclick="closePhotoViewer()" aria-label="Close photo viewer">✕</button>
    <img id="photoViewerImg" src="" class="photo-viewer-img" alt="Full size profile photo">
    <div id="photoViewerCaption" class="photo-viewer-caption"></div>
  </div>

  <!-- PARTNER PROFILE MODAL -->
  <div id="partnerProfileModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Partner profile" onclick="if(event.target===this) closePartnerProfileModal()">
    <div class="partner-profile-modal-box">
      <div class="partner-profile-modal-top">
        <span style="font-size: 15px; font-weight: 800; color: var(--text);" id="partnerProfileModalTitle">Profile</span>
        <button type="button" id="partnerProfileCloseBtn" class="chat-icon-btn" onclick="closePartnerProfileModal()" aria-label="Close profile">✕</button>
      </div>
      <div id="partnerProfileModalBody"></div>
    </div>
  </div>

  <!-- BLOCK USER CONFIRMATION DIALOG -->
  <div id="blockConfirmModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="blockConfirmTitle" aria-describedby="blockConfirmDesc">
    <div class="modal-box" style="max-width: 390px; text-align: left;">
      <div class="modal-title" id="blockConfirmTitle" style="font-size: 18px; font-weight: 800; color: var(--text);">Block user?</div>
      <p id="blockConfirmDesc" style="font-size: 13.5px; color: var(--text-muted); margin: 8px 0 0 0; line-height: 1.5;">
        Are you sure you want to block <strong id="blockPartnerName" style="color: var(--text);">this user</strong>? Neither of you will be able to message each other, and they will be hidden from your chats and swipe feed. You can unblock them anytime from your Profile.
      </p>
      <div style="display: flex; gap: 10px; margin-top: 20px; justify-content: flex-end;">
        <button type="button" id="blockCancelBtn" class="btn btn-outline" style="flex: 1; min-height: 44px; justify-content: center; border-radius: 12px;" onclick="closeBlockConfirmModal()">Cancel</button>
        <button type="button" id="blockConfirmBtn" class="btn btn-primary" style="flex: 1; min-height: 44px; justify-content: center; border-radius: 12px; background: var(--danger);" onclick="confirmBlockUser()">Block</button>
      </div>
    </div>
  </div>

  <!-- INCOMPLETE BASIC DETAILS MODAL -->
  <div class="modal-backdrop" id="incompleteRegModal">
    <div class="modal-box" style="text-align: center; max-width: 390px;">
      <div style="font-size: 36px; margin-bottom: 8px;">✨</div>
      <h2 style="font-size: 19px; font-weight: 800; color: var(--text);">Complete Basic Details</h2>
      <p id="incompletePromptDesc" style="font-size: 13.5px; color: var(--text-muted); margin: 8px 0 14px 0; line-height: 1.5;">
        Complete your basic details to connect and chat.<span id="incompletePromptName" style="display: none;"></span>
      </p>
      <ul id="incompleteMissingFieldsList" class="incomplete-missing-list" aria-label="Missing required fields"></ul>
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <button id="incompleteGoToProfileBtn" class="btn btn-primary" style="width: 100%; border-radius: 12px; padding: 12px; font-weight: 800;" onclick="closeIncompleteRegModal(); goToMissingInterestFields();">
          Complete Missing Fields →
        </button>
        <button class="btn btn-outline" style="width: 100%; border-radius: 12px; padding: 10px;" onclick="closeIncompleteRegModal()">
          Maybe Later
        </button>
      </div>
    </div>
  </div>

  <!-- DISCARD UNSAVED PREFERENCES CONFIRMATION DIALOG -->
  <div id="discardPreferencesModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="discardPrefsTitle" aria-describedby="discardPrefsDesc">
    <div class="modal-box" style="max-width: 410px; text-align: left;">
      <div class="modal-title" id="discardPrefsTitle" style="font-size: 18px; font-weight: 800; color: var(--text);">Discard unsaved changes?</div>
      <p id="discardPrefsDesc" style="font-size: 13.5px; color: var(--text-muted); margin: 8px 0 0 0; line-height: 1.5;">
        You have unsaved match preference changes. Leaving this page will discard your edits.
      </p>
      <div style="display: flex; gap: 10px; margin-top: 20px; justify-content: flex-end;">
        <button type="button" id="discardPrefsCancelBtn" class="btn btn-outline" style="flex: 1; min-height: 44px; justify-content: center; border-radius: 12px; white-space: nowrap;" onclick="cancelDiscardPreferences()">Keep Editing</button>
        <button type="button" id="discardPrefsConfirmBtn" class="btn btn-primary" style="flex: 1; min-height: 44px; justify-content: center; border-radius: 12px; white-space: nowrap;" onclick="confirmDiscardPreferences()">Discard</button>
      </div>
    </div>
  </div>

  <!-- DEDICATED FULL-SCREEN SELECTION PAGE OVERLAY (Item 3) -->
  <div id="selectionPageOverlay" class="fullscreen-selection-overlay" style="display: none;" role="dialog" aria-modal="true">
    <div class="fullscreen-selection-container">
      <div class="fullscreen-selection-header">
        <button type="button" class="fullscreen-selection-close-btn" onclick="closeSelectionPage()" aria-label="Close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div id="selectionPageCategory" class="fullscreen-selection-category">Section</div>
        <div style="width: 44px;"></div>
      </div>
      
      <div class="fullscreen-selection-body">
        <div class="fullscreen-selection-hero">
          <div id="selectionPageHeroIcon" class="fullscreen-selection-hero-icon"></div>
          <h2 id="selectionPageHeroQuestion" class="fullscreen-selection-hero-title">Question?</h2>
          <p id="selectionPageHeroHelper" class="fullscreen-selection-hero-subtext">Helper note</p>
        </div>

        <div id="selectionPageOptionsList" class="fullscreen-selection-options" role="radiogroup">
          <!-- Rendered option cards -->
        </div>

        <div style="text-align: center; margin-top: 24px; padding-bottom: 20px;">
          <button type="button" class="fullscreen-selection-skip-btn" onclick="closeSelectionPage()">Skip</button>
        </div>
      </div>

      <!-- For multi-select: sticky bottom done bar -->
      <div id="selectionPageMultiFooter" class="fullscreen-selection-footer" style="display: none;">
        <button type="button" class="btn btn-primary" style="width: 100%; border-radius: 14px; padding: 13px; font-weight: 800; font-size: 15px;" onclick="confirmMultiSelection()">
          Save ✔
        </button>
      </div>
    </div>
  </div>


  <!-- DELETE PROFILE CONFIRMATION DIALOG -->
  <div id="deleteProfileModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="deleteProfileTitle">
    <div class="modal-box" style="max-width: 380px;">
      <div class="modal-title" id="deleteProfileTitle">Delete your profile? This can't be undone.</div>
      <div style="display: flex; gap: 10px; margin-top: 20px; justify-content: flex-end;">
        <button type="button" class="btn btn-secondary" style="flex: 1; min-height: 44px; justify-content: center;" onclick="closeDeleteProfileConfirm()">Cancel</button>
        <button type="button" class="btn" style="flex: 1; min-height: 44px; justify-content: center; background: #B91C1C; color: #FFFFFF; border: none;" onclick="confirmDeleteProfile()">Delete</button>
      </div>
    </div>
  </div>

  <!-- DEDICATED FULL-SCREEN INTERESTS SELECTION PAGE OVERLAY -->
  <div id="interestsPageOverlay" class="fullscreen-selection-overlay interests-overlay-root" style="display: none;" role="dialog" aria-modal="true" aria-labelledby="interestsPageCategory">
    <div class="fullscreen-selection-container interests-overlay-container">
      <div class="fullscreen-selection-header">
        <button type="button" class="fullscreen-selection-close-btn" onclick="cancelInterestsSelection()" aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        </button>
        <div id="interestsPageCategory" class="fullscreen-selection-category" style="font-weight: 800; font-size: 16px;">Interests</div>
        <span id="interestsAutoSaveStatus" class="section-save-status" aria-live="polite" style="min-width: 64px; justify-content: flex-end;"></span>
      </div>

      <div class="fullscreen-selection-body interests-overlay-body" style="padding-bottom: 28px;">
        <div id="interestsCounterText" class="interests-counter-text">Select as many interests as you like.</div>
        <div id="interestsCategoriesList" class="interests-categories-list">
          <!-- Dynamic categories and interest badges -->
        </div>
      </div>
    </div>
  </div>

  <!-- DEDICATED FULL-SCREEN FURNISHING SELECTION PAGE OVERLAY -->
  <div id="furnishingPageOverlay" class="fullscreen-selection-overlay interests-overlay-root" style="display: none;" role="dialog" aria-modal="true" aria-labelledby="furnishingPageCategory">
    <div class="fullscreen-selection-container interests-overlay-container">
      <div class="fullscreen-selection-header">
        <button type="button" class="fullscreen-selection-close-btn" onclick="cancelFurnishingSelection()" aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        </button>
        <div id="furnishingPageCategory" class="fullscreen-selection-category" style="font-weight: 800; font-size: 16px;">Furnishing</div>
        <span id="furnishingAutoSaveStatus" class="section-save-status" aria-live="polite" style="min-width: 64px; justify-content: flex-end;"></span>
      </div>

      <div class="fullscreen-selection-body interests-overlay-body" style="padding-bottom: 28px;">
        <div id="furnishingCounterText" class="interests-counter-text">Select the furnishings available in your room or flat.</div>
        <div id="furnishingCategoriesList" class="interests-categories-list">
          <!-- Dynamic furnishing categories and chips -->
        </div>
      </div>
    </div>
  </div>

  <script>
    // State
    let currentToken = null;
    let currentUser = null;
    let currentLifestyle = null;
    let currentRoom = null;
    let candidates = [];
    let currentCardIndex = 0;
    let activeChatPartner = null;
    let lastSwipedChatTarget = null;
    let blockedUsersList = [];
    let selectedModality = 'MODALITY_4';
    let wizardCurrentStep = 1;
    let pendingInterestCandidate = null;
    let otpSent = false;
    let deckViewMode = 'profile';
    const deckRoomPhotoIndices = {};

    // Personas: Including an Incomplete user persona (Kiran) for interactive testing
    const PERSONAS = {
      adarsh: {
        id: '11111111-1111-4111-8111-000000000001',
        phone: '+919876543211',
        name: 'Adarsh Nair',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        work: 'Senior Backend Engineer @ TCS Technopark',
        modality: 'MODALITY_1',
        isOnboardingCompleted: true
      },
      kiran: {
        id: '11111111-1111-4111-8111-000000000099',
        phone: '+919876543299',
        name: 'Kiran Kumar',
        avatar: '',
        work: 'Technopark Associate • Needs Room (M2)',
        modality: '',
        isOnboardingCompleted: false
      },
      rahul: {
        id: '11111111-1111-4111-8111-000000000003',
        phone: '+919876543213',
        name: 'Rahul Pillai',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
        work: 'Financial Analyst @ UST Global',
        modality: 'MODALITY_3',
        isOnboardingCompleted: true
      },
      anjali: {
        id: '11111111-1111-4111-8111-000000000004',
        phone: '+919876543214',
        name: 'Anjali Krishna',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80',
        work: 'HR Specialist @ Allianz Technopark',
        modality: 'MODALITY_4',
        isOnboardingCompleted: true
      }
    };

    function showToast(msg) {
      let toast = document.getElementById('buddyToast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'buddyToast';
        toast.style.position = 'fixed';
        toast.style.bottom = '80px';
        toast.style.left = '50%';
        toast.style.transform = 'translateX(-50%)';
        toast.style.background = '#0F172A';
        toast.style.color = '#FFFFFF';
        toast.style.padding = '12px 24px';
        toast.style.borderRadius = '24px';
        toast.style.fontSize = '14px';
        toast.style.fontWeight = '700';
        toast.style.zIndex = '9999';
        toast.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)';
        toast.style.transition = 'opacity 0.3s ease';
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.style.opacity = '1';
      toast.style.display = 'block';
      setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => { toast.style.display = 'none'; }, 300);
      }, 3500);
    }

    function showGuestPromptModal(actionName) {
      const modal = document.getElementById('guestPromptModal');
      const text = document.getElementById('guestPromptText');
      if (text) {
        text.textContent = (actionName === 'like')
          ? 'Please sign in or create an account to express interest in compatible flatmates near you.'
          : 'Please sign in or create an account to pass or save your roommate preferences.';
      }
      if (modal) modal.classList.add('active');
    }

    function closeGuestPromptModal() {
      const modal = document.getElementById('guestPromptModal');
      if (modal) modal.classList.remove('active');
    }

    let activeInterestMissingFields = [];
    let activeAutoSaveFlushPromise = null;

    const INTEREST_FIELD_META = {
      displayName: {
        key: 'displayName',
        label: 'Name',
        sectionId: 'prof-sec-basics',
        targetId: 'profBasicsName',
        errorId: 'interestErr_displayName'
      },
      gender: {
        key: 'gender',
        label: 'Gender',
        sectionId: 'prof-sec-basics',
        targetId: 'overviewRow_profGender',
        errorId: 'interestErr_gender'
      },
      photo: {
        key: 'photo',
        label: 'Profile Photo',
        sectionId: 'prof-sec-basics',
        targetId: 'profileAvatarTrigger',
        errorId: 'interestErr_photo'
      },
      modality: {
        key: 'modality',
        label: 'Living Modality',
        sectionId: 'prof-sec-housing',
        targetId: 'overviewRow_profModality',
        errorId: 'interestErr_modality'
      }
    };

    function applyInterestMissingFieldHighlights() {
      const keys = Object.keys(INTEREST_FIELD_META);
      for (const k of keys) {
        const meta = INTEREST_FIELD_META[k];
        const shouldHighlight = activeInterestMissingFields.includes(k);
        const targetEl = document.getElementById(meta.targetId);
        const errEl = document.getElementById(meta.errorId);
        if (targetEl) {
          if (targetEl.classList && typeof targetEl.classList.toggle === 'function') {
            targetEl.classList.toggle('is-field-error', shouldHighlight);
          }
          if (shouldHighlight && typeof targetEl.setAttribute === 'function') targetEl.setAttribute('aria-invalid', 'true');
          else if (!shouldHighlight && typeof targetEl.removeAttribute === 'function') targetEl.removeAttribute('aria-invalid');
        }
        if (errEl) {
          errEl.textContent = shouldHighlight ? 'Required' : '';
          if (errEl.classList && typeof errEl.classList.toggle === 'function') {
            errEl.classList.toggle('visible', shouldHighlight);
          }
          if (errEl.style) errEl.style.display = shouldHighlight ? 'block' : 'none';
        }
      }
    }

    function refreshInterestMissingHighlightsInPlace() {
      if (!activeInterestMissingFields || activeInterestMissingFields.length === 0) return;
      const currentMissing = getMissingBasicFields(currentUser);
      activeInterestMissingFields = activeInterestMissingFields.filter((k) => currentMissing.includes(k));
      applyInterestMissingFieldHighlights();
    }

    function goToMissingInterestFields() {
      const missing = getMissingBasicFields(currentUser);
      activeInterestMissingFields = missing;
      navigateTab('profile');
      const focusFirst = () => {
        applyInterestMissingFieldHighlights();
        const firstKey = activeInterestMissingFields[0];
        const firstMeta = firstKey && INTEREST_FIELD_META[firstKey];
        if (firstMeta) {
          const targetEl = document.getElementById(firstMeta.targetId) || document.getElementById(firstMeta.sectionId);
          if (targetEl && typeof targetEl.scrollIntoView === 'function') {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          if (targetEl && typeof targetEl.focus === 'function' && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'SELECT' || targetEl.tagName === 'TEXTAREA')) {
            try { targetEl.focus({ preventScroll: true }); } catch (e) {}
          }
        }
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(focusFirst);
      } else {
        setTimeout(focusFirst, 0);
      }
    }

    function showIncompleteRegModal(candidateName, missingFields) {
      const modal = document.getElementById('incompleteRegModal');
      const nameEl = document.getElementById('incompletePromptName');
      const listEl = document.getElementById('incompleteMissingFieldsList');
      const missing = Array.isArray(missingFields) ? missingFields : getMissingBasicFields(currentUser);
      activeInterestMissingFields = missing.slice();

      if (nameEl) nameEl.textContent = candidateName || 'Candidate';
      if (listEl) {
        listEl.innerHTML = missing.map((key) => {
          const meta = INTEREST_FIELD_META[key] || { key, label: key };
          return '<li class="incomplete-missing-item" data-field-key="' + escapeHtml(meta.key) + '">' +
            '<span>' + escapeHtml(meta.label) + '</span>' +
            '<span class="incomplete-missing-tag">Required</span>' +
          '</li>';
        }).join('');
      }
      if (modal) modal.classList.add('active');
    }

    function closeIncompleteRegModal() {
      const modal = document.getElementById('incompleteRegModal');
      if (modal) modal.classList.remove('active');
    }

    async function handleLoginSubmit() {
      const phoneInput = document.getElementById('loginPhoneInput');
      const phone = phoneInput ? phoneInput.value.trim() : '';
      const alertBox = document.getElementById('loginAlertBox');
      if (alertBox) alertBox.style.display = 'none';

      if (!otpSent) {
        // Step 1: Send OTP
        try {
          const res = await fetch('/api/v1/auth/otp/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: phone })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.detail || data.title || 'Failed to send OTP');
          }
          otpSent = true;
          const otpGroup = document.getElementById('loginOtpGroup');
          if (otpGroup) otpGroup.style.display = 'block';
          const btnAction = document.getElementById('btnLoginAction');
          if (btnAction) btnAction.textContent = 'Verify OTP & Continue →';
          if (alertBox) {
            alertBox.style.display = 'block';
            alertBox.style.background = '#ECFDF5';
            alertBox.style.color = '#065F46';
            alertBox.textContent = data.previewOtp
              ? ('✔ OTP code sent! Use preview code ' + data.previewOtp + ' to verify.')
              : '✔ OTP code sent to your mobile number.';
          }
        } catch (e) {
          if (alertBox) {
            alertBox.style.display = 'block';
            alertBox.style.background = '#FEF2F2';
            alertBox.style.color = '#991B1B';
            alertBox.textContent = 'Error: ' + e.message;
          }
        }
      } else {
        // Step 2: Verify OTP
        const otpInput = document.getElementById('loginOtpInput');
        const otp = otpInput ? otpInput.value.trim() : '123456';
        try {
          const res = await fetch('/api/v1/auth/otp/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: phone, otp })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.detail || data.title || 'Invalid OTP');
          }

          currentToken = data.accessToken;
          otpSent = false;
          localStorage.setItem('buddy_token', currentToken);
          localStorage.setItem('buddy_phone', phone);

          const isRegistered = Boolean(data.user && data.user.isOnboardingCompleted);
          currentUser = {
            id: data.user.id,
            phone: phone,
            name: (data.user && data.user.name) || '',
            avatar: '',
            isOnboardingCompleted: isRegistered
          };
          try {
            localStorage.setItem('buddy_user', JSON.stringify(currentUser));
          } catch (e) {}

          await loadUserProfile();
          updateHeaderUser(currentUser);
          connectChatSocket();
          await loadFeed();
          await loadConversations();
          loadBlockedUsers().catch(() => {});

          const effectiveRegistered = Boolean(currentUser && currentUser.isOnboardingCompleted);
          if (!effectiveRegistered && !isRegistrationWizardDismissed(currentUser)) {
            await startNewRegistration();
          } else {
            navigateTab('discover');
          }
        } catch (e) {
          if (alertBox) {
            alertBox.style.display = 'block';
            alertBox.style.background = '#FEF2F2';
            alertBox.style.color = '#991B1B';
            alertBox.textContent = 'Verification error: ' + e.message;
          }
        }
      }
    }

    async function quickLoginPersona(key) {
      const p = PERSONAS[key];
      if (!p) return;
      await loginAsPersona(p);
      navigateTab('discover');
    }

    async function loginAsPersona(p) {
      currentUser = { ...p };

      // Authenticate with server
      await fetch('/api/v1/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: p.phone })
      });
      const res = await fetch('/api/v1/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: p.phone, otp: '123456' })
      });
      const data = await res.json();
      currentToken = data.accessToken;
      localStorage.setItem('buddy_token', currentToken);
      localStorage.setItem('buddy_phone', p.phone);

      const isRegistered = data.user ? data.user.isOnboardingCompleted : p.isOnboardingCompleted;
      currentUser.id = data.user ? data.user.id : p.id;
      currentUser.isOnboardingCompleted = isRegistered;

      await loadUserProfile();
      updateHeaderUser(currentUser);
      connectChatSocket();
      await loadFeed();
      await loadConversations();
      loadBlockedUsers().catch(() => {});
    }

    const WIZARD_DISMISSED_STORAGE_KEY = 'buddy_wizard_dismissed_map';

    function getWizardDismissedMap() {
      try {
        const raw = localStorage.getItem(WIZARD_DISMISSED_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object') ? parsed : {};
      } catch (e) {
        return {};
      }
    }

    function saveWizardDismissedLocally(userObj) {
      try {
        const map = getWizardDismissedMap();
        const u = userObj || currentUser;
        if (u && u.id) map['id:' + u.id] = true;
        const phone = (u && u.phone) || localStorage.getItem('buddy_phone');
        if (phone) map['phone:' + phone] = true;
        localStorage.setItem(WIZARD_DISMISSED_STORAGE_KEY, JSON.stringify(map));
      } catch (e) {}
    }

    function isRegistrationWizardDismissed(userObj) {
      const u = userObj || currentUser;
      if (!u) return false;
      if (u.profile && u.profile.registrationWizardDismissed === true) {
        return true;
      }
      if (u.registrationWizardDismissed === true) {
        return true;
      }
      const map = getWizardDismissedMap();
      if (u.id && map['id:' + u.id] === true) return true;
      let phone = u.phone;
      if (!phone) {
        try { phone = localStorage.getItem('buddy_phone'); } catch (e) {}
      }
      if (phone && map['phone:' + phone] === true) return true;
      return false;
    }

    async function handleLogout() {
      const logoutBtn = document.getElementById('profileLogoutBtn');
      const deleteBtn = document.getElementById('profileDeleteBtn');
      if (logoutBtn) logoutBtn.disabled = true;
      if (deleteBtn) deleteBtn.disabled = true;
      try {
        try {
          if (currentToken) {
            await fetch('/api/v1/auth/logout', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Authorization': 'Bearer ' + currentToken }
            });
          }
        } catch (e) {}
        currentToken = null;
        currentUser = null;
        currentLifestyle = null;
        currentRoom = null;
        disconnectChatSocket();
        profModalityGateError = '';
        pendingInterestCandidate = null;
        otpSent = false;
        localStorage.removeItem('buddy_token');
        localStorage.removeItem('buddy_phone');
        localStorage.removeItem('buddy_user');
        document.body.classList.remove('onboarding-mode');
        updateHeaderUser(null);
        await loadFeed();
        navigateTab('profile');
      } finally {
        if (logoutBtn) logoutBtn.disabled = false;
        if (deleteBtn) deleteBtn.disabled = false;
      }
    }

    async function tryRefreshAccessToken() {
      try {
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (data && data.accessToken) {
          currentToken = data.accessToken;
          try { localStorage.setItem('buddy_token', currentToken); } catch (e) {}
          return true;
        }
      } catch (e) {}
      return false;
    }

    async function loadUserProfile() {
      if (!currentToken) return;
      profModalityGateError = '';
      try {
        let res = await fetch('/api/v1/profiles/me', {
          credentials: 'same-origin',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (res.status === 401 || res.status === 403) {
          const refreshed = await tryRefreshAccessToken();
          if (refreshed) {
            res = await fetch('/api/v1/profiles/me', {
              credentials: 'same-origin',
              headers: { 'Authorization': 'Bearer ' + currentToken }
            });
          }
        }
        if (res.ok) {
          const prof = await res.json();
          const savedAvatar = (prof.photos && prof.photos[0] && prof.photos[0].photoUrl) ? prof.photos[0].photoUrl : (prof.avatarUrl || '');
          currentUser = {
            id: prof.userId,
            phone: localStorage.getItem('buddy_phone') || (currentUser ? currentUser.phone : '+919876543210'),
            name: prof.displayName,
            avatar: savedAvatar,
            work: prof.occupation,
            modality: prof.modality,
            isOnboardingCompleted: prof.isOnboardingCompleted,
            registrationWizardDismissed: Boolean(prof.registrationWizardDismissed),
            profile: prof
          };
          if (prof.registrationWizardDismissed) {
            saveWizardDismissedLocally(currentUser);
          }
          try {
            localStorage.setItem('buddy_user', JSON.stringify({
              id: currentUser.id,
              phone: currentUser.phone,
              name: currentUser.name,
              avatar: currentUser.avatar,
              isOnboardingCompleted: currentUser.isOnboardingCompleted,
              registrationWizardDismissed: currentUser.registrationWizardDismissed
            }));
          } catch (e) {}
          updateHeaderUser(currentUser);
        } else if (res.status === 401 || res.status === 403) {
          currentToken = null;
          currentUser = null;
          localStorage.removeItem('buddy_token');
          localStorage.removeItem('buddy_phone');
          localStorage.removeItem('buddy_user');
          return;
        } else if (res.status === 404) {
          if (!currentUser) {
            try {
              const rawSavedUser = localStorage.getItem('buddy_user');
              if (rawSavedUser) {
                const parsed = JSON.parse(rawSavedUser);
                if (parsed && parsed.id) {
                  currentUser = parsed;
                }
              }
            } catch (e) {}
            if (!currentUser) {
              const savedPhone = localStorage.getItem('buddy_phone');
              if (savedPhone) {
                currentUser = {
                  id: null,
                  phone: savedPhone,
                  name: '',
                  avatar: '',
                  modality: '',
                  isOnboardingCompleted: false
                };
              }
            }
          } else if (!currentUser.profile) {
            currentUser.avatar = '';
            currentUser.modality = '';
          }
          if (currentUser) {
            updateHeaderUser(currentUser);
          }
        }
      } catch (e) {
        // Keep stored session during transient rebuild/network errors; restore cached summary if present
        if (!currentUser) {
          try {
            const rawSavedUser = localStorage.getItem('buddy_user');
            if (rawSavedUser) {
              const parsed = JSON.parse(rawSavedUser);
              if (parsed && parsed.id) currentUser = parsed;
            }
          } catch (err) {}
        }
      }

      try {
        const lRes = await fetch('/api/v1/lifestyle/me', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (lRes.ok) {
          currentLifestyle = await lRes.json();
        }
      } catch (e) {}

      try {
        const rRes = await fetch('/api/v1/profiles/me/room', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (rRes.ok) {
          const rData = await rRes.json();
          currentRoom = rData.room || null;
        } else {
          currentRoom = null;
        }
      } catch (e) {
        currentRoom = null;
      }
    }

    function isLocalProfilePhotoPath(url) {
      if (typeof url !== 'string') return false;
      const trimmed = url.trim();
      return trimmed.startsWith('/uploads/') || trimmed.startsWith('data:image/');
    }

    function getAvatarInitials(name) {
      if (typeof name !== 'string') return '';
      const parts = name.trim().split(/\\s+/).filter(Boolean);
      if (parts.length === 0) return '';
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    function getDefaultAvatarSvgHtml(sizePx) {
      const sz = sizePx || 28;
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>' +
        '<circle cx="12" cy="7" r="4"/>' +
      '</svg>';
    }

    function renderAvatarFallbackHtml(name, cls, elId, iconSize) {
      const initials = getAvatarInitials(name);
      const inner = initials ? escapeHtml(initials) : getDefaultAvatarSvgHtml(iconSize || 28);
      return '<span id="' + elId + '" class="' + cls + '" role="img" aria-label="' + escapeHtml(name || 'Profile avatar') + '">' +
        inner +
      '</span>';
    }

    function renderProfileAvatarMediaHtml(url, name, elId) {
      if (isLocalProfilePhotoPath(url)) {
        return '<img id="' + elId + '" class="profile-header-avatar" src="' + escapeHtml(url) + '" alt="' + escapeHtml(name || 'Profile photo') + '" onerror="handleProfileAvatarImgError(this, &apos;' + escapeHtml(name || '') + '&apos;)">';
      }
      return renderAvatarFallbackHtml(name, 'profile-header-avatar profile-avatar-fallback', elId, 28);
    }

    function handleProfileAvatarImgError(imgEl, name) {
      if (!imgEl || !imgEl.parentElement) return;
      imgEl.parentElement.innerHTML = renderAvatarFallbackHtml(
        name || '',
        'profile-header-avatar profile-avatar-fallback',
        imgEl.id || 'myProfAvatar',
        28
      );
    }

    function updateHeaderUser(u) {
      const badge = document.getElementById('headerProfileBadge');
      const incompletePill = document.getElementById('headerIncompletePill');
      const brandLocEl = document.getElementById('headerBrandLocation');

      if (brandLocEl) {
        const uLoc = u && u.profile && u.profile.location;
        if (u && currentToken && uLoc && (uLoc.displayName || uLoc.area || uLoc.city)) {
          brandLocEl.textContent = '📍 ' + (uLoc.displayName || [uLoc.area, uLoc.city].filter(Boolean).join(', '));
        } else {
          brandLocEl.textContent = '📍 Across India';
        }
      }

      if (!u || !currentToken) {
        if (badge) badge.style.display = 'none';
      } else {
        if (badge) badge.style.display = 'inline-flex';
        const avatarSlot = document.getElementById('headerAvatarSlot');
        const avatarUrl = u.avatar || '';
        const uName = u.name || (u.profile && u.profile.displayName) || '';
        if (avatarSlot) {
          if (isLocalProfilePhotoPath(avatarUrl)) {
            avatarSlot.innerHTML = '<img id="headerUserAvatar" src="' + escapeHtml(avatarUrl) + '" alt="' + escapeHtml(uName || 'Avatar') + '">';
          } else {
            avatarSlot.innerHTML = renderAvatarFallbackHtml(uName, 'header-avatar-fallback', 'headerUserAvatar', 14);
          }
        } else {
          const avatarEl = document.getElementById('headerUserAvatar');
          if (avatarEl) {
            if (isLocalProfilePhotoPath(avatarUrl)) avatarEl.src = avatarUrl;
            else avatarEl.removeAttribute('src');
          }
        }
        const nameEl = document.getElementById('headerUserName');
        if (nameEl) nameEl.textContent = (uName ? uName.split(' ')[0] : 'Profile');
        if (incompletePill) {
          incompletePill.style.display = (!u.isOnboardingCompleted) ? 'inline-block' : 'none';
        }
      }
    }

    function openDeleteProfileConfirm() {
      const modal = document.getElementById('deleteProfileModal');
      if (modal) modal.classList.add('active');
    }

    function closeDeleteProfileConfirm() {
      const modal = document.getElementById('deleteProfileModal');
      if (modal) modal.classList.remove('active');
    }

    async function confirmDeleteProfile() {
      closeDeleteProfileConfirm();
      const deleteBtn = document.getElementById('profileDeleteBtn');
      if (deleteBtn) deleteBtn.disabled = true;
      await handleLogout();
      showToast('Profile deleted');
    }

    // =========================================================================
    // FULL-SCREEN SELECTION PAGE ENGINE & PREFERENCES (Item 2 & Item 3)
    // =========================================================================
    let activeSelectionFieldKey = null;
    let currentMultiSelections = new Set();
    var currentPreferences = {
      preferredGender: 'ANY',
      modalities: [],
      maxBudget: 9500,
      maxDistanceKm: null,
      maxAgeGap: null,
      smokingHabits: [],
      dietaryTypes: [],
      sleepPatterns: [],
      cleanlinessLevels: [],
      householdVibes: []
    };

    const PARAM_METADATA = {
      gender: {
        label: 'Gender',
        icon: 'user',
        options: {
          MALE: { value: 'Male', shortDescription: 'Identifies as male' },
          FEMALE: { value: 'Female', shortDescription: 'Identifies as female' },
          NON_BINARY: { value: 'Non-Binary', shortDescription: 'Identifies as non-binary or gender non-conforming' }
        }
      },
      preferredGender: {
        label: 'Preferred gender',
        icon: 'users',
        options: {
          ANY: { value: 'Any Gender', questionnaireLabel: 'Any Gender Welcome', shortDescription: 'Open to living with flatmates of any gender' },
          MALE: { value: 'Male Only', shortDescription: 'Prefers living with male flatmates only' },
          FEMALE: { value: 'Female Only', shortDescription: 'Prefers living with female flatmates only' }
        }
      },
      moveInFlexibility: {
        label: 'Move-in',
        icon: 'calendar',
        options: {
          WITHIN_15_DAYS: { value: 'Immediate (15 Days)', questionnaireLabel: 'Immediate (Within 15 Days)', shortDescription: 'Ready to move in within the next 15 days' },
          WITHIN_1_MONTH: { value: 'Within 1 Month', shortDescription: 'Targeting move-in within the next 30 days' },
          ONE_MONTH: { value: 'Within 1 Month', shortDescription: 'Targeting move-in within the next 30 days' },
          TWO_MONTHS: { value: 'Within 2 Months', shortDescription: 'Planning ahead for move-in within 60 days' },
          FLEXIBLE: { value: 'Flexible', questionnaireLabel: 'Flexible Timeline', shortDescription: 'Flexible move-in date until finding the right flatmate' }
        }
      },
      sleep: {
        label: 'Sleep',
        icon: 'sleep',
        options: {
          EARLY_BIRD: { value: 'Early Bird', shortDescription: 'Sleep by 10:30 PM, awake by 6:30 AM' },
          NIGHT_OWL: { value: 'Night Owl', shortDescription: 'Sleep 1:00 AM+, awake 9:00 AM+' },
          FLEXIBLE: { value: 'Flexible Routine', shortDescription: 'Adapts to work shifts and weekend schedules' }
        }
      },
      cleanliness: {
        label: 'Cleanliness',
        icon: 'clean',
        options: {
          METICULOUS: { value: 'Meticulous', shortDescription: 'Dishes washed immediately, spotless common spaces' },
          MODERATE: { value: 'Moderate', shortDescription: 'Cleaned daily, tidy by end of day' },
          RELAXED: { value: 'Relaxed', shortDescription: 'Casual living, scheduled weekly cleanings' }
        }
      },
      food: {
        label: 'Food',
        icon: 'food',
        options: {
          NON_VEGETARIAN: { value: 'Non-Vegetarian', shortDescription: 'Comfortable with all food types cooked at home' },
          STRICT_VEGETARIAN: { value: 'Strict Vegetarian', shortDescription: 'Requires a pure veg-only kitchen environment' },
          EGGETARIAN: { value: 'Eggetarian', shortDescription: 'Vegetarian diet with eggs allowed in kitchen' },
          HALAL_ONLY: { value: 'Halal Food Only', shortDescription: 'Halal food preparation guidelines observed' }
        }
      },
      smoking: {
        label: 'Smoking',
        icon: 'smoke',
        options: {
          NON_SMOKER_STRICT: { value: 'Strict Non-Smoker', shortDescription: 'Zero smoking permitted inside flat or on balcony' },
          BALCONY_ONLY: { value: 'Balcony Only', shortDescription: 'Smoking permitted outside on open balcony only' },
          SMOKER: { value: 'Smoker Friendly', shortDescription: 'Comfortable sharing with casual smokers' }
        }
      },
      drinking: {
        label: 'Drinking',
        icon: 'drink',
        options: {
          DONT_DRINK: { value: "Don't drink", shortDescription: 'Zero alcohol consumption' },
          TEETOTALER: { value: "Don't drink", shortDescription: 'Zero alcohol consumption' },
          RARELY: { value: 'Rarely', shortDescription: 'On very special occasions only' },
          SOCIALLY: { value: 'Socially', shortDescription: 'Social outings and weekend gatherings' },
          SOCIAL_DRINKER: { value: 'Socially', shortDescription: 'Social outings and weekend gatherings' },
          REGULARLY: { value: 'Regularly', shortDescription: 'Casual drinks on most weeks' },
          REGULAR: { value: 'Regularly', shortDescription: 'Casual drinks on most weeks' },
          CUTTING_DOWN: { value: 'Trying to cut down', shortDescription: 'Actively reducing alcohol intake' },
          PREFER_NOT_TO_SAY: { value: 'Prefer not to say', shortDescription: 'Prefers not to specify drinking habits' }
        }
      },
      vibe: {
        label: 'Vibe',
        icon: 'vibe',
        options: {
          QUIET_SANCTUARY: { value: 'Quiet Sanctuary', shortDescription: 'Restful, peaceful retreat with minimal noise' },
          BALANCED_CASUAL: { value: 'Balanced & Casual', shortDescription: 'Quiet workdays, friendly weekend downtime' },
          SOCIALLY_ACTIVE: { value: 'Socially Active', shortDescription: 'Loves hosting friends, casual dinners and weekend gatherings' }
        }
      },
      visitors: {
        label: 'Visitors',
        icon: 'visitors',
        options: {
          NO_GUESTS: { value: 'Rarely or Never', shortDescription: 'No outside overnight visitors' },
          OCCASIONAL_FRIENDS: { value: 'Weekends Only', shortDescription: 'Advance notice preferred, occasional friends over' },
          FREQUENT_GUESTS: { value: 'Regular Guests', shortDescription: 'Friends and visitors welcome anytime' }
        }
      },
      bills: {
        label: 'Bills',
        icon: 'bills',
        options: {
          SPLIT_EVERYTHING: { value: 'Split everything', shortDescription: 'Prefers to share and split costs equally' },
          SPLIT_FAIRLY: { value: 'Split fairly', shortDescription: 'Happy to split based on who ate or used what' },
          TAKE_TURNS: { value: 'Take turns', shortDescription: 'Alternates who pays without tracking every small expense' },
          PAY_FOR_MYSELF: { value: 'Pay for myself', shortDescription: 'Prefers buying and covering only personal expenses' },
          FLEXIBLE: { value: 'Flexible', shortDescription: 'Open to whatever bill arrangement fits the home' },
          PREFER_NOT_TO_SAY: { value: 'Prefer not to say', shortDescription: 'Prefers not to specify bill splitting preference' }
        }
      },
      sharing: {
        label: 'Sharing and splitting',
        icon: 'sharing',
        options: {
          SHARE_FREELY: { value: 'Share freely', shortDescription: 'Sharing is fine without needing to split the cost' },
          SHARE_AND_SPLIT: { value: 'Share and split', shortDescription: 'Sharing is fine, with costs split fairly' },
          SHARE_SOME: { value: 'Share some', shortDescription: 'Shares utensils and staples, keeps personal food separate' },
          KEEP_SEPARATE: { value: 'Keep separate', shortDescription: 'Prefers keeping personal items and supplies separate' },
          PREFER_NOT_TO_SAY: { value: 'Prefer not to say', shortDescription: 'Prefers not to specify item sharing preference' }
        }
      },
      workMode: {
        label: 'Work mode',
        icon: 'work',
        options: {
          OFFICE_DAILY: { value: 'Office daily', shortDescription: 'Works from the office on most weekdays' },
          HYBRID: { value: 'Hybrid', shortDescription: 'Splits week between home desk and office' },
          '100_PERCENT_REMOTE': { value: 'Fully remote', shortDescription: 'Works from home full-time' }
        }
      },
      occupation: { label: 'Occupation', icon: 'briefcase', defaultDescription: 'Current profession or job role' },
      collegeOrCompany: { label: 'Education / Company', icon: 'edu', defaultDescription: 'Workplace or college affiliation' },
      education: { label: 'Education', icon: 'edu', defaultDescription: 'Academic background or degree' },
      pronouns: { label: 'Pronouns', icon: 'user', defaultDescription: 'Preferred personal pronouns' },
      height: { label: 'Height', icon: 'ruler', defaultDescription: 'Listed height on profile' },
      kids: { label: 'Kids', icon: 'users', defaultDescription: 'Family and children preference' },
      politics: { label: 'Politics', icon: 'globe', defaultDescription: 'Political outlook listed on profile' },
      zodiac: { label: 'Zodiac', icon: 'sparkle', defaultDescription: 'Astrological sign listed on profile' },
      religion: { label: 'Religion', icon: 'heart', defaultDescription: 'Religious or spiritual affiliation' },
      languages: { label: 'Languages', icon: 'language', defaultDescription: 'Languages spoken comfortably' },
      budget: { label: 'Budget', icon: 'wallet', defaultDescription: 'Monthly rent budget per person' },
      location: { label: 'Location', icon: 'pin', defaultDescription: 'Area, city, and approximate distance from you' },
      roomPetsAllowed: {
        label: 'Pets allowed',
        icon: 'dog',
        options: {
          YES: { value: 'Pets allowed', questionnaireLabel: 'Yes', shortDescription: 'Pets are allowed on the property' },
          NO: { value: 'No pets', questionnaireLabel: 'No', muted: true, shortDescription: 'Pets are not allowed on the property' }
        }
      },
      roomSubstancePolicy: {
        label: 'Smoking / drinking',
        icon: 'smoke',
        options: {
          ALLOWED: { value: 'Smoking/drinking allowed', questionnaireLabel: 'Allowed', shortDescription: 'Smoking and drinking permitted inside the property' },
          NOT_ALLOWED: { value: 'No smoking/drinking', questionnaireLabel: 'Not allowed', muted: true, shortDescription: 'Smoking and drinking prohibited inside the property' }
        }
      },
      roomCookingAllowed: {
        label: 'Cooking allowed',
        icon: 'cook',
        options: {
          YES: { value: 'Cooking allowed', questionnaireLabel: 'Yes', shortDescription: 'Kitchen cooking is allowed for residents' },
          NO: { value: 'No cooking', questionnaireLabel: 'No', muted: true, shortDescription: 'Kitchen cooking is not allowed on the property' }
        }
      },
      roomVisitorsPolicy: {
        label: 'Visitors',
        icon: 'visitors',
        options: {
          YES: { value: 'Visitors allowed', questionnaireLabel: 'Yes', shortDescription: 'Guests and visitors are allowed anytime' },
          DAY_ONLY: { value: 'Daytime visitors only', questionnaireLabel: 'Day only', shortDescription: 'Daytime visitors allowed, no overnight stays' },
          NO: { value: 'No visitors', questionnaireLabel: 'No', muted: true, shortDescription: 'Outside visitors are not allowed on the property' }
        }
      }
    };

    function getParamOptionLabel(paramKey, rawVal, fallbackVal) {
      const meta = PARAM_METADATA[paramKey];
      const opt = (meta && meta.options && rawVal) ? meta.options[rawVal] : null;
      if (opt && opt.value) return opt.value;
      if (rawVal) return rawVal;
      return fallbackVal !== undefined ? fallbackVal : '';
    }

    function toSelectionOptions(paramKey, orderedValues) {
      const meta = PARAM_METADATA[paramKey];
      if (!meta || !meta.options) return [];
      const keys = Array.isArray(orderedValues) ? orderedValues : Object.keys(meta.options);
      return keys.map(k => {
        const opt = meta.options[k] || {};
        return {
          value: k,
          label: opt.questionnaireLabel || opt.value || k,
          desc: opt.shortDescription || ''
        };
      });
    }

    function getGenderDisplayLabel(val) {
      return getParamOptionLabel('gender', val, 'Add');
    }

    function getModalityDisplayLabel(val) {
      if (val === 'MODALITY_1') return 'I have a room';
      if (val === 'MODALITY_2') return 'Seeking Room in Flat';
      if (val === 'MODALITY_3') return 'Has Flat, Relocating';
      if (val === 'MODALITY_4') return 'Team-Up First';
      return val || 'Add';
    }

    function getGenderPrefDisplayLabel(val) {
      return getParamOptionLabel('preferredGender', val, 'Any Gender');
    }

    function getFlexibilityDisplayLabel(val) {
      return getParamOptionLabel('moveInFlexibility', val, 'Within 1 Month');
    }

    function getSleepDisplayLabel(val) {
      return getParamOptionLabel('sleep', val, 'Add');
    }

    function getCleanDisplayLabel(val) {
      return getParamOptionLabel('cleanliness', val, 'Add');
    }

    function getDietDisplayLabel(val) {
      return getParamOptionLabel('food', val, 'Add');
    }

    function getSmokeDisplayLabel(val) {
      return getParamOptionLabel('smoking', val, 'Add');
    }

    function getVibeDisplayLabel(val) {
      return getParamOptionLabel('vibe', val, 'Add');
    }

    function getGuestDisplayLabel(val) {
      return getParamOptionLabel('visitors', val, 'Add');
    }

    function getTrustTypeDisplayLabel(val) {
      if (val === 'CORPORATE') return 'Corporate IT Professional';
      if (val === 'ACADEMIC') return 'College / University Student';
      return val || 'Corporate IT Professional';
    }

    let profModalityGateError = '';

    function renderModalityGateHtml() {
      const prof = (currentUser && currentUser.profile) ? currentUser.profile : (currentUser || {});
      const isRoomLiveNow = isRoomLive(currentRoom);
      if (profModalityGateError) {
        return '<div id="profModalityGateBanner" class="modality-gate-banner" role="alert">' +
          '<span>' + escapeHtml(profModalityGateError) + '</span>' +
          '<div class="modality-gate-actions">' +
            '<a href="/profile/room" id="profModalityAddRoomLink" class="modality-gate-link" onclick="event.preventDefault(); navigateTab(&apos;room&apos;)">Go to Add room →</a>' +
          '</div>' +
        '</div>';
      }
      if (prof.modality === 'MODALITY_1' && !isRoomLiveNow) {
        return '<div id="profModalityGateBanner" class="modality-gate-banner" role="alert">' +
          '<span>Your living modality is &ldquo;I have a room&rdquo;, but your room is not live yet. Complete your room details or change your living modality.</span>' +
          '<div class="modality-gate-actions">' +
            '<a href="/profile/room" id="profModalityFixRoomLink" class="modality-gate-link" onclick="event.preventDefault(); navigateTab(&apos;room&apos;)">Fix room details →</a>' +
            '<button type="button" id="profModalityChangeLink" class="modality-gate-link" onclick="openSelectionPage(&apos;profModality&apos;)">Change living modality</button>' +
          '</div>' +
        '</div>';
      }
      return '';
    }

    function syncModalityGateUiInPlace() {
      if (isRoomLive(currentRoom)) {
        profModalityGateError = '';
      }
      const slot = document.getElementById('profModalityGateContainer');
      if (slot) slot.innerHTML = renderModalityGateHtml();
    }

    const SELECTION_FIELDS = {
      profGender: {
        id: 'profGender',
        type: 'single',
        category: 'Basic',
        shortLabel: 'Gender',
        fullLabel: 'Gender',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/></svg>',
        question: 'What is your gender?',
        helper: 'Your gender identity for profile discovery',
        options: toSelectionOptions('gender', ['MALE', 'FEMALE', 'NON_BINARY']),
        onSave: async (val) => {
          const el = document.getElementById('profBasicsGender');
          if (el) el.value = val;
          if (currentUser && currentUser.profile) currentUser.profile.gender = val;
          await saveProfileBasics();
          refreshInterestMissingHighlightsInPlace();
        }
      },
      profModality: {
        id: 'profModality',
        type: 'single',
        category: 'Housing Criteria',
        shortLabel: 'Living Modality',
        fullLabel: 'Living Modality',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
        question: 'What is your housing arrangement?',
        helper: 'Specify whether you have a room, need one, or want to team up',
        options: [
          { value: 'MODALITY_1', label: 'I have a room', desc: 'I have a flat/room and am offering it to a new flatmate' },
          { value: 'MODALITY_2', label: 'Seeking Room in Flat', desc: 'I am looking to move into an existing shared flat' },
          { value: 'MODALITY_3', label: 'Has Flat, Relocating', desc: 'I currently have a flat and want to relocate with a peer' },
          { value: 'MODALITY_4', label: 'Team-Up First', desc: 'Find a compatible flatmate first to search flats together' }
        ],
        onSave: async (val) => {
          if (val === 'MODALITY_1' && !isRoomLive(currentRoom)) {
            profModalityGateError = 'Add your room first.';
            syncModalityGateUiInPlace();
            showToast('Add your room first.');
            return false;
          }
          profModalityGateError = '';
          const el = document.getElementById('profHousingModality');
          if (el) el.value = val;
          if (currentUser) {
            currentUser.modality = val;
            selectedModality = val;
            if (currentUser.profile) currentUser.profile.modality = val;
          }
          await saveProfileHousing();
          syncModalityGateUiInPlace();
          return true;
        }
      },
      profHousingPrefGender: {
        id: 'profHousingPrefGender',
        type: 'single',
        category: 'Housing Criteria',
        shortLabel: 'Preferred Gender',
        fullLabel: 'Preferred Gender',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/></svg>',
        question: 'Preferred gender for flatmates?',
        helper: 'Who are you comfortable sharing living space with?',
        options: toSelectionOptions('preferredGender', ['ANY', 'MALE', 'FEMALE']),
        onSave: async (val) => {
          const el = document.getElementById('profHousingPrefGender');
          if (el) el.value = val;
          if (currentUser && currentUser.profile) currentUser.profile.preferredGender = val;
          currentPreferences.preferredGender = val;
          await saveProfileHousing();
          await savePreferenceField('preferredGender', val);
        }
      },
      profFlexibility: {
        id: 'profFlexibility',
        type: 'single',
        category: 'Housing Criteria',
        shortLabel: 'Move-in Flexibility',
        fullLabel: 'Move-in Flexibility',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        question: 'When are you planning to move in?',
        helper: 'Your estimated move-in date or timeline',
        options: toSelectionOptions('moveInFlexibility', ['WITHIN_15_DAYS', 'WITHIN_1_MONTH', 'TWO_MONTHS', 'FLEXIBLE']),
        onSave: async (val) => {
          const el = document.getElementById('profHousingFlexibility');
          if (el) el.value = val;
          if (currentUser && currentUser.profile) currentUser.profile.moveInFlexibility = val;
          await saveProfileHousing();
        }
      },
      profSleep: {
        id: 'profSleep',
        type: 'single',
        category: 'Lifestyle',
        shortLabel: 'Sleep',
        fullLabel: 'Sleep',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
        question: 'What is your sleep rhythm?',
        helper: 'Your daily sleeping schedule and chronotype',
        options: toSelectionOptions('sleep', ['EARLY_BIRD', 'NIGHT_OWL', 'FLEXIBLE']),
        onSave: async (val) => {
          const el = document.getElementById('profLifeSleep');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.sleep) currentLifestyle.sleep = {};
          currentLifestyle.sleep.sleepPattern = val;
          await saveProfileLifestyle();
        }
      },
      profClean: {
        id: 'profClean',
        type: 'single',
        category: 'Lifestyle',
        shortLabel: 'Cleanliness Level',
        fullLabel: 'Cleanliness Level',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
        question: 'How clean do you keep your living space?',
        helper: 'Hygiene and cleanliness habits for common areas',
        options: toSelectionOptions('cleanliness', ['METICULOUS', 'MODERATE', 'RELAXED']),
        onSave: async (val) => {
          const el = document.getElementById('profLifeClean');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.cleanliness) currentLifestyle.cleanliness = {};
          currentLifestyle.cleanliness.cleanlinessLevel = val;
          await saveProfileLifestyle();
        }
      },
      profDiet: {
        id: 'profDiet',
        type: 'single',
        category: 'Lifestyle',
        shortLabel: 'Food',
        fullLabel: 'Food & Dietary Habits',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>',
        question: 'What are your food & dietary habits?',
        helper: 'Your personal diet and kitchen cooking practice',
        options: toSelectionOptions('food', ['NON_VEGETARIAN', 'STRICT_VEGETARIAN', 'EGGETARIAN', 'HALAL_ONLY']),
        onSave: async (val) => {
          const el = document.getElementById('profLifeDiet');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.dietary) currentLifestyle.dietary = {};
          currentLifestyle.dietary.dietType = val;
          await saveProfileLifestyle();
        }
      },
      profSmoke: {
        id: 'profSmoke',
        type: 'single',
        category: 'Lifestyle',
        shortLabel: 'Smoking',
        fullLabel: 'Smoking & Substances',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="12" x2="16" y2="12"/><line x1="2" y1="16" x2="16" y2="16"/><circle cx="19" cy="14" r="2"/></svg>',
        question: 'Do you smoke?',
        helper: 'Your personal smoking practice',
        options: toSelectionOptions('smoking', ['NON_SMOKER_STRICT', 'BALCONY_ONLY', 'SMOKER']),
        onSave: async (val) => {
          const el = document.getElementById('profLifeSmoke');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.substances) currentLifestyle.substances = {};
          currentLifestyle.substances.smokingHabit = val;
          await saveProfileLifestyle();
        }
      },
      profAlcohol: {
        id: 'profAlcohol',
        type: 'single',
        category: 'Lifestyle',
        shortLabel: 'Alcohol',
        fullLabel: 'Alcohol Habit',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h8"/><path d="M12 11v11"/><path d="m19 3-4 8H9L5 3z"/></svg>',
        question: 'Do you drink alcohol?',
        helper: 'Your personal alcohol drinking habit',
        options: toSelectionOptions('drinking', ['DONT_DRINK', 'RARELY', 'SOCIALLY', 'REGULARLY', 'CUTTING_DOWN', 'PREFER_NOT_TO_SAY']),
        onSave: async (val) => {
          const el = document.getElementById('profLifeAlcohol');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.substances) currentLifestyle.substances = {};
          currentLifestyle.substances.alcoholHabit = val;
          await saveProfileLifestyle();
        }
      },
      profHostVibe: {
        id: 'profHostVibe',
        type: 'single',
        category: 'Household Vibe',
        shortLabel: 'Vibe',
        fullLabel: 'Household Atmosphere',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Z"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
        question: 'What is your household atmosphere?',
        helper: 'Your home atmosphere preference',
        options: toSelectionOptions('vibe', ['QUIET_SANCTUARY', 'BALANCED_CASUAL', 'SOCIALLY_ACTIVE']),
        onSave: async (val) => {
          const el = document.getElementById('profHostVibe');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.household) currentLifestyle.household = {};
          currentLifestyle.household.householdVibe = val;
          await saveProfileHosting();
        }
      },
      profHostGuest: {
        id: 'profHostGuest',
        type: 'single',
        category: 'Household Vibe',
        shortLabel: 'Guests',
        fullLabel: 'Guest & Visitor Frequency',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        question: 'What is your guest and visitor frequency?',
        helper: 'How often do you host friends or visitors?',
        options: toSelectionOptions('visitors', ['NO_GUESTS', 'OCCASIONAL_FRIENDS', 'FREQUENT_GUESTS']),
        onSave: async (val) => {
          const el = document.getElementById('profHostGuest');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.social) currentLifestyle.social = {};
          currentLifestyle.social.guestFrequency = val;
          await saveProfileHosting();
        }
      },
      profHostBills: {
        id: 'profHostBills',
        type: 'single',
        category: 'Household Vibe',
        shortLabel: 'Bills',
        fullLabel: 'Bill Splitting',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
        question: 'How do you feel about splitting bills?',
        helper: 'Dining out, groceries, food and other expenses',
        options: toSelectionOptions('bills', ['SPLIT_EVERYTHING', 'SPLIT_FAIRLY', 'TAKE_TURNS', 'PAY_FOR_MYSELF', 'FLEXIBLE', 'PREFER_NOT_TO_SAY']),
        onSave: async (val) => {
          const el = document.getElementById('profHostBills');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.household) currentLifestyle.household = {};
          currentLifestyle.household.billsHabit = val;
          await saveProfileHosting();
        }
      },
      profHostSharing: {
        id: 'profHostSharing',
        type: 'single',
        category: 'Household Vibe',
        shortLabel: 'Sharing',
        fullLabel: 'Item Sharing',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
        question: 'How do you feel about sharing food and household items?',
        helper: 'Food items, kitchen utensils, ingredients, household supplies',
        options: toSelectionOptions('sharing', ['SHARE_FREELY', 'SHARE_AND_SPLIT', 'SHARE_SOME', 'KEEP_SEPARATE', 'PREFER_NOT_TO_SAY']),
        onSave: async (val) => {
          const el = document.getElementById('profHostSharing');
          if (el) el.value = val;
          if (!currentLifestyle) currentLifestyle = {};
          if (!currentLifestyle.household) currentLifestyle.household = {};
          currentLifestyle.household.sharingHabit = val;
          await saveProfileHosting();
        }
      },
      profTrustType: {
        id: 'profTrustType',
        type: 'single',
        category: 'Trust & Verification',
        shortLabel: 'Institution Type',
        fullLabel: 'Institution Type',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
        question: 'What is your institution affiliation?',
        helper: 'Official corporate or college domain verification',
        options: [
          { value: 'CORPORATE', label: 'Corporate IT Professional', desc: 'Technopark / Corporate company email' },
          { value: 'ACADEMIC', label: 'College / University Student', desc: 'CET, Barton Hill, Kerala University (.ac.in / .edu)' }
        ],
        onSave: async (val) => {
          const el = document.getElementById('profTrustType');
          if (el) el.value = val;
        }
      },

      // ROOM DETAILS SELECTIONS
      roomPropertyType: {
        id: 'roomPropertyType',
        type: 'single',
        category: 'Building',
        shortLabel: 'Property type',
        fullLabel: 'Property type',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9h1"/><path d="M9 13h1"/><path d="M9 17h1"/></svg>',
        question: 'What kind of property is it?',
        helper: 'Choose whether the place is a flat, apartment, or independent house',
        options: [
          { value: 'FLAT', label: 'Flat', desc: 'Unit inside a residential building' },
          { value: 'APARTMENT', label: 'Apartment', desc: 'Apartment complex with shared amenities' },
          { value: 'INDEPENDENT_HOUSE', label: 'Independent house', desc: 'Standalone house or villa' }
        ],
        onSave: async (val) => {
          const el = document.getElementById('roomPropertyType');
          if (el) el.value = val;
          await autoSaveRoomFields('room-sec-building', { propertyType: val });
        }
      },
      roomConfiguration: {
        id: 'roomConfiguration',
        type: 'single',
        category: 'Building',
        shortLabel: 'Configuration',
        fullLabel: 'Configuration',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
        question: 'What is the home configuration?',
        helper: 'Select the layout size of the unit',
        options: [
          { value: '1_RK', label: '1 RK', desc: 'Single room with kitchen' },
          { value: 'STUDIO', label: 'Studio', desc: 'Open studio layout' },
          { value: '1_BHK', label: '1 BHK', desc: '1 bedroom, hall, kitchen' },
          { value: '2_BHK', label: '2 BHK', desc: '2 bedrooms, hall, kitchen' },
          { value: '3_BHK', label: '3 BHK', desc: '3 bedrooms, hall, kitchen' },
          { value: '4_BHK_PLUS', label: '4 BHK+', desc: '4 or more bedrooms' }
        ],
        onSave: async (val) => {
          const el = document.getElementById('roomConfiguration');
          if (el) el.value = val;
          await autoSaveRoomFields('room-sec-building', { configuration: val });
        }
      },
      roomParking: {
        id: 'roomParking',
        type: 'single',
        category: 'Parking',
        shortLabel: 'Parking',
        fullLabel: 'Parking availability',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></svg>',
        question: 'What parking is available?',
        helper: 'Specify two-wheeler or car parking availability at the property',
        options: [
          { value: 'NONE', label: 'None', desc: 'No dedicated parking available' },
          { value: 'BIKE', label: 'Bike', desc: 'Two-wheeler parking available' },
          { value: 'CAR', label: 'Car', desc: 'Four-wheeler parking available' },
          { value: 'BOTH', label: 'Both', desc: 'Both bike and car parking available' }
        ],
        onSave: async (val) => {
          await autoSaveRoomFields('room-sec-parking', { parking: val });
        }
      },
      roomUtilityBilling: {
        id: 'roomUtilityBilling',
        type: 'single',
        category: 'Rent and terms',
        shortLabel: 'Electricity and water billing',
        fullLabel: 'Electricity and water billing',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
        question: 'How are electricity and water bills billed?',
        helper: 'Choose whether utilities are included in rent, shared, or billed separately',
        options: [
          { value: 'INCLUDED', label: 'Included', desc: 'Electricity and water included in monthly rent' },
          { value: 'SHARED', label: 'Shared', desc: 'Split equally among residents each month' },
          { value: 'SEPARATE', label: 'Separate', desc: 'Metered and billed per room / usage' }
        ],
        onSave: async (val) => {
          const el = document.getElementById('roomUtilityBilling');
          if (el) el.value = val;
          await autoSaveRoomFields('room-sec-rent-terms', { utilityBilling: val });
        }
      },
      roomPetsAllowed: {
        id: 'roomPetsAllowed',
        type: 'single',
        category: 'House rules',
        shortLabel: 'Pets allowed',
        fullLabel: 'Pets allowed',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>',
        question: 'Are pets allowed in the property?',
        helper: 'Building and landlord policy on keeping pets',
        options: toSelectionOptions('roomPetsAllowed', ['YES', 'NO']),
        onSave: async (val) => {
          await autoSaveRoomFields('room-sec-house-rules', { petsAllowed: val === 'YES' });
        }
      },
      roomVisitorsPolicy: {
        id: 'roomVisitorsPolicy',
        type: 'single',
        category: 'House rules',
        shortLabel: 'Visitors in the property',
        fullLabel: 'Visitors in the property',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        question: 'Are visitors allowed in the property?',
        helper: 'Property rule for guests and day visitors',
        options: toSelectionOptions('roomVisitorsPolicy', ['YES', 'DAY_ONLY', 'NO']),
        onSave: async (val) => {
          await autoSaveRoomFields('room-sec-house-rules', { visitorsPolicy: val });
        }
      },
      roomSubstancePolicy: {
        id: 'roomSubstancePolicy',
        type: 'single',
        category: 'House rules',
        shortLabel: 'Smoking or drinking inside property',
        fullLabel: 'Smoking or drinking inside property',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>',
        question: 'Is smoking or drinking permitted inside the property?',
        helper: 'Property policy regardless of personal lifestyle habits',
        options: toSelectionOptions('roomSubstancePolicy', ['ALLOWED', 'NOT_ALLOWED']),
        onSave: async (val) => {
          await autoSaveRoomFields('room-sec-house-rules', { substancePolicy: val });
        }
      },
      roomCookingAllowed: {
        id: 'roomCookingAllowed',
        type: 'single',
        category: 'House rules',
        shortLabel: 'Cooking allowed',
        fullLabel: 'Cooking allowed',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16"/><path d="M5 11v7a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/></svg>',
        question: 'Is cooking allowed in the kitchen?',
        helper: 'Kitchen usage access for residents',
        options: toSelectionOptions('roomCookingAllowed', ['YES', 'NO']),
        onSave: async (val) => {
          await autoSaveRoomFields('room-sec-house-rules', { cookingAllowed: val === 'YES' });
        }
      },

      // PREFERENCES
      prefGender: {
        id: 'prefGender',
        type: 'single',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/></svg>',
        question: 'Preferred flatmate gender?',
        helper: 'Only candidates matching this gender will be shown in your discovery feed',
        options: [
          { value: 'ANY', label: 'Any Gender Welcome', desc: 'No filter applied (excludes nobody)' },
          { value: 'MALE', label: 'Male Flatmates Only', desc: 'Strictly male flatmates' },
          { value: 'FEMALE', label: 'Female Flatmates Only', desc: 'Strictly female flatmates' }
        ],
        onSave: async (val) => {
          if (draftPreferences) {
            draftPreferences.preferredGender = val;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.preferredGender = val;
            await savePreferenceField('preferredGender', val);
          }
        }
      },
      prefModality: {
        id: 'prefModality',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
        question: 'Acceptable housing arrangements?',
        helper: 'Filter candidates by their accommodation status (leave empty for no filter)',
        options: [
          { value: 'MODALITY_1', label: 'Has Room Available', desc: 'Flatmate offers a room in their flat' },
          { value: 'MODALITY_2', label: 'Seeking Room in Flat', desc: 'Flatmate is looking to rent a room' },
          { value: 'MODALITY_3', label: 'Has Flat, Relocating', desc: 'Flatmate has a flat and wants to move together' },
          { value: 'MODALITY_4', label: 'Team-Up First', desc: 'Pair up first to hunt for a flat together' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.modalities = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.modalities = vals;
            await savePreferenceField('modalities', vals);
          }
        }
      },
      prefSmoke: {
        id: 'prefSmoke',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="12" x2="16" y2="12"/><line x1="2" y1="16" x2="16" y2="16"/><circle cx="19" cy="14" r="2"/></svg>',
        question: 'Acceptable smoking habits?',
        helper: 'Candidates with unselected habits will be filtered out (leave empty for no filter)',
        options: [
          { value: 'NON_SMOKER_STRICT', label: 'Strict Non-Smoker', desc: 'Zero smoking allowed' },
          { value: 'BALCONY_ONLY', label: 'Balcony Only', desc: 'Smoking outside on balcony only' },
          { value: 'SMOKER', label: 'Smoker Friendly', desc: 'Casual smoking accepted' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.smokingHabits = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.smokingHabits = vals;
            await savePreferenceField('smokingHabits', vals);
          }
        }
      },
      prefDiet: {
        id: 'prefDiet',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>',
        question: 'Acceptable dietary habits?',
        helper: 'Candidates with unselected diets will be filtered out (leave empty for no filter)',
        options: [
          { value: 'STRICT_VEGETARIAN', label: 'Strict Vegetarian', desc: 'Pure veg only' },
          { value: 'EGGETARIAN', label: 'Eggetarian', desc: 'Eggs allowed, no meat' },
          { value: 'NON_VEGETARIAN', label: 'Non-Vegetarian', desc: 'All food welcome' },
          { value: 'HALAL_ONLY', label: 'Halal Food Only', desc: 'Halal food preparation' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.dietaryTypes = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.dietaryTypes = vals;
            await savePreferenceField('dietaryTypes', vals);
          }
        }
      },
      prefSleep: {
        id: 'prefSleep',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
        question: 'Acceptable sleep schedules?',
        helper: 'Candidates with unselected schedules will be filtered out (leave empty for no filter)',
        options: [
          { value: 'EARLY_BIRD', label: 'Early Bird', desc: 'Early mornings, quiet nights' },
          { value: 'NIGHT_OWL', label: 'Night Owl', desc: 'Late nights, afternoon wake-up' },
          { value: 'FLEXIBLE', label: 'Flexible Routine', desc: 'Any schedule' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.sleepPatterns = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.sleepPatterns = vals;
            await savePreferenceField('sleepPatterns', vals);
          }
        }
      },
      prefClean: {
        id: 'prefClean',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
        question: 'Acceptable cleanliness standards?',
        helper: 'Filter candidates by cleanliness level (leave empty for no filter)',
        options: [
          { value: 'METICULOUS', label: 'Meticulous', desc: 'Spotless at all times' },
          { value: 'MODERATE', label: 'Moderate', desc: 'Cleaned daily' },
          { value: 'RELAXED', label: 'Relaxed', desc: 'Casual cleaning' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.cleanlinessLevels = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.cleanlinessLevels = vals;
            await savePreferenceField('cleanlinessLevels', vals);
          }
        }
      },
      prefVibe: {
        id: 'prefVibe',
        type: 'multi',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Z"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
        question: 'Acceptable household atmosphere?',
        helper: 'Filter candidates by home vibe (leave empty for no filter)',
        options: [
          { value: 'QUIET_SANCTUARY', label: 'Quiet Sanctuary', desc: 'Low noise, peaceful retreat' },
          { value: 'BALANCED_CASUAL', label: 'Balanced & Casual', desc: 'Casual chats, work-life balance' },
          { value: 'SOCIALLY_ACTIVE', label: 'Socially Active', desc: 'Dinners, friends over, gatherings' }
        ],
        onSave: async (vals) => {
          if (draftPreferences) {
            draftPreferences.householdVibes = vals;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.householdVibes = vals;
            await savePreferenceField('householdVibes', vals);
          }
        }
      },
      prefMaxAgeGap: {
        id: 'prefMaxAgeGap',
        type: 'single',
        category: 'Preferences',
        iconSvg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        question: 'Preferred age difference?',
        helper: 'Prefer flatmates within a closer age range (relaxed automatically if no matches)',
        options: [
          { value: 'ANY', label: 'Any Age', desc: 'No age restriction' },
          { value: '2', label: 'Within ±2 years', desc: 'Peers very close in age' },
          { value: '5', label: 'Within ±5 years', desc: 'Similar career/study stage' },
          { value: '10', label: 'Within ±10 years', desc: 'Broad age compatibility' }
        ],
        onSave: async (val) => {
          const gap = (val && val !== 'ANY') ? Number(val) : null;
          if (draftPreferences) {
            draftPreferences.maxAgeGap = gap;
            updatePreferencesDirtyUi();
          } else {
            currentPreferences.maxAgeGap = gap;
            await savePreferenceField('maxAgeGap', gap);
          }
        }
      }
    };

    function renderOverviewRowHtml(fieldKey, label, valueText, category) {
      const field = SELECTION_FIELDS[fieldKey] || {};
      const iconSvg = field.iconSvg || '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/></svg>';
      const isValEmpty = !valueText || valueText === 'Add' || valueText === 'Unset';
      const displayVal = isValEmpty ? 'Add' : escapeHtml(valueText);
      const emptyClass = isValEmpty ? 'empty' : '';

      // Main profile overview uses shortLabel (e.g. Smoking, Food, Vibe, Guests); aria-label retains full semantic label
      const visibleLabel = label || field.shortLabel || field.fullLabel || 'Option';
      const screenReaderLabel = field.fullLabel || field.question || visibleLabel;

      return '<div id="overviewRow_' + escapeHtml(fieldKey) + '" class="selection-overview-row" role="button" tabindex="0" onclick="openSelectionPage(&apos;' + fieldKey + '&apos;)" onkeydown="if(event.key===&apos;Enter&apos;||event.key===&apos; &apos;){event.preventDefault();openSelectionPage(&apos;' + fieldKey + '&apos;);}" aria-label="' + escapeHtml(screenReaderLabel) + ': ' + displayVal + '">' +
        '<div class="selection-overview-left">' +
          '<div class="selection-overview-icon">' + iconSvg + '</div>' +
          '<div class="selection-overview-label">' + escapeHtml(visibleLabel) + '</div>' +
        '</div>' +
        '<div class="selection-overview-right">' +
          '<span id="overviewVal_' + fieldKey + '" class="selection-overview-value ' + emptyClass + '">' + displayVal + '</span>' +
          '<span class="selection-overview-chevron">›</span>' +
        '</div>' +
      '</div>';
    }

    function getFieldCurrentValue(fieldKey) {
      const p = (currentUser && currentUser.profile) ? currentUser.profile : {};
      const l = currentLifestyle || {};
      const pref = (activeTabName === 'preferences' && draftPreferences) ? draftPreferences : (currentPreferences || {});

      switch (fieldKey) {
        case 'profGender': return document.getElementById('profBasicsGender')?.value || p.gender || 'MALE';
        case 'profModality': return document.getElementById('profHousingModality')?.value || p.modality || 'MODALITY_4';
        case 'profHousingPrefGender': return document.getElementById('profHousingPrefGender')?.value || p.preferredGender || 'ANY';
        case 'profFlexibility': return document.getElementById('profHousingFlexibility')?.value || p.moveInFlexibility || 'WITHIN_1_MONTH';
        case 'profSleep': return document.getElementById('profLifeSleep')?.value || l.sleep?.sleepPattern || 'FLEXIBLE';
        case 'profClean': return document.getElementById('profLifeClean')?.value || l.cleanliness?.cleanlinessLevel || 'MODERATE';
        case 'profDiet': return document.getElementById('profLifeDiet')?.value || l.dietary?.dietType || 'NON_VEGETARIAN';
        case 'profSmoke': return document.getElementById('profLifeSmoke')?.value || l.substances?.smokingHabit || 'NON_SMOKER_STRICT';
        case 'profAlcohol': return document.getElementById('profLifeAlcohol')?.value || l.substances?.alcoholHabit || null;
        case 'profHostVibe': return document.getElementById('profHostVibe')?.value || l.household?.householdVibe || 'BALANCED_CASUAL';
        case 'profHostGuest': return document.getElementById('profHostGuest')?.value || l.social?.guestFrequency || 'OCCASIONAL_FRIENDS';
        case 'profHostBills': return document.getElementById('profHostBills')?.value || l.household?.billsHabit || null;
        case 'profHostSharing': return document.getElementById('profHostSharing')?.value || l.household?.sharingHabit || null;
        case 'profTrustType': return document.getElementById('profTrustType')?.value || 'CORPORATE';
        case 'roomPropertyType': return document.getElementById('roomPropertyType')?.value || currentRoom?.propertyType || '';
        case 'roomConfiguration': return document.getElementById('roomConfiguration')?.value || currentRoom?.configuration || '';
        case 'roomParking': return currentRoom?.parking || '';
        case 'roomUtilityBilling': return document.getElementById('roomUtilityBilling')?.value || currentRoom?.utilityBilling || '';
        case 'roomPetsAllowed': return typeof currentRoom?.petsAllowed === 'boolean' ? (currentRoom.petsAllowed ? 'YES' : 'NO') : '';
        case 'roomVisitorsPolicy': return currentRoom?.visitorsPolicy || '';
        case 'roomSubstancePolicy': return currentRoom?.substancePolicy || '';
        case 'roomCookingAllowed': return typeof currentRoom?.cookingAllowed === 'boolean' ? (currentRoom.cookingAllowed ? 'YES' : 'NO') : '';
        case 'prefGender': return pref.preferredGender || 'ANY';
        case 'prefMaxAgeGap': return (typeof pref.maxAgeGap === 'number' && pref.maxAgeGap > 0) ? String(pref.maxAgeGap) : 'ANY';
        case 'prefModality': return pref.modalities || [];
        case 'prefSmoke': return pref.smokingHabits || [];
        case 'prefDiet': return pref.dietaryTypes || [];
        case 'prefSleep': return pref.sleepPatterns || [];
        case 'prefClean': return pref.cleanlinessLevels || [];
        case 'prefVibe': return pref.householdVibes || [];
        default: return null;
      }
    }

    function openSelectionPage(fieldKey) {
      if (fieldKey && fieldKey.startsWith('room') && !(currentRoom && currentRoom.roomAvailable === true)) {
        return;
      }
      activeSelectionFieldKey = fieldKey;
      const field = SELECTION_FIELDS[fieldKey];
      if (!field) return;

      const overlay = document.getElementById('selectionPageOverlay');
      const catEl = document.getElementById('selectionPageCategory');
      const iconEl = document.getElementById('selectionPageHeroIcon');
      const qEl = document.getElementById('selectionPageHeroQuestion');
      const hEl = document.getElementById('selectionPageHeroHelper');
      const footer = document.getElementById('selectionPageMultiFooter');

      if (catEl) catEl.textContent = field.category || 'Options';
      if (iconEl) iconEl.innerHTML = field.iconSvg || '';
      if (qEl) qEl.textContent = field.question;
      if (hEl) hEl.textContent = field.helper || '';

      currentMultiSelections.clear();
      const currentVal = getFieldCurrentValue(fieldKey);

      if (field.type === 'multi') {
        if (Array.isArray(currentVal)) {
          currentVal.forEach(v => currentMultiSelections.add(v));
        } else if (currentVal) {
          currentMultiSelections.add(currentVal);
        }
        if (footer) footer.style.display = 'block';
      } else {
        if (footer) footer.style.display = 'none';
      }

      renderSelectionPageOptions(fieldKey, currentVal);

      if (overlay) {
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
      }
    }

    function renderSelectionPageOptions(fieldKey, currentVal) {
      const field = SELECTION_FIELDS[fieldKey];
      const optList = document.getElementById('selectionPageOptionsList');
      if (!field || !optList) return;

      const isMulti = field.type === 'multi';

      optList.innerHTML = field.options.map(opt => {
        const isSelected = isMulti 
          ? currentMultiSelections.has(opt.value)
          : (currentVal === opt.value);
        const selClass = isSelected ? 'selected' : '';
        const ariaCheck = isSelected ? 'true' : 'false';

        const clickHandler = isMulti
          ? 'toggleMultiSelectionOption(&apos;' + fieldKey + '&apos;, &apos;' + opt.value + '&apos;)'
          : 'pickSingleSelectionOption(&apos;' + fieldKey + '&apos;, &apos;' + opt.value + '&apos;)';

        return '<div class="selection-option-card ' + selClass + '" role="' + (isMulti ? 'checkbox' : 'radio') + '" aria-checked="' + ariaCheck + '" tabindex="0" onclick="' + clickHandler + '" onkeydown="if(event.key===&apos;Enter&apos;||event.key===&apos; &apos;)' + clickHandler + '">' +
          '<div class="selection-option-content">' +
            '<div class="selection-option-title">' + escapeHtml(opt.label) + '</div>' +
            (opt.desc ? '<div class="selection-option-desc">' + escapeHtml(opt.desc) + '</div>' : '') +
          '</div>' +
          '<div class="selection-option-indicator">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    async function pickSingleSelectionOption(fieldKey, val) {
      const field = SELECTION_FIELDS[fieldKey];
      if (!field) return;

      closeSelectionPage();

      // Execute onSave before updating row UI so blocked selections (e.g. MODALITY_1 without live room) do not stick
      let savedOk = true;
      if (field.onSave) {
        const res = await field.onSave(val);
        if (res === false) savedOk = false;
      }

      if (!savedOk) {
        return;
      }

      // Update overview row UI text
      const overviewValEl = document.getElementById('overviewVal_' + fieldKey);
      const chosenOpt = field.options.find(o => o.value === val);
      if (overviewValEl && chosenOpt) {
        overviewValEl.textContent = chosenOpt.label;
        overviewValEl.classList.remove('empty');
      }

      if (!fieldKey.startsWith('pref')) {
        showToast(field.category + ' updated ✔');
      }
    }

    function toggleMultiSelectionOption(fieldKey, val) {
      if (currentMultiSelections.has(val)) {
        currentMultiSelections.delete(val);
      } else {
        currentMultiSelections.add(val);
      }
      renderSelectionPageOptions(fieldKey, null);
    }

    async function confirmMultiSelection() {
      if (!activeSelectionFieldKey) return;
      const fieldKey = activeSelectionFieldKey;
      const field = SELECTION_FIELDS[fieldKey];
      if (!field) return;

      const selectedArray = Array.from(currentMultiSelections);
      closeSelectionPage();

      // Update overview row UI text
      const overviewValEl = document.getElementById('overviewVal_' + fieldKey);
      if (overviewValEl) {
        if (selectedArray.length === 0) {
          overviewValEl.textContent = 'Any (No filter)';
          overviewValEl.classList.remove('empty');
        } else {
          const labels = selectedArray.map(v => {
            const opt = field.options.find(o => o.value === v);
            return opt ? opt.label : v;
          });
          overviewValEl.textContent = labels.join(', ');
          overviewValEl.classList.remove('empty');
        }
      }

      // Execute onSave
      if (field.onSave) {
        await field.onSave(selectedArray);
      }
      if (!fieldKey.startsWith('pref')) {
        showToast('Preferences updated ✔');
      }
    }

    function closeSelectionPage() {
      const overlay = document.getElementById('selectionPageOverlay');
      if (overlay) overlay.style.display = 'none';
      document.body.style.overflow = '';
      activeSelectionFieldKey = null;
      currentMultiSelections.clear();
    }

    // Matching Preferences Page State & Handlers
    var activeTabName = 'discover';
    var preferencesReturnTab = 'discover';
    var draftPreferences = null;
    var savedPreferencesSnapshot = '';
    var pendingPreferencesExitAction = null;

    function normalizePreferencesObject(p) {
      const src = p || {};
      const rawDist = src.maxDistanceKm;
      const dist = (typeof rawDist === 'number' && Number.isFinite(rawDist) && rawDist >= 10 && rawDist <= 100)
        ? Math.round(rawDist)
        : null;
      return {
        preferredGender: src.preferredGender || 'ANY',
        modalities: Array.isArray(src.modalities) ? [...src.modalities].sort() : [],
        maxBudget: src.maxBudget === '' ? '' : Number(src.maxBudget ?? 9500),
        maxDistanceKm: dist,
        maxAgeGap: (typeof src.maxAgeGap === 'number' && src.maxAgeGap > 0) ? Math.round(src.maxAgeGap) : null,
        smokingHabits: Array.isArray(src.smokingHabits) ? [...src.smokingHabits].sort() : [],
        dietaryTypes: Array.isArray(src.dietaryTypes) ? [...src.dietaryTypes].sort() : [],
        sleepPatterns: Array.isArray(src.sleepPatterns) ? [...src.sleepPatterns].sort() : [],
        cleanlinessLevels: Array.isArray(src.cleanlinessLevels) ? [...src.cleanlinessLevels].sort() : [],
        householdVibes: Array.isArray(src.householdVibes) ? [...src.householdVibes].sort() : []
      };
    }

    function serializePreferences(p) {
      return JSON.stringify(normalizePreferencesObject(p));
    }

    function clonePreferences(p) {
      const src = p || {};
      const rawDist = src.maxDistanceKm;
      const dist = (typeof rawDist === 'number' && Number.isFinite(rawDist) && rawDist >= 10 && rawDist <= 100)
        ? Math.round(rawDist)
        : null;
      return {
        preferredGender: src.preferredGender || 'ANY',
        modalities: Array.isArray(src.modalities) ? [...src.modalities] : [],
        maxBudget: Number(src.maxBudget ?? 9500),
        maxDistanceKm: dist,
        maxAgeGap: (typeof src.maxAgeGap === 'number' && src.maxAgeGap > 0) ? Math.round(src.maxAgeGap) : null,
        smokingHabits: Array.isArray(src.smokingHabits) ? [...src.smokingHabits] : [],
        dietaryTypes: Array.isArray(src.dietaryTypes) ? [...src.dietaryTypes] : [],
        sleepPatterns: Array.isArray(src.sleepPatterns) ? [...src.sleepPatterns] : [],
        cleanlinessLevels: Array.isArray(src.cleanlinessLevels) ? [...src.cleanlinessLevels] : [],
        householdVibes: Array.isArray(src.householdVibes) ? [...src.householdVibes] : []
      };
    }

    function hasUnsavedPreferencesChanges() {
      if (activeTabName !== 'preferences' || !draftPreferences) return false;
      return serializePreferences(draftPreferences) !== savedPreferencesSnapshot;
    }

    function updatePreferencesDirtyUi() {
      const dirtyBadge = document.getElementById('preferencesDirtyBadge');
      if (dirtyBadge) {
        dirtyBadge.classList.toggle('visible', hasUnsavedPreferencesChanges());
      }
      const alertBox = document.getElementById('preferencesAlertBox');
      if (alertBox && alertBox.classList.contains('error')) {
        alertBox.className = 'preferences-alert';
        alertBox.textContent = '';
      }
    }

    async function openPreferencesPage() {
      if (currentToken) {
        try {
          const res = await fetch('/api/v1/preferences/me', {
            headers: { 'Authorization': 'Bearer ' + currentToken }
          });
          if (res.ok) {
            const data = await res.json();
            currentPreferences = { ...currentPreferences, ...data };
          }
        } catch (e) {}
      }

      draftPreferences = clonePreferences(currentPreferences);
      if (draftPreferences.maxDistanceKm === null && typeof activeDistanceFilterKm === 'number') {
        draftPreferences.maxDistanceKm = activeDistanceFilterKm;
      }
      savedPreferencesSnapshot = serializePreferences(draftPreferences);
      renderPreferencesOverview();
      updateDistanceFilterUi(draftPreferences.maxDistanceKm);
      updatePreferencesDirtyUi();

      const alertBox = document.getElementById('preferencesAlertBox');
      if (alertBox) {
        alertBox.className = 'preferences-alert';
        alertBox.textContent = '';
      }

      const titleEl = document.getElementById('preferencesPageTitle');
      if (titleEl && typeof titleEl.focus === 'function') {
        titleEl.focus({ preventScroll: true });
      }
    }

    function renderPreferencesOverview() {
      const container = document.getElementById('prefOverviewList');
      if (!container) return;

      const p = draftPreferences || currentPreferences || {};
      const modLabels = (p.modalities && p.modalities.length > 0)
        ? p.modalities.map(getModalityDisplayLabel).join(', ')
        : 'All Arrangements';
      const smokeLabels = (p.smokingHabits && p.smokingHabits.length > 0)
        ? p.smokingHabits.map(getSmokeDisplayLabel).join(', ')
        : 'Any Smoking';
      const dietLabels = (p.dietaryTypes && p.dietaryTypes.length > 0)
        ? p.dietaryTypes.map(getDietDisplayLabel).join(', ')
        : 'Any Diet';
      const sleepLabels = (p.sleepPatterns && p.sleepPatterns.length > 0)
        ? p.sleepPatterns.map(getSleepDisplayLabel).join(', ')
        : 'Any Sleep';
      const cleanLabels = (p.cleanlinessLevels && p.cleanlinessLevels.length > 0)
        ? p.cleanlinessLevels.map(getCleanDisplayLabel).join(', ')
        : 'Any Cleanliness';
      const vibeLabels = (p.householdVibes && p.householdVibes.length > 0)
        ? p.householdVibes.map(getVibeDisplayLabel).join(', ')
        : 'Any Vibe';

      const ageGapLabel = (typeof p.maxAgeGap === 'number' && p.maxAgeGap > 0)
        ? ('Within ±' + p.maxAgeGap + ' years')
        : 'Any Age';

      container.innerHTML =
        renderOverviewRowHtml('prefGender', 'Preferred Gender', getGenderPrefDisplayLabel(p.preferredGender), 'Preferences') +
        renderOverviewRowHtml('prefModality', 'Housing Arrangements', modLabels, 'Preferences') +
        renderOverviewRowHtml('prefMaxAgeGap', 'Age Difference', ageGapLabel, 'Preferences') +
        '<div class="selection-overview-row" style="cursor: default;">' +
          '<div class="selection-overview-left">' +
            '<div class="selection-overview-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M12 6v12M15 9.5H9.5a2.5 2.5 0 0 1 0-5H13"/></svg></div>' +
            '<label for="prefBudgetInput" class="selection-overview-label">Max Monthly Rent (₹/mo)</label>' +
          '</div>' +
          '<div class="selection-overview-right" style="max-width: 50%;">' +
            '<input type="number" id="prefBudgetInput" class="preferences-budget-input" value="' + escapeHtml(String(p.maxBudget ?? 9500)) + '" step="500" min="2000" max="35000" oninput="updatePreferenceBudgetDraft(this.value)" onchange="updatePreferenceBudgetDraft(this.value)">' +
          '</div>' +
        '</div>' +
        '<div class="discover-distance-bar" id="prefDistanceBar">' +
          '<div class="discover-distance-top">' +
            '<label for="prefDistanceSlider" class="discover-distance-label">Distance</label>' +
            '<span id="prefDistanceChip" class="discover-distance-chip">100+ km (All)</span>' +
          '</div>' +
          '<div class="discover-slider-row">' +
            '<input type="range" id="prefDistanceSlider" min="10" max="110" step="10" value="' + escapeHtml(String(typeof p.maxDistanceKm === 'number' ? p.maxDistanceKm : 110)) + '" oninput="previewDistanceFilter(this.value)" onchange="applyDistanceFilter(this.value)" aria-label="Distance">' +
            '<div class="discover-slider-ticks" aria-hidden="true">' +
              '<span>10 km</span>' +
              '<span>50 km</span>' +
              '<span>100+ km</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        renderOverviewRowHtml('prefSmoke', 'Smoking', smokeLabels, 'Preferences') +
        renderOverviewRowHtml('prefDiet', 'Diet', dietLabels, 'Preferences') +
        renderOverviewRowHtml('prefSleep', 'Sleep', sleepLabels, 'Preferences') +
        renderOverviewRowHtml('prefClean', 'Cleanliness', cleanLabels, 'Preferences') +
        renderOverviewRowHtml('prefVibe', 'Vibe', vibeLabels, 'Preferences');
    }

    function updatePreferenceBudgetDraft(val) {
      if (!draftPreferences) draftPreferences = clonePreferences(currentPreferences);
      draftPreferences.maxBudget = val === '' ? '' : Number(val);
      updatePreferencesDirtyUi();
    }

    function navigateBackFromPreferences(skipDirtyCheck) {
      const target = (preferencesReturnTab && preferencesReturnTab !== 'preferences') ? preferencesReturnTab : 'discover';
      navigateTab(target, { skipDirtyCheck: Boolean(skipDirtyCheck) });
    }

    function handlePreferencesBack() {
      navigateBackFromPreferences(false);
    }

    function openDiscardPreferencesModal(onConfirmAction) {
      pendingPreferencesExitAction = onConfirmAction;
      const modal = document.getElementById('discardPreferencesModal');
      if (modal) modal.classList.add('active');
      const cancelBtn = document.getElementById('discardPrefsCancelBtn');
      if (cancelBtn && typeof cancelBtn.focus === 'function') {
        cancelBtn.focus();
      }
    }

    function cancelDiscardPreferences() {
      pendingPreferencesExitAction = null;
      const modal = document.getElementById('discardPreferencesModal');
      if (modal) modal.classList.remove('active');
    }

    function confirmDiscardPreferences() {
      const modal = document.getElementById('discardPreferencesModal');
      if (modal) modal.classList.remove('active');
      draftPreferences = clonePreferences(currentPreferences);
      savedPreferencesSnapshot = serializePreferences(draftPreferences);
      updateDistanceFilterUi(draftPreferences.maxDistanceKm);
      updatePreferencesDirtyUi();
      const action = pendingPreferencesExitAction;
      pendingPreferencesExitAction = null;
      if (typeof action === 'function') {
        action();
      }
    }

    async function savePreferencesPage() {
      const alertBox = document.getElementById('preferencesAlertBox');
      const budgetInput = document.getElementById('prefBudgetInput');
      const saveBtn = document.getElementById('preferencesSaveBtn');
      const rawBudget = budgetInput ? budgetInput.value.trim() : String(draftPreferences?.maxBudget ?? '');
      const parsedBudget = Number(rawBudget);

      if (!rawBudget || !Number.isFinite(parsedBudget) || parsedBudget < 2000 || parsedBudget > 35000) {
        if (alertBox) {
          alertBox.className = 'preferences-alert error';
          alertBox.textContent = 'Please enter a valid monthly rent ceiling between ₹2,000 and ₹35,000.';
        }
        if (budgetInput && typeof budgetInput.focus === 'function') budgetInput.focus();
        return;
      }

      const payload = {
        ...(draftPreferences || currentPreferences || {}),
        maxBudget: Math.round(parsedBudget),
        maxDistanceKm: (draftPreferences && typeof draftPreferences.maxDistanceKm === 'number')
          ? draftPreferences.maxDistanceKm
          : null
      };

      if (saveBtn) saveBtn.disabled = true;
      try {
        if (currentToken) {
          const res = await fetch('/api/v1/preferences/me', {
            method: 'PUT',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || err.title || 'Failed to save match preferences');
          }
          const updated = await res.json();
          currentPreferences = { ...currentPreferences, ...updated };
        } else {
          currentPreferences = { ...currentPreferences, ...payload };
        }

        activeDistanceFilterKm = (typeof currentPreferences.maxDistanceKm === 'number')
          ? currentPreferences.maxDistanceKm
          : null;
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem('buddy_distance_filter', activeDistanceFilterKm !== null ? String(activeDistanceFilterKm) : 'all');
          }
        } catch (e) {}

        draftPreferences = clonePreferences(currentPreferences);
        savedPreferencesSnapshot = serializePreferences(draftPreferences);
        updateDistanceFilterUi(activeDistanceFilterKm);
        updatePreferencesDirtyUi();

        await loadFeed();

        if (alertBox) {
          alertBox.className = 'preferences-alert success';
          alertBox.textContent = 'Match preferences saved! Returning to previous view...';
        }
        showToast('Match preferences saved! ✔');
        navigateBackFromPreferences(true);
      } catch (e) {
        if (alertBox) {
          alertBox.className = 'preferences-alert error';
          alertBox.textContent = e.message || 'Unable to save match preferences.';
        }
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    }

    async function savePreferenceField(fieldKey, val) {
      if (!currentPreferences) currentPreferences = {};
      currentPreferences[fieldKey] = val;

      if (currentToken) {
        try {
          await fetch('/api/v1/preferences/me', {
            method: 'PUT',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ [fieldKey]: val })
          });
          await loadFeed();
        } catch (e) {}
      }
    }

    async function resetPreferencesAndReload() {
      currentPreferences = {
        preferredGender: 'ANY',
        modalities: [],
        maxBudget: 25000,
        maxDistanceKm: null,
        maxAgeGap: null,
        smokingHabits: [],
        dietaryTypes: [],
        sleepPatterns: [],
        cleanlinessLevels: [],
        householdVibes: []
      };
      activeDistanceFilterKm = null;
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('buddy_distance_filter', 'all');
        }
      } catch (e) {}
      if (currentToken) {
        try {
          await fetch('/api/v1/preferences/me', {
            method: 'PUT',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(currentPreferences)
          });
        } catch (e) {}
      }
      showToast('Filters cleared! Reloading all candidates... ✔');
      await loadFeed();
    }

    // Shared Profile, Room Progress & Auto-Save Utilities (Single Source of Truth)
    ${calculateProfileCompletion.toString()}
    ${calculateRoomCompletion.toString()}
    ${calculateRoomRequiredProgress.toString()}
    ${isRoomLive.toString()}
    ${getRoomMissingRequiredFields.toString()}
    ${getMissingBasicFields.toString()}
    const getMissingInterestFields = getMissingBasicFields;
    ${createAutoSaveController.toString()}
    ${renderStatusDot.toString()}
    ${formatLastOnline.toString()}

    const autoSaveRegistry = {};

    function formatSaveStatusInnerHtml(sectionId, st) {
      if (!st || st.status === 'idle') return '';
      if (st.status === 'saving') {
        return '<span class="save-status-saving">Saving...</span>';
      }
      if (st.status === 'saved') {
        return '<span class="save-status-saved">Saved</span>';
      }
      if (st.status === 'error') {
        const msg = st.isValidationError ? '' : (st.errorMessage || 'Save failed');
        const retryBtn = st.canRetry
          ? '<button type="button" class="section-retry-btn" onclick="retryAutoSave(&apos;' + escapeHtml(sectionId) + '&apos;)">Retry</button>'
          : '';
        return '<span class="save-status-error">' + (msg ? escapeHtml(msg) : 'Not saved') + '</span>' + retryBtn;
      }
      return '';
    }

    function updateSectionSaveStatusDom(sectionId, st) {
      const htmlStr = formatSaveStatusInnerHtml(sectionId, st);
      const badgeEl = document.getElementById('save-status-' + sectionId);
      if (badgeEl) badgeEl.innerHTML = htmlStr;

      const inlineErrEl = document.getElementById('inline-error-' + sectionId);
      if (inlineErrEl) {
        if (st && st.status === 'error' && st.errorMessage) {
          inlineErrEl.textContent = st.errorMessage;
          inlineErrEl.classList.add('visible');
        } else {
          inlineErrEl.textContent = '';
          inlineErrEl.classList.remove('visible');
        }
      }

      if (sectionId === 'prof-sec-interests') {
        const ov = document.getElementById('interestsAutoSaveStatus');
        if (ov) ov.innerHTML = htmlStr;
      }
      if (sectionId === 'room-sec-furnishing') {
        const ov = document.getElementById('furnishingAutoSaveStatus');
        if (ov) ov.innerHTML = htmlStr;
      }
    }

    function ensureAutoSaveController(sectionId, config) {
      if (!autoSaveRegistry[sectionId]) {
        autoSaveRegistry[sectionId] = createAutoSaveController({
          debounceMs: typeof config.debounceMs === 'number' ? config.debounceMs : 800,
          getPayload: () => config.getPayload(),
          validate: (payload) => config.validate ? config.validate(payload) : { validPayload: payload },
          saveFn: (payload, ctx) => config.saveFn(payload, ctx),
          onSuccess: (payload) => { if (config.onSuccess) config.onSuccess(payload); },
          onStateChange: (st) => updateSectionSaveStatusDom(sectionId, st)
        });
      }
      return autoSaveRegistry[sectionId];
    }

    function renderSaveStatusSpan(sectionId) {
      const existingState = autoSaveRegistry[sectionId] ? autoSaveRegistry[sectionId].getState() : null;
      return '<span id="save-status-' + escapeHtml(sectionId) + '" class="section-save-status" aria-live="polite">' +
        formatSaveStatusInnerHtml(sectionId, existingState) +
      '</span>';
    }

    function renderInlineErrorDiv(sectionId) {
      const st = autoSaveRegistry[sectionId] ? autoSaveRegistry[sectionId].getState() : null;
      const errText = (st && st.status === 'error' && st.errorMessage) ? st.errorMessage : '';
      return '<div id="inline-error-' + escapeHtml(sectionId) + '" class="section-inline-error' + (errText ? ' visible' : '') + '" role="alert">' +
        escapeHtml(errText) +
      '</div>';
    }

    function triggerAutoSave(sectionId, mode) {
      const ctrl = ensureAutoSaveForSection(sectionId);
      if (!ctrl) return;
      if (mode === 'debounced') {
        ctrl.schedule(800);
      } else if (mode === 'flush') {
        ctrl.flush();
      } else {
        ctrl.saveNow();
      }
    }

    function retryAutoSave(sectionId) {
      const ctrl = ensureAutoSaveForSection(sectionId);
      if (ctrl) return ctrl.retry();
      return Promise.resolve(false);
    }

    function flushAllAutoSaves(opts) {
      const promises = [];
      for (const id of Object.keys(autoSaveRegistry)) {
        const ctrl = autoSaveRegistry[id];
        if (ctrl && typeof ctrl.flush === 'function' && ctrl.hasPending && ctrl.hasPending()) {
          promises.push(ctrl.flush(opts));
        }
      }
      const p = Promise.all(promises).finally(() => {
        if (activeAutoSaveFlushPromise === p) activeAutoSaveFlushPromise = null;
      });
      if (promises.length > 0) {
        activeAutoSaveFlushPromise = p;
      }
      return p;
    }

    function syncProfileProgressUiInPlace() {
      const comp = calculateProfileCompletion(currentUser, currentLifestyle);
      const pctBadge = document.getElementById('profileStrengthPctBadge');
      if (pctBadge) pctBadge.textContent = comp.percentage + '%';
      const barFill = document.getElementById('profileStrengthBarFill');
      if (barFill) barFill.style.width = comp.percentage + '%';
      const barWrap = document.getElementById('profileStrengthBarWrap');
      if (barWrap) barWrap.setAttribute('aria-valuenow', String(comp.percentage));

      const ringMap = {
        'prof-sec-basics': comp.sections.basics,
        'prof-sec-about': comp.sections.about,
        'prof-sec-housing': comp.sections.housing,
        'prof-sec-lifestyle': comp.sections.lifestyle,
        'prof-sec-hosting': comp.sections.hosting,
        'prof-sec-trust': comp.sections.trust
      };
      for (const secId of Object.keys(ringMap)) {
        const slot = document.getElementById('ring-slot-' + secId);
        if (slot) slot.innerHTML = renderSectionProgressRing(ringMap[secId]);
      }

      const roomReqProg = calculateRoomRequiredProgress(currentRoom);
      const roomEntryEl = document.getElementById('prof-sec-room-entry');
      if (roomEntryEl) {
        const pct = Math.max(0, Math.min(100, roomReqProg.percentage || 0));
        if (typeof roomEntryEl.setAttribute === 'function') {
          roomEntryEl.setAttribute('data-room-progress', String(pct));
        }
        if (roomEntryEl.style && typeof roomEntryEl.style.setProperty === 'function') {
          roomEntryEl.style.setProperty('--room-progress', pct + '%');
        } else if (roomEntryEl.style) {
          roomEntryEl.style['--room-progress'] = pct + '%';
        }
        if (roomEntryEl.classList && typeof roomEntryEl.classList.toggle === 'function') {
          roomEntryEl.classList.toggle('has-room-progress', pct > 0);
          roomEntryEl.classList.toggle('is-room-progress-complete', pct >= 100);
        }
      }
      if (activeTabName === 'profile-completion') {
        renderProfileCompletionDashboard();
      }
    }

    function syncRoomProgressUiInPlace() {
      const comp = calculateRoomCompletion(currentRoom);
      const pctBadge = document.getElementById('roomStrengthPctBadge');
      if (pctBadge) pctBadge.textContent = comp.percentage + '%';
      const countText = document.getElementById('roomStrengthCountText');
      if (countText) countText.textContent = comp.completedFields + ' of ' + comp.totalFields + ' fields';
      const barFill = document.getElementById('roomStrengthBarFill');
      if (barFill) barFill.style.width = comp.percentage + '%';
      const barWrap = document.getElementById('roomStrengthBarWrap');
      if (barWrap) barWrap.setAttribute('aria-valuenow', String(comp.percentage));
      const tTitle = document.getElementById('roomStrengthTierTitle');
      if (tTitle) tTitle.textContent = comp.tierTitle;
      const tMsg = document.getElementById('roomStrengthTierMsg');
      if (tMsg) tMsg.textContent = comp.tierMessage;

      const ringMap = {
        'room-sec-building': comp.sections.building,
        'room-sec-rent-terms': comp.sections.rentTerms,
        'room-sec-occupancy': comp.sections.occupancy,
        'room-sec-house-rules': comp.sections.houseRules,
        'room-sec-photos': comp.sections.photos,
        'room-sec-parking': comp.sections.parking
      };
      for (const secId of Object.keys(ringMap)) {
        const slot = document.getElementById('ring-slot-' + secId);
        if (slot) slot.innerHTML = renderSectionProgressRing(ringMap[secId]);
      }
      if (typeof syncRoomLiveUiInPlace === 'function') {
        syncRoomLiveUiInPlace();
      }
      if (typeof syncModalityGateUiInPlace === 'function') {
        syncModalityGateUiInPlace();
      }
      if (activeTabName === 'profile-completion') {
        renderProfileCompletionDashboard();
      }
    }

    function renderSectionProgressRing(section) {
      const pct = section ? Math.max(0, Math.min(100, section.percentage || 0)) : 0;
      const isTrust = Boolean(section && section.id === 'prof-sec-trust');
      const isComplete = pct >= 100;
      const radius = 9;
      const circumference = 2 * Math.PI * radius;
      const circStr = circumference.toFixed(2);
      const offsetStr = (circumference * (1 - pct / 100)).toFixed(2);
      const name = (section && section.name) ? section.name : 'Section';
      const tip = (section && section.status && section.status.tooltip) ? section.status.tooltip : (pct + '%');

      let stateClass = '';
      let ariaLabel = name + ' progress';
      if (isTrust) {
        if (isComplete) {
          stateClass = ' is-verified';
          ariaLabel = 'Verified';
        } else {
          ariaLabel = 'Not verified';
        }
      } else if (isComplete) {
        stateClass = ' is-complete';
        ariaLabel = name + ': Section complete';
      } else if (pct > 0) {
        ariaLabel = name + ': ' + pct + '% complete';
      } else {
        ariaLabel = name + ': Not started';
      }

      const arcHtml = pct > 0
        ? '<circle class="comp-progress-ring-arc" cx="12" cy="12" r="' + radius + '" transform="rotate(-90 12 12)" stroke-dasharray="' + circStr + '" stroke-dashoffset="' + offsetStr + '"></circle>'
        : '';

      const tickHtml = (isTrust && isComplete)
        ? '<path class="comp-progress-ring-tick" d="M8.5 12.2L10.9 14.6L15.6 9.6"></path>'
        : '';

      return '<span class="comp-progress-ring' + stateClass + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + escapeHtml(ariaLabel) + '" title="' + escapeHtml(isTrust ? ariaLabel : tip) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
          '<circle class="comp-progress-ring-track" cx="12" cy="12" r="' + radius + '"></circle>' +
          arcHtml +
          tickHtml +
        '</svg>' +
      '</span>';
    }

    function getProfileSectionIconSvg(sectionKey) {
      const wrapStart = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
      switch (sectionKey) {
        case 'basics':
          return wrapStart +
            '<rect x="3" y="4" width="18" height="16" rx="3"/>' +
            '<circle class="tile-icon-accent" cx="9" cy="11" r="2.2"/>' +
            '<path d="M6.5 16c.7-1.4 1.9-2 2.5-2s1.8.6 2.5 2"/>' +
            '<path class="tile-icon-accent" d="M14.5 9.5h3.5"/>' +
            '<path d="M14.5 13.5h3.5"/>' +
          '</svg>';
        case 'about':
          return wrapStart +
            '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/>' +
            '<path class="tile-icon-accent" d="M14 3v5h5"/>' +
            '<path d="M9 13h6"/>' +
            '<path d="M9 17h4"/>' +
          '</svg>';
        case 'housing':
          return wrapStart +
            '<circle cx="12" cy="12" r="9"/>' +
            '<polygon class="tile-icon-accent" points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>' +
          '</svg>';
        case 'room':
          return wrapStart +
            '<path d="M3 10.5L12 3l9 7.5"/>' +
            '<path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>' +
            '<path class="tile-icon-accent" d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6"/>' +
          '</svg>';
        case 'lifestyle':
          return wrapStart +
            '<path d="M12 3v2"/>' +
            '<path d="M12 19v2"/>' +
            '<path d="M4.93 4.93l1.41 1.41"/>' +
            '<path d="M17.66 17.66l1.41 1.41"/>' +
            '<path d="M3 12h2"/>' +
            '<path d="M19 12h2"/>' +
            '<circle class="tile-icon-accent" cx="12" cy="12" r="4"/>' +
          '</svg>';
        case 'hosting':
          return wrapStart +
            '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/>' +
            '<path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>' +
            '<path class="tile-icon-accent" d="M6 3v2"/>' +
            '<path class="tile-icon-accent" d="M10 3v2"/>' +
            '<path class="tile-icon-accent" d="M14 3v2"/>' +
          '</svg>';
        case 'interests':
          return wrapStart +
            '<path d="M12 2l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>' +
            '<circle class="tile-icon-accent" cx="12" cy="12" r="2.2"/>' +
          '</svg>';
        case 'trust':
          return wrapStart +
            '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' +
            '<path class="tile-icon-accent" d="M9 12l2 2 4-4"/>' +
          '</svg>';
        default:
          return wrapStart + '<circle cx="12" cy="12" r="8"/></svg>';
      }
    }

    function getSectionTileStatusText(section, sectionKey) {
      const count = section ? (section.count || 0) : 0;
      const total = section ? (section.total || 0) : 0;
      if (sectionKey === 'trust') {
        return count >= total && total > 0 ? 'Verified' : 'Not verified';
      }
      if (count === 0) {
        if (sectionKey === 'about') return 'Not written';
        if (sectionKey === 'interests') return 'Not selected';
        if (sectionKey === 'housing' || sectionKey === 'lifestyle' || sectionKey === 'hosting') return 'Not set';
        return 'Not added';
      }
      return count + ' of ' + total + ' added';
    }

    // Profile Strength Screen (Redesigned 2-column airy tiles with centered icons & status lines)
    function renderProfileCompletionDashboard() {
      const container = document.getElementById('completionDashboardContainer');
      if (!container) return;

      const comp = calculateProfileCompletion(currentUser, currentLifestyle);
      const roomComp = calculateRoomCompletion(currentRoom);
      const roomSection = {
        id: 'prof-sec-room-entry',
        name: 'Room',
        count: roomComp.completedFields,
        total: roomComp.totalFields,
        percentage: roomComp.percentage,
        status: {
          tooltip: roomComp.completedFields === 0 ? 'Not added' : (roomComp.completedFields + ' of ' + roomComp.totalFields + ' added')
        }
      };

      const tiles = [
        { key: 'basics', section: comp.sections.basics, action: "navigateToProfileSection('prof-sec-basics')" },
        { key: 'about', section: comp.sections.about, action: "navigateToProfileSection('prof-sec-about')" },
        { key: 'housing', section: comp.sections.housing, action: "navigateToProfileSection('prof-sec-housing')" },
        { key: 'room', section: roomSection, action: "navigateTab('room')" },
        { key: 'lifestyle', section: comp.sections.lifestyle, action: "navigateToProfileSection('prof-sec-lifestyle')" },
        { key: 'hosting', section: comp.sections.hosting, action: "navigateToProfileSection('prof-sec-hosting')" },
        { key: 'interests', section: comp.sections.interests, action: "navigateToProfileSection('prof-sec-interests')" },
        { key: 'trust', section: comp.sections.trust, action: "navigateToProfileSection('prof-sec-trust')" }
      ];

      const tilesHtml = tiles.map(item => {
        const s = item.section;
        const statusText = getSectionTileStatusText(s, item.key);
        const ariaLabel = s.name + ' — ' + statusText;
        const isComplete = (s.percentage || 0) >= 100;
        const stateCls = item.key === 'trust'
          ? (isComplete ? ' is-verified' : '')
          : (isComplete ? ' is-complete' : '');

        return '<button type="button" class="completion-section-tile' + stateCls + '" onclick="' + item.action + '" aria-label="' + escapeHtml(ariaLabel) + '">' +
          '<span class="completion-tile-ring-corner">' + renderSectionProgressRing(s) + '</span>' +
          '<span class="completion-tile-icon" aria-hidden="true">' + getProfileSectionIconSvg(item.key) + '</span>' +
          '<span class="completion-tile-name">' + escapeHtml(s.name) + '</span>' +
          '<span class="completion-tile-status">' + escapeHtml(statusText) + '</span>' +
        '</button>';
      }).join('');

      container.innerHTML =
        '<h1 id="profileCompletionTitle" class="preferences-title" tabindex="-1">Profile Strength</h1>' +
        '<div class="completion-summary-bar">' +
          '<div class="completion-summary-row">' +
            '<span class="profile-change-badge">' + comp.percentage + '%</span>' +
            '<span style="font-size: 12.5px; font-weight: 700; color: var(--primary-dark);">' + comp.completedFields + ' of ' + comp.totalFields + ' fields</span>' +
          '</div>' +
          '<div class="profile-change-progress-bg" role="progressbar" aria-valuenow="' + comp.percentage + '" aria-valuemin="0" aria-valuemax="100" aria-label="Profile Strength">' +
            '<div class="profile-change-progress-fill" style="width: ' + comp.percentage + '%;"></div>' +
          '</div>' +
        '</div>' +
        '<div class="completion-cards-grid">' +
          tilesHtml +
        '</div>';
    }

    // Deep-Link Navigation to Profile Sections
    function navigateToProfileSection(sectionId) {
      navigateTab('profile');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('section-highlight');
          setTimeout(() => el.classList.remove('section-highlight'), 2200);
          const firstInput = el.querySelector('input:not([type="hidden"]), select, textarea');
          if (firstInput) firstInput.focus();
        }
      }, 150);
    }

    function jumpToSection(sectionId) {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('section-highlight');
        setTimeout(() => el.classList.remove('section-highlight'), 1800);
      }
    }

    // 13 Starter Categories with 8 items each = 104 items (one emoji per interest)
    const INTEREST_CATEGORIES = [
      {
        id: 'self_care',
        name: 'Self-care',
        items: [
          { id: 'meditation', name: 'Meditation', emoji: '🧘' },
          { id: 'yoga', name: 'Yoga', emoji: '🤸' },
          { id: 'skincare', name: 'Skincare', emoji: '🧴' },
          { id: 'gym', name: 'Gym & Fitness', emoji: '💪' },
          { id: 'running', name: 'Jogging & Running', emoji: '🏃' },
          { id: 'mindfulness', name: 'Mindfulness', emoji: '🌿' },
          { id: 'journaling', name: 'Journaling', emoji: '📓' },
          { id: 'spa_wellness', name: 'Spa & Wellness', emoji: '🧖' }
        ]
      },
      {
        id: 'sports',
        name: 'Sports',
        items: [
          { id: 'badminton', name: 'Badminton', emoji: '🏸' },
          { id: 'football', name: 'Football', emoji: '⚽' },
          { id: 'cricket', name: 'Cricket', emoji: '🏏' },
          { id: 'swimming', name: 'Swimming', emoji: '🏊' },
          { id: 'cycling', name: 'Cycling', emoji: '🚴' },
          { id: 'tennis', name: 'Tennis', emoji: '🎾' },
          { id: 'basketball', name: 'Basketball', emoji: '🏀' },
          { id: 'table_tennis', name: 'Table Tennis', emoji: '🏓' }
        ]
      },
      {
        id: 'creativity',
        name: 'Creativity',
        items: [
          { id: 'photography', name: 'Photography', emoji: '📷' },
          { id: 'painting', name: 'Painting & Sketching', emoji: '🎨' },
          { id: 'writing', name: 'Creative Writing', emoji: '✍️' },
          { id: 'design', name: 'Graphic Design', emoji: '🖌️' },
          { id: 'pottery', name: 'Pottery & Crafts', emoji: '🏺' },
          { id: 'content_creation', name: 'Content Creation', emoji: '🎬' },
          { id: 'diy_crafts', name: 'DIY Crafts', emoji: '✂️' },
          { id: 'podcasting', name: 'Podcasting', emoji: '🎙️' }
        ]
      },
      {
        id: 'going_out',
        name: 'Going out',
        items: [
          { id: 'cafe_hopping', name: 'Cafe Hopping', emoji: '☕' },
          { id: 'live_gigs', name: 'Live Gigs & Concerts', emoji: '🎸' },
          { id: 'standup_comedy', name: 'Stand-up Comedy', emoji: '🎤' },
          { id: 'dining_out', name: 'Dining Out', emoji: '🍽️' },
          { id: 'bars_pub_quizzes', name: 'Pub Quizzes & Socials', emoji: '🍻' },
          { id: 'flea_markets', name: 'Flea Markets', emoji: '🛍️' },
          { id: 'exhibitions', name: 'Art Galleries & Museums', emoji: '🏛️' },
          { id: 'night_drives', name: 'Night Drives', emoji: '🚗' }
        ]
      },
      {
        id: 'staying_in',
        name: 'Staying in',
        items: [
          { id: 'board_games', name: 'Board Games', emoji: '🎲' },
          { id: 'video_games', name: 'Video Games', emoji: '🎮' },
          { id: 'cooking_at_home', name: 'Home Cooking', emoji: '🍳' },
          { id: 'baking', name: 'Baking', emoji: '🧁' },
          { id: 'indoor_plants', name: 'Houseplants', emoji: '🪴' },
          { id: 'binge_watching', name: 'Binge Watching', emoji: '📺' },
          { id: 'puzzles', name: 'Puzzles & Crosswords', emoji: '🧩' },
          { id: 'origami', name: 'Origami', emoji: '📄' }
        ]
      },
      {
        id: 'film_and_tv',
        name: 'Film and TV',
        items: [
          { id: 'anime', name: 'Anime & Manga', emoji: '⛩️' },
          { id: 'sci_fi', name: 'Sci-Fi & Fantasy', emoji: '🚀' },
          { id: 'documentaries', name: 'Documentaries', emoji: '📽️' },
          { id: 'k_dramas', name: 'K-Dramas', emoji: '🎭' },
          { id: 'indie_cinema', name: 'Indie & World Cinema', emoji: '🎞️' },
          { id: 'thrillers', name: 'True Crime & Thrillers', emoji: '🔍' },
          { id: 'classic_movies', name: 'Classic Cinema', emoji: '🎬' },
          { id: 'sitcoms', name: 'Sitcoms & Comedy', emoji: '😄' }
        ]
      },
      {
        id: 'reading',
        name: 'Reading',
        items: [
          { id: 'fiction', name: 'Fiction & Novels', emoji: '📚' },
          { id: 'non_fiction', name: 'Non-Fiction & Bios', emoji: '📖' },
          { id: 'philosophy', name: 'Philosophy', emoji: '🏛️' },
          { id: 'poetry', name: 'Poetry', emoji: '📜' },
          { id: 'comics', name: 'Comics & Manga', emoji: '💬' },
          { id: 'book_clubs', name: 'Book Clubs', emoji: '☕' },
          { id: 'tech_blogs', name: 'Tech & Science Blogs', emoji: '💻' },
          { id: 'self_help', name: 'Personal Growth', emoji: '🌱' }
        ]
      },
      {
        id: 'music',
        name: 'Music',
        items: [
          { id: 'indie_pop', name: 'Indie & Alt Pop', emoji: '🎧' },
          { id: 'rock', name: 'Classic & Alt Rock', emoji: '🎸' },
          { id: 'hip_hop', name: 'Hip-Hop & Rap', emoji: '🎤' },
          { id: 'electronic_lofi', name: 'Lo-Fi & EDM', emoji: '🎵' },
          { id: 'classical_carnatic', name: 'Classical & Carnatic', emoji: '🎻' },
          { id: 'malayalam_indie', name: 'Malayalam Indie', emoji: '🌴' },
          { id: 'jazz_blues', name: 'Jazz & Blues', emoji: '🎷' },
          { id: 'vinyl_records', name: 'Vinyl & Retro', emoji: '📻' }
        ]
      },
      {
        id: 'food_and_drink',
        name: 'Food and drink',
        items: [
          { id: 'coffee', name: 'Specialty Coffee', emoji: '☕' },
          { id: 'chai_tea', name: 'Masala Chai & Tea', emoji: '🫖' },
          { id: 'street_food', name: 'Street Food & Chaat', emoji: '🥘' },
          { id: 'sourdough', name: 'Sourdough Baking', emoji: '🥖' },
          { id: 'plant_based', name: 'Plant-Based & Vegan', emoji: '🥗' },
          { id: 'south_indian', name: 'Dosa & Appam Lover', emoji: '🥞' },
          { id: 'mocktails', name: 'Mocktails & Juices', emoji: '🍹' },
          { id: 'spicy_food', name: 'Spicy Food Fanatic', emoji: '🌶️' }
        ]
      },
      {
        id: 'travelling',
        name: 'Travelling',
        items: [
          { id: 'backpacking', name: 'Backpacking', emoji: '🎒' },
          { id: 'beach_getaways', name: 'Beach Getaways', emoji: '🏖️' },
          { id: 'trekking', name: 'Mountain Trekking', emoji: '⛰️' },
          { id: 'road_trips', name: 'Road Trips', emoji: '🚙' },
          { id: 'cultural_exploration', name: 'Heritage Walks', emoji: '🧭' },
          { id: 'camping', name: 'Camping & Stargazing', emoji: '⛺' },
          { id: 'solo_travel', name: 'Solo Travel', emoji: '🧳' },
          { id: 'staycations', name: 'Staycations', emoji: '🏨' }
        ]
      },
      {
        id: 'pets',
        name: 'Pets',
        items: [
          { id: 'dogs', name: 'Dog Lover', emoji: '🐶' },
          { id: 'cats', name: 'Cat Person', emoji: '🐱' },
          { id: 'aquariums', name: 'Aquascaping & Fish', emoji: '🐠' },
          { id: 'birds', name: 'Bird Watching', emoji: '🦜' },
          { id: 'animal_rescue', name: 'Animal Rescue', emoji: '🐾' },
          { id: 'pet_friendly', name: 'Pet-Friendly Living', emoji: '🏡' }
        ]
      },
      {
        id: 'personality_and_traits',
        name: 'Personality and traits',
        items: [
          { id: 'introvert', name: 'Peaceful Introvert', emoji: '🤫' },
          { id: 'extrovert', name: 'Energetic Extrovert', emoji: '🥳' },
          { id: 'ambivert', name: 'Adaptable Ambivert', emoji: '⚖️' },
          { id: 'early_riser', name: 'Sunrise Chaser', emoji: '🌅' },
          { id: 'night_thinker', name: 'Deep Night Thinker', emoji: '🌙' },
          { id: 'deep_conversations', name: 'Late-Night Talks', emoji: '💭' },
          { id: 'organized', name: 'Neat & Organized', emoji: '📋' },
          { id: 'spontaneous', name: 'Spontaneous Spirit', emoji: '⚡' }
        ]
      },
      {
        id: 'values',
        name: 'Values',
        items: [
          { id: 'sustainability', name: 'Zero Waste & Eco', emoji: '♻️' },
          { id: 'inclusivity', name: 'LGBTQ+ Ally', emoji: '🌈' },
          { id: 'mental_health', name: 'Mental Health First', emoji: '🧠' },
          { id: 'social_impact', name: 'Volunteering', emoji: '🤝' },
          { id: 'secular_mindset', name: 'Secular & Open', emoji: '🕊️' },
          { id: 'quiet_respect', name: 'Respect for Privacy', emoji: '🔒' },
          { id: 'work_life_balance', name: 'Work-Life Harmony', emoji: '⚖️' }
        ]
      }
    ];

    const INTERESTS_BY_ID = {};
    for (const cat of INTEREST_CATEGORIES) {
      for (const item of cat.items) {
        INTERESTS_BY_ID[item.id] = item;
      }
    }

    function renderInterestEmojiHtml(emoji, className) {
      if (!emoji) return '';
      return '<span class="' + className + '" aria-hidden="true">' + emoji + '</span>';
    }

    let initialSelectedInterests = new Set();
    let tempSelectedInterests = new Set();
    let expandedCategories = new Set();

    function hasInterestChanges() {
      if (initialSelectedInterests.size !== tempSelectedInterests.size) return true;
      for (const id of tempSelectedInterests) {
        if (!initialSelectedInterests.has(id)) return true;
      }
      return false;
    }

    function updateInterestsSaveButton() {
      // Auto-saves immediately on chip toggle
    }

    function updateInterestsCounter() {
      const counterEl = document.getElementById('interestsCounterText');
      if (!counterEl) return;
      const count = tempSelectedInterests.size;
      counterEl.textContent = count > 0
        ? (count + ' interest' + (count === 1 ? '' : 's') + ' selected.')
        : 'Select as many interests as you like.';
      updateInterestsSaveButton();
    }

    function renderInterestsCategories() {
      const listEl = document.getElementById('interestsCategoriesList');
      if (!listEl) return;

      listEl.innerHTML = INTEREST_CATEGORIES.map(cat => {
        const isExpanded = expandedCategories.has(cat.id);
        const visibleItems = isExpanded ? cat.items : cat.items.slice(0, 6);
        const hasMore = cat.items.length > 6;
        const catSelectedCount = cat.items.filter(item => tempSelectedInterests.has(item.id)).length;

        const pillsHtml = visibleItems.map(item => {
          const isSelected = tempSelectedInterests.has(item.id);
          const selClass = isSelected ? 'selected' : '';
          const ariaChecked = isSelected ? 'true' : 'false';

          const emojiHtml = renderInterestEmojiHtml(item.emoji, 'interest-pill-icon');
          return '<button type="button" class="interest-pill-badge ' + selClass + '" role="checkbox" aria-checked="' + ariaChecked + '" tabindex="0" onclick="toggleInterestSelection(&apos;' + item.id + '&apos;)" aria-label="' + escapeHtml(item.name) + ': ' + (isSelected ? 'selected' : 'not selected') + '">' +
            emojiHtml +
            '<span class="interest-pill-label">' + escapeHtml(item.name) + '</span>' +
            '<span class="interest-pill-action">' + (isSelected ? '×' : '+') + '</span>' +
          '</button>';
        }).join('');

        const showMoreBtnHtml = hasMore 
          ? '<button type="button" class="interest-show-more-btn" onclick="toggleCategoryExpand(&apos;' + cat.id + '&apos;)">' + (isExpanded ? 'Show less ▴' : 'Show more ▾') + '</button>'
          : '';

        const countHtml = catSelectedCount > 0
          ? '<span class="interests-cat-count">· ' + catSelectedCount + ' selected</span>'
          : '';

        return '<div class="interests-cat-block">' +
          '<div class="interests-cat-title"><span>' + escapeHtml(cat.name) + '</span>' + countHtml + '</div>' +
          '<div class="interests-pills-wrap">' + pillsHtml + '</div>' +
          showMoreBtnHtml +
        '</div>';
      }).join('');
    }

    function openInterestsSelectionPage() {
      const overlay = document.getElementById('interestsPageOverlay');
      if (!overlay) return;

      initialSelectedInterests = new Set();
      tempSelectedInterests = new Set();
      const current = (currentUser && currentUser.profile && Array.isArray(currentUser.profile.interests))
        ? currentUser.profile.interests
        : [];
      current.forEach(id => {
        initialSelectedInterests.add(id);
        tempSelectedInterests.add(id);
      });

      expandedCategories.clear();
      updateInterestsCounter();
      renderInterestsCategories();

      overlay.style.display = 'flex';
      document.body.classList.add('interests-overlay-open');
      document.body.style.overflow = 'hidden';
    }

    function toggleInterestSelection(interestId) {
      if (tempSelectedInterests.has(interestId)) {
        tempSelectedInterests.delete(interestId);
      } else {
        tempSelectedInterests.add(interestId);
      }
      updateInterestsCounter();
      renderInterestsCategories();
      triggerAutoSave('prof-sec-interests', 'immediate');
    }

    function cancelInterestsSelection() {
      const overlay = document.getElementById('interestsPageOverlay');
      if (overlay) overlay.style.display = 'none';
      document.body.classList.remove('interests-overlay-open');
      document.body.style.overflow = '';
      tempSelectedInterests.clear();
      triggerAutoSave('prof-sec-interests', 'flush');
      if (activeTabName === 'profile') renderProfileView();
    }

    function toggleCategoryExpand(catId) {
      if (expandedCategories.has(catId)) {
        expandedCategories.delete(catId);
      } else {
        expandedCategories.add(catId);
      }
      renderInterestsCategories();
    }

    async function saveProfileInterests(interestsList) {
      await ensureAutoSaveForSection('prof-sec-interests').saveNow({
        force: true,
        payloadOverride: { interests: interestsList }
      });
    }

    function renderInterestsCard(selectedIds) {
      const ids = Array.isArray(selectedIds) ? selectedIds : [];
      const hasInterests = ids.length > 0;
      const actionLabel = hasInterests ? 'Edit interests' : 'Add interests';

      const actionControlHtml = hasInterests
        ? '<span class="interests-card-chevron" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>' +
          '</span>'
        : '<span class="interests-card-plus-circle" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
          '</span>';

      let chipsAreaHtml = '<div class="interests-empty-hint">No interests yet</div>';
      if (hasInterests) {
        const MAX_CARD_CHIPS = 4;
        const visibleIds = ids.slice(0, MAX_CARD_CHIPS);
        const overflowCount = ids.length - visibleIds.length;
        const chipsHtml = visibleIds.map(id => {
          const item = INTERESTS_BY_ID[id] || { name: id, emoji: '✨' };
          const emojiHtml = renderInterestEmojiHtml(item.emoji, 'interests-overview-badge-icon');
          return '<span class="interests-overview-badge">' + emojiHtml + '<span>' + escapeHtml(item.name) + '</span></span>';
        }).join('');
        const overflowHtml = overflowCount > 0
          ? '<span class="interests-overview-badge">+' + overflowCount + '</span>'
          : '';
        chipsAreaHtml = '<div class="interests-overview-badges-list">' + chipsHtml + overflowHtml + '</div>';
      }

      return '<div class="profile-card interests-card-clickable" id="prof-sec-interests" role="button" tabindex="0" onclick="openInterestsSelectionPage()" onkeydown="if(event.key===&apos;Enter&apos;||event.key===&apos; &apos;)openInterestsSelectionPage()" aria-label="' + actionLabel + '">' +
        '<div class="interests-card-heading-row">' +
          '<div class="section-title-cluster">' +
            '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
              '<span>🎯</span> <span>Interests</span>' +
            '</div>' +
            renderSaveStatusSpan('prof-sec-interests') +
          '</div>' +
          '<div style="display: flex; align-items: center; gap: 10px;">' +
            '<button type="button" class="interests-card-action-btn" onclick="event.stopPropagation(); openInterestsSelectionPage()" aria-label="' + actionLabel + '">' +
              actionControlHtml +
            '</button>' +
          '</div>' +
        '</div>' +
        renderInlineErrorDiv('prof-sec-interests') +
        '<p class="interests-card-subtitle">Get specific about the things you love.</p>' +
        chipsAreaHtml +
      '</div>';
    }

    function getAlcoholDisplayLabel(val) {
      if (!val) return '';
      const opt = PARAM_METADATA.drinking.options[val];
      return opt ? opt.value : '';
    }

    function getBillsDisplayLabel(val) {
      if (!val) return '';
      const opt = PARAM_METADATA.bills.options[val];
      return opt ? opt.value : '';
    }

    function getSharingDisplayLabel(val) {
      if (!val) return '';
      const opt = PARAM_METADATA.sharing.options[val];
      return opt ? opt.value : '';
    }

    // Helpers to Merge Payloads
    function getMergedProfilePayload(updates) {
      const p = (currentUser && currentUser.profile) ? currentUser.profile : (currentUser || {});
      const birthDateStr = p.birthDate ? (typeof p.birthDate === 'string' ? p.birthDate.split('T')[0] : '1998-05-15') : '1998-05-15';
      const activeLoc = updates.location !== undefined
        ? updates.location
        : (currentSelectedLocation || p.location || null);
      const suburbs = (updates.preferredSuburbs && updates.preferredSuburbs.length > 0)
        ? updates.preferredSuburbs
        : ((activeLoc && activeLoc.suburbCode) ? [activeLoc.suburbCode] : (Array.isArray(p.preferredSuburbs) ? p.preferredSuburbs : []));

      return {
        displayName: (updates.displayName !== undefined ? updates.displayName : (p.displayName !== undefined ? p.displayName : (currentUser.name || ''))).trim(),
        gender: updates.gender !== undefined ? updates.gender : (p.gender || ''),
        preferredGender: updates.preferredGender || p.preferredGender || 'ANY',
        birthDate: updates.birthDate || birthDateStr,
        occupation: (updates.occupation !== undefined ? updates.occupation : (p.occupation || currentUser.work || 'Software Professional')).trim(),
        collegeOrCompany: (updates.collegeOrCompany !== undefined ? updates.collegeOrCompany : (p.collegeOrCompany || '')).trim(),
        bio: (updates.bio !== undefined ? updates.bio : (p.bio || '')).trim(),
        modality: updates.modality !== undefined ? updates.modality : (p.modality || ''),
        minBudget: updates.minBudget || p.minBudget || 3000,
        maxBudget: updates.maxBudget ? parseInt(updates.maxBudget, 10) : (p.maxBudget || 9500),
        moveInFlexibility: updates.moveInFlexibility || p.moveInFlexibility || 'WITHIN_1_MONTH',
        ...(activeLoc ? { location: activeLoc } : {}),
        preferredSuburbs: suburbs,
        interests: updates.interests !== undefined ? updates.interests : (p.interests || []),
        isOnboardingCompleted: typeof updates.isOnboardingCompleted === 'boolean' ? updates.isOnboardingCompleted : (currentUser.isOnboardingCompleted !== false),
        registrationWizardDismissed: typeof updates.registrationWizardDismissed === 'boolean' ? updates.registrationWizardDismissed : isRegistrationWizardDismissed(currentUser)
      };
    }

    function getMergedLifestylePayload(updates) {
      const l = currentLifestyle || {};
      const defSleep = { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' };
      const defClean = { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' };
      const defDiet = { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' };
      const defSocial = { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' };
      const defSubst = { smokingHabit: 'NON_SMOKER_STRICT', ...(l.substances?.alcoholHabit ? { alcoholHabit: l.substances.alcoholHabit } : {}) };
      const defFin = { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' };
      const defWork = { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' };
      const defHouse = { householdVibe: 'BALANCED_CASUAL', ...(l.household?.billsHabit ? { billsHabit: l.household.billsHabit } : {}), ...(l.household?.sharingHabit ? { sharingHabit: l.household.sharingHabit } : {}) };

      const mergedSubstances = { ...(l.substances || defSubst), ...(updates.substances || {}) };
      if (!mergedSubstances.alcoholHabit) delete mergedSubstances.alcoholHabit;

      const mergedHousehold = { ...(l.household || defHouse), ...(updates.household || {}) };
      if (!mergedHousehold.billsHabit) delete mergedHousehold.billsHabit;
      if (!mergedHousehold.sharingHabit) delete mergedHousehold.sharingHabit;

      return {
        sleep: { ...(l.sleep || defSleep), ...(updates.sleep || {}) },
        cleanliness: { ...(l.cleanliness || defClean), ...(updates.cleanliness || {}) },
        dietary: { ...(l.dietary || defDiet), ...(updates.dietary || {}) },
        social: { ...(l.social || defSocial), ...(updates.social || {}) },
        substances: mergedSubstances,
        financial: { ...(l.financial || defFin), ...(updates.financial || {}) },
        work: { ...(l.work || defWork), ...(updates.work || {}) },
        household: mergedHousehold
      };
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // Curated pan-India locality dataset for instant & offline place suggestions
    const LOCAL_MAP_LOCATIONS = [
      // Thiruvananthapuram
      { id: 'curated-tvm-kazhakkoottam', placeId: 'curated-tvm-kazhakkoottam', name: 'Kazhakkoottam', area: 'Kazhakkoottam', city: 'Thiruvananthapuram', displayName: 'Kazhakkoottam, Thiruvananthapuram', lat: 8.5686, lng: 76.8731, latitude: 8.5686, longitude: 76.8731, provider: 'curated', providerPlaceId: 'curated-tvm-kazhakkoottam', suburbCode: 'KAZHAKKOOTTAM' },
      { id: 'curated-tvm-technopark', placeId: 'curated-tvm-technopark', name: 'Technopark', area: 'Technopark', city: 'Thiruvananthapuram', displayName: 'Technopark, Thiruvananthapuram', lat: 8.5566, lng: 76.8820, latitude: 8.5566, longitude: 76.8820, provider: 'curated', providerPlaceId: 'curated-tvm-technopark', suburbCode: 'KAZHAKKOOTTAM' },
      { id: 'curated-tvm-kariavattom', placeId: 'curated-tvm-kariavattom', name: 'Kariavattom', area: 'Kariavattom', city: 'Thiruvananthapuram', displayName: 'Kariavattom, Thiruvananthapuram', lat: 8.5583, lng: 76.8833, latitude: 8.5583, longitude: 76.8833, provider: 'curated', providerPlaceId: 'curated-tvm-kariavattom', suburbCode: 'KARIAVATTOM' },
      { id: 'curated-tvm-sreekaryam', placeId: 'curated-tvm-sreekaryam', name: 'Sreekaryam', area: 'Sreekaryam', city: 'Thiruvananthapuram', displayName: 'Sreekaryam, Thiruvananthapuram', lat: 8.5489, lng: 76.9161, latitude: 8.5489, longitude: 76.9161, provider: 'curated', providerPlaceId: 'curated-tvm-sreekaryam', suburbCode: 'SREEKARYAM' },
      { id: 'curated-tvm-ulloor', placeId: 'curated-tvm-ulloor', name: 'Ulloor', area: 'Ulloor', city: 'Thiruvananthapuram', displayName: 'Ulloor, Thiruvananthapuram', lat: 8.5284, lng: 76.9272, latitude: 8.5284, longitude: 76.9272, provider: 'curated', providerPlaceId: 'curated-tvm-ulloor', suburbCode: 'ULLOOR' },
      { id: 'curated-tvm-pattom', placeId: 'curated-tvm-pattom', name: 'Pattom', area: 'Pattom', city: 'Thiruvananthapuram', displayName: 'Pattom, Thiruvananthapuram', lat: 8.5204, lng: 76.9406, latitude: 8.5204, longitude: 76.9406, provider: 'curated', providerPlaceId: 'curated-tvm-pattom', suburbCode: 'PATTOM' },
      { id: 'curated-tvm-kowdiar', placeId: 'curated-tvm-kowdiar', name: 'Kowdiar', area: 'Kowdiar', city: 'Thiruvananthapuram', displayName: 'Kowdiar, Thiruvananthapuram', lat: 8.5244, lng: 76.9602, latitude: 8.5244, longitude: 76.9602, provider: 'curated', providerPlaceId: 'curated-tvm-kowdiar', suburbCode: 'KOWDIAR' },
      { id: 'curated-tvm-vellayambalam', placeId: 'curated-tvm-vellayambalam', name: 'Vellayambalam', area: 'Vellayambalam', city: 'Thiruvananthapuram', displayName: 'Vellayambalam, Thiruvananthapuram', lat: 8.5135, lng: 76.9582, latitude: 8.5135, longitude: 76.9582, provider: 'curated', providerPlaceId: 'curated-tvm-vellayambalam', suburbCode: 'VELLAYAMBALAM' },
      { id: 'curated-tvm-manacaud', placeId: 'curated-tvm-manacaud', name: 'Manacaud', area: 'Manacaud', city: 'Thiruvananthapuram', displayName: 'Manacaud, Thiruvananthapuram', lat: 8.4735, lng: 76.9535, latitude: 8.4735, longitude: 76.9535, provider: 'curated', providerPlaceId: 'curated-tvm-manacaud', suburbCode: 'MANACAUD' },
      // Kochi
      { id: 'curated-cok-kakkanad', placeId: 'curated-cok-kakkanad', name: 'Kakkanad', area: 'Kakkanad', city: 'Kochi', displayName: 'Kakkanad, Kochi', lat: 10.0159, lng: 76.3419, latitude: 10.0159, longitude: 76.3419, provider: 'curated', providerPlaceId: 'curated-cok-kakkanad' },
      { id: 'curated-cok-infopark', placeId: 'curated-cok-infopark', name: 'Infopark', area: 'Infopark', city: 'Kochi', displayName: 'Infopark, Kakkanad, Kochi', lat: 10.0102, lng: 76.3612, latitude: 10.0102, longitude: 76.3612, provider: 'curated', providerPlaceId: 'curated-cok-infopark' },
      { id: 'curated-cok-edappally', placeId: 'curated-cok-edappally', name: 'Edappally', area: 'Edappally', city: 'Kochi', displayName: 'Edappally, Kochi', lat: 10.0261, lng: 76.3125, latitude: 10.0261, longitude: 76.3125, provider: 'curated', providerPlaceId: 'curated-cok-edappally' },
      { id: 'curated-cok-kaloor', placeId: 'curated-cok-kaloor', name: 'Kaloor', area: 'Kaloor', city: 'Kochi', displayName: 'Kaloor, Kochi', lat: 9.9949, lng: 76.2921, latitude: 9.9949, longitude: 76.2921, provider: 'curated', providerPlaceId: 'curated-cok-kaloor' },
      // Kozhikode
      { id: 'curated-ccj-cyberpark', placeId: 'curated-ccj-cyberpark', name: 'Cyberpark', area: 'Cyberpark', city: 'Kozhikode', displayName: 'Cyberpark, Kozhikode', lat: 11.2449, lng: 75.8336, latitude: 11.2449, longitude: 75.8336, provider: 'curated', providerPlaceId: 'curated-ccj-cyberpark' },
      { id: 'curated-ccj-mavoor', placeId: 'curated-ccj-mavoor', name: 'Mavoor Road', area: 'Mavoor Road', city: 'Kozhikode', displayName: 'Mavoor Road, Kozhikode', lat: 11.2588, lng: 75.7804, latitude: 11.2588, longitude: 75.7804, provider: 'curated', providerPlaceId: 'curated-ccj-mavoor' },
      // Bengaluru
      { id: 'curated-blr-koramangala', placeId: 'curated-blr-koramangala', name: 'Koramangala', area: 'Koramangala', city: 'Bengaluru', displayName: 'Koramangala, Bengaluru', lat: 12.9352, lng: 77.6245, latitude: 12.9352, longitude: 77.6245, provider: 'curated', providerPlaceId: 'curated-blr-koramangala' },
      { id: 'curated-blr-indiranagar', placeId: 'curated-blr-indiranagar', name: 'Indiranagar', area: 'Indiranagar', city: 'Bengaluru', displayName: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408, latitude: 12.9784, longitude: 77.6408, provider: 'curated', providerPlaceId: 'curated-blr-indiranagar' },
      { id: 'curated-blr-hsr', placeId: 'curated-blr-hsr', name: 'HSR Layout', area: 'HSR Layout', city: 'Bengaluru', displayName: 'HSR Layout, Bengaluru', lat: 12.9116, lng: 77.6389, latitude: 12.9116, longitude: 77.6389, provider: 'curated', providerPlaceId: 'curated-blr-hsr' },
      { id: 'curated-blr-whitefield', placeId: 'curated-blr-whitefield', name: 'Whitefield', area: 'Whitefield', city: 'Bengaluru', displayName: 'Whitefield, Bengaluru', lat: 12.9698, lng: 77.7500, latitude: 12.9698, longitude: 77.7500, provider: 'curated', providerPlaceId: 'curated-blr-whitefield' },
      // Chennai
      { id: 'curated-maa-sholinganallur', placeId: 'curated-maa-sholinganallur', name: 'Sholinganallur', area: 'Sholinganallur', city: 'Chennai', displayName: 'Sholinganallur, OMR, Chennai', lat: 12.9010, lng: 80.2279, latitude: 12.9010, longitude: 80.2279, provider: 'curated', providerPlaceId: 'curated-maa-sholinganallur' },
      { id: 'curated-maa-velachery', placeId: 'curated-maa-velachery', name: 'Velachery', area: 'Velachery', city: 'Chennai', displayName: 'Velachery, Chennai', lat: 12.9815, lng: 80.2180, latitude: 12.9815, longitude: 80.2180, provider: 'curated', providerPlaceId: 'curated-maa-velachery' },
      { id: 'curated-maa-adyar', placeId: 'curated-maa-adyar', name: 'Adyar', area: 'Adyar', city: 'Chennai', displayName: 'Adyar, Chennai', lat: 13.0012, lng: 80.2565, latitude: 13.0012, longitude: 80.2565, provider: 'curated', providerPlaceId: 'curated-maa-adyar' },
      // Hyderabad, Pune, Mumbai, Delhi NCR
      { id: 'curated-hyd-hitec', placeId: 'curated-hyd-hitec', name: 'HITEC City', area: 'HITEC City', city: 'Hyderabad', displayName: 'HITEC City, Hyderabad', lat: 17.4435, lng: 78.3772, latitude: 17.4435, longitude: 78.3772, provider: 'curated', providerPlaceId: 'curated-hyd-hitec' },
      { id: 'curated-pnq-hinjewadi', placeId: 'curated-pnq-hinjewadi', name: 'Hinjewadi', area: 'Hinjewadi', city: 'Pune', displayName: 'Hinjewadi, Pune', lat: 18.5913, lng: 73.7389, latitude: 18.5913, longitude: 73.7389, provider: 'curated', providerPlaceId: 'curated-pnq-hinjewadi' },
      { id: 'curated-bom-powai', placeId: 'curated-bom-powai', name: 'Powai', area: 'Powai', city: 'Mumbai', displayName: 'Powai, Mumbai', lat: 19.1176, lng: 72.9060, latitude: 19.1176, longitude: 72.9060, provider: 'curated', providerPlaceId: 'curated-bom-powai' },
      { id: 'curated-del-cybercity', placeId: 'curated-del-cybercity', name: 'Cyber City', area: 'Cyber City', city: 'Gurugram', displayName: 'Cyber City, Gurugram', lat: 28.4950, lng: 77.0895, latitude: 28.4950, longitude: 77.0895, provider: 'curated', providerPlaceId: 'curated-del-cybercity' }
    ];

    var currentSelectedLocation = null;
    var currentSelectedLocations = [];
    var onboardingSelectedLocation = null;
    var locSearchDebounceTimer = null;
    var activeLocSuggestionIndex = -1;
    var currentLocSuggestions = [];
    var activeLocSearchTarget = 'profile';

    function toNormalizedLocationObj(raw) {
      if (!raw || typeof raw !== 'object') return null;
      const area = String(raw.area || raw.name || '').trim();
      const city = String(raw.city || '').trim();
      const displayName = String(raw.displayName || [area, city].filter(Boolean).join(', ') || area).trim();
      if (!displayName) return null;
      const lat = raw.latitude !== undefined ? raw.latitude : raw.lat;
      const lng = raw.longitude !== undefined ? raw.longitude : raw.lng;
      const placeId = String(raw.providerPlaceId || raw.placeId || raw.id || '');
      return {
        id: raw.id || placeId || ('loc-' + displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')),
        placeId,
        providerPlaceId: placeId,
        provider: String(raw.provider || 'curated'),
        name: area || displayName,
        area: area || displayName,
        city,
        displayName,
        lat: typeof lat === 'number' ? lat : undefined,
        lng: typeof lng === 'number' ? lng : undefined,
        latitude: typeof lat === 'number' ? lat : undefined,
        longitude: typeof lng === 'number' ? lng : undefined,
        suburbCode: raw.suburbCode || undefined,
        needsReselect: Boolean(raw.needsReselect)
      };
    }

    function setSingleSelectedLocation(loc, target) {
      const normalized = toNormalizedLocationObj(loc);
      if (target === 'onboarding') {
        onboardingSelectedLocation = normalized;
        renderSingleLocationChip('onboarding');
        return;
      }
      currentSelectedLocation = normalized;
      currentSelectedLocations = normalized ? [normalized] : [];
      renderSelectedLocationsChips();
    }

    function initProfileLocations(profile) {
      if (profile && profile.location && typeof profile.location === 'object') {
        setSingleSelectedLocation(profile.location, 'profile');
        return;
      }
      if (profile && profile.preferredLocations && Array.isArray(profile.preferredLocations) && profile.preferredLocations.length > 0) {
        setSingleSelectedLocation(profile.preferredLocations[0], 'profile');
        return;
      }
      if (profile && profile.preferredSuburbs && profile.preferredSuburbs.length > 0) {
        const firstCode = String(profile.preferredSuburbs[0]).trim();
        const found = LOCAL_MAP_LOCATIONS.find(l => l.suburbCode === firstCode.toUpperCase() || l.area.toUpperCase() === firstCode.toUpperCase());
        if (found) {
          setSingleSelectedLocation(found, 'profile');
          return;
        }
        const name = firstCode.charAt(0).toUpperCase() + firstCode.slice(1).toLowerCase().replace(/_/g, ' ');
        setSingleSelectedLocation({
          id: 'migrated-' + firstCode.toLowerCase(),
          placeId: '',
          name,
          area: name,
          city: '',
          displayName: name,
          suburbCode: firstCode.toUpperCase(),
          needsReselect: true
        }, 'profile');
        return;
      }
      setSingleSelectedLocation(null, 'profile');
    }

    function getLocationTargetEls(target) {
      if (target === 'onboarding') {
        return {
          wrap: document.getElementById('regSelectedLocationChip'),
          dropdown: document.getElementById('regLocSuggestionsDropdown'),
          spinner: document.getElementById('regLocSearchSpinner'),
          input: document.getElementById('regLocSearchInput')
        };
      }
      return {
        wrap: document.getElementById('profSelectedLocationsChips'),
        dropdown: document.getElementById('locSuggestionsDropdown'),
        spinner: document.getElementById('locSearchSpinner'),
        input: document.getElementById('profLocSearchInput')
      };
    }

    function renderSingleLocationChip(target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      const { wrap } = getLocationTargetEls(mode);
      const loc = mode === 'onboarding' ? onboardingSelectedLocation : currentSelectedLocation;
      if (!wrap) return;

      if (!loc) {
        wrap.innerHTML = '<span style="font-size: 12px; color: var(--text-muted); font-style: italic;">No location selected yet. Search above or use your current location.</span>';
        return;
      }

      const reselectHtml = loc.needsReselect
        ? '<div class="loc-reselect-warning">We kept your previous area name, but could not verify coordinates. Please search and select your Location again.</div>'
        : '';

      wrap.innerHTML =
        '<div class="loc-chip" data-id="' + escapeHtml(loc.id) + '">' +
          '<span class="loc-chip-pin">📍</span>' +
          '<span class="loc-chip-text" title="' + escapeHtml(loc.displayName) + '">' + escapeHtml(loc.displayName) + '</span>' +
          '<button type="button" class="loc-chip-remove" onclick="removeSelectedLocation(&apos;' + escapeHtml(loc.id) + '&apos;, &apos;' + mode + '&apos;)" aria-label="Clear location">×</button>' +
        '</div>' + reselectHtml;
    }

    function renderSelectedLocationsChips() {
      renderSingleLocationChip('profile');
    }

    function removeSelectedLocation(id, target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      setSingleSelectedLocation(null, mode);
      if (mode === 'profile') {
        triggerAutoSave('prof-sec-housing', 'immediate');
      }
    }

    function handleLocSearchInput(val, target) {
      activeLocSearchTarget = target === 'onboarding' ? 'onboarding' : 'profile';
      clearTimeout(locSearchDebounceTimer);
      const query = (val || '').trim();
      const { dropdown, spinner } = getLocationTargetEls(activeLocSearchTarget);

      if (query.length < 2) {
        if (dropdown) dropdown.style.display = 'none';
        if (spinner) spinner.style.display = 'none';
        currentLocSuggestions = [];
        activeLocSuggestionIndex = -1;
        return;
      }

      if (spinner) spinner.style.display = 'block';

      locSearchDebounceTimer = setTimeout(async () => {
        await executeLocationSearch(query, activeLocSearchTarget);
      }, 300);
    }

    function handleLocSearchFocus(target) {
      activeLocSearchTarget = target === 'onboarding' ? 'onboarding' : 'profile';
      const { input, dropdown } = getLocationTargetEls(activeLocSearchTarget);
      if (input && input.value.trim().length >= 2 && currentLocSuggestions.length > 0 && dropdown) {
        dropdown.style.display = 'block';
        positionLocationDropdown(activeLocSearchTarget);
      }
    }

    async function executeLocationSearch(query, target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      activeLocSearchTarget = mode;
      const { spinner, dropdown } = getLocationTargetEls(mode);
      if (!dropdown) return;

      const qLower = query.toLowerCase();
      const localMatches = LOCAL_MAP_LOCATIONS.filter(item =>
        item.name.toLowerCase().includes(qLower) ||
        item.displayName.toLowerCase().includes(qLower)
      );

      let proxyResults = [];
      let proxyError = false;
      let degraded = false;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        const params = new URLSearchParams({ q: query });
        if (currentSelectedLocation && typeof currentSelectedLocation.latitude === 'number') {
          params.set('nearLat', String(currentSelectedLocation.latitude));
          params.set('nearLng', String(currentSelectedLocation.longitude));
        }
        const headers = {};
        if (currentToken) headers['Authorization'] = 'Bearer ' + currentToken;
        const res = await fetch('/api/v1/locations/autocomplete?' + params.toString(), {
          signal: controller.signal,
          headers
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          degraded = Boolean(data && data.degraded);
          if (data && Array.isArray(data.suggestions)) {
            proxyResults = data.suggestions.map(toNormalizedLocationObj).filter(Boolean);
          }
        } else {
          proxyError = true;
        }
      } catch (err) {
        proxyError = true;
      } finally {
        if (spinner) spinner.style.display = 'none';
      }

      const combined = [...proxyResults];
      for (const item of localMatches) {
        if (!combined.some(c => c.displayName.toLowerCase() === item.displayName.toLowerCase())) {
          combined.push(item);
        }
      }

      currentLocSuggestions = combined.slice(0, 8);
      activeLocSuggestionIndex = -1;
      renderLocationSuggestions(currentLocSuggestions, (proxyError || degraded) && currentLocSuggestions.length === 0, mode);
    }

    function renderLocationSuggestions(suggestions, hasOfflineError, target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      const { dropdown } = getLocationTargetEls(mode);
      if (!dropdown) return;

      if (hasOfflineError) {
        dropdown.innerHTML = '<div class="loc-error-item">⚠️ Location search temporarily unavailable. Try a major city/area name.</div>';
        dropdown.style.display = 'block';
        positionLocationDropdown(mode);
        return;
      }

      if (!suggestions || suggestions.length === 0) {
        dropdown.innerHTML = '<div class="loc-empty-item">No locations found</div>';
        dropdown.style.display = 'block';
        positionLocationDropdown(mode);
        return;
      }

      const activeLoc = mode === 'onboarding' ? onboardingSelectedLocation : currentSelectedLocation;
      dropdown.innerHTML = suggestions.map((item, idx) => {
        const isSelected = Boolean(
          activeLoc &&
          ((activeLoc.providerPlaceId && item.providerPlaceId && activeLoc.providerPlaceId === item.providerPlaceId) ||
            activeLoc.displayName.toLowerCase() === item.displayName.toLowerCase())
        );
        return (
          '<div class="loc-suggestion-item ' + (isSelected ? 'already-selected' : '') + '" data-index="' + idx + '" onclick="selectLocationSuggestion(' + idx + ', &apos;' + mode + '&apos;)" onmouseenter="highlightLocSuggestion(' + idx + ', &apos;' + mode + '&apos;)">' +
            '<span class="loc-sugg-icon">📍</span>' +
            '<div class="loc-sugg-content">' +
              '<div class="loc-sugg-title">' + escapeHtml(item.area || item.name) + (isSelected ? ' <span style="font-size:11px; color:var(--brand-tint-text); font-weight:700;">(Selected)</span>' : '') + '</div>' +
              '<div class="loc-sugg-subtitle">' + escapeHtml(item.displayName) + '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      dropdown.style.display = 'block';
      positionLocationDropdown(mode);
    }

    function selectLocationSuggestion(idx, target) {
      const mode = target ? (target === 'onboarding' ? 'onboarding' : 'profile') : activeLocSearchTarget;
      const item = currentLocSuggestions[idx];
      if (!item) return;

      setSingleSelectedLocation({ ...item, needsReselect: false }, mode);
      if (mode === 'profile') {
        if (currentUser && currentUser.profile) {
          currentUser.profile.location = currentSelectedLocation;
        }
        updateHeaderUser(currentUser);
        triggerAutoSave('prof-sec-housing', 'immediate');
      }

      closeLocSuggestions(mode);
      const { input } = getLocationTargetEls(mode);
      if (input) input.value = '';
    }

    function closeLocSuggestions(target) {
      const targets = target ? [target] : ['profile', 'onboarding'];
      for (const mode of targets) {
        const { dropdown } = getLocationTargetEls(mode);
        if (dropdown) dropdown.style.display = 'none';
      }
      currentLocSuggestions = [];
      activeLocSuggestionIndex = -1;
    }

    async function useCurrentLocationFor(target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      if (typeof navigator === 'undefined' || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
        showToast('Device geolocation is not available. Please search and pick an area.');
        return;
      }
      const { spinner } = getLocationTargetEls(mode);
      if (spinner) spinner.style.display = 'block';

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            const res = await fetch('/api/v1/locations/reverse?lat=' + encodeURIComponent(lat) + '&lng=' + encodeURIComponent(lng));
            if (res.ok) {
              const data = await res.json();
              if (data && data.location) {
                setSingleSelectedLocation({ ...data.location, needsReselect: false }, mode);
                if (mode === 'profile') {
                  if (currentUser && currentUser.profile) currentUser.profile.location = currentSelectedLocation;
                  updateHeaderUser(currentUser);
                  triggerAutoSave('prof-sec-housing', 'immediate');
                }
                showToast('Location set to ' + (data.location.displayName || data.location.area));
              }
            } else {
              showToast('Could not resolve current location. Please search manually.');
            }
          } catch (e) {
            showToast('Could not resolve current location. Please search manually.');
          } finally {
            if (spinner) spinner.style.display = 'none';
          }
        },
        (err) => {
          if (spinner) spinner.style.display = 'none';
          if (err && err.code === 1) {
            showToast('Location permission denied. Search and select an area manually.');
          } else {
            showToast('Unable to fetch GPS location. Search and select an area manually.');
          }
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
      );
    }

    function handleLocSearchKeydown(event, target) {
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      const { dropdown, input } = getLocationTargetEls(mode);
      if (!dropdown || dropdown.style.display === 'none') {
        if (event.key === 'ArrowDown') {
          handleLocSearchInput(input?.value || '', mode);
        }
        return;
      }

      const items = dropdown.querySelectorAll('.loc-suggestion-item');
      if (!items.length) {
        if (event.key === 'Escape') closeLocSuggestions(mode);
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        activeLocSuggestionIndex = (activeLocSuggestionIndex + 1) % items.length;
        updateActiveSuggestion(items);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        activeLocSuggestionIndex = (activeLocSuggestionIndex - 1 + items.length) % items.length;
        updateActiveSuggestion(items);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (activeLocSuggestionIndex >= 0 && activeLocSuggestionIndex < items.length) {
          selectLocationSuggestion(activeLocSuggestionIndex, mode);
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeLocSuggestions(mode);
      }
    }

    function highlightLocSuggestion(idx, target) {
      activeLocSuggestionIndex = idx;
      const mode = target === 'onboarding' ? 'onboarding' : 'profile';
      const { dropdown } = getLocationTargetEls(mode);
      if (dropdown) {
        const items = dropdown.querySelectorAll('.loc-suggestion-item');
        updateActiveSuggestion(items);
      }
    }

    function updateActiveSuggestion(items) {
      items.forEach((el, i) => {
        if (i === activeLocSuggestionIndex) {
          el.classList.add('active');
          el.scrollIntoView({ block: 'nearest' });
        } else {
          el.classList.remove('active');
        }
      });
    }

    function positionLocationDropdown(target) {
      const mode = target === 'onboarding' ? 'onboarding' : activeLocSearchTarget;
      const { input, dropdown } = getLocationTargetEls(mode);
      if (!input || !dropdown || dropdown.style.display === 'none') return;

      const rect = input.getBoundingClientRect();
      const vh = window.innerHeight;
      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;

      const minBelowSpace = 180;
      const openUpward = spaceBelow < minBelowSpace && spaceAbove > spaceBelow;

      dropdown.style.boxSizing = 'border-box';
      dropdown.style.width = '100%';
      dropdown.style.maxWidth = 'calc(100vw - 24px)';

      if (openUpward) {
        dropdown.style.top = 'auto';
        dropdown.style.bottom = 'calc(100% + 4px)';
        dropdown.style.maxHeight = Math.max(120, Math.min(260, spaceAbove - 20)) + 'px';
      } else {
        dropdown.style.bottom = 'auto';
        dropdown.style.top = 'calc(100% + 4px)';
        dropdown.style.maxHeight = Math.max(120, Math.min(280, spaceBelow - 20)) + 'px';
      }
    }

    window.addEventListener('resize', positionLocationDropdown, { passive: true });
    window.addEventListener('scroll', positionLocationDropdown, { passive: true, capture: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', positionLocationDropdown);
      window.visualViewport.addEventListener('scroll', positionLocationDropdown);
    }
    document.addEventListener('click', (e) => {
      const searchWrap = document.getElementById('locSearchWrap');
      const regSearchWrap = document.getElementById('regLocSearchWrap');
      const insideProfile = searchWrap && typeof searchWrap.contains === 'function' && searchWrap.contains(e.target);
      const insideOnboarding = regSearchWrap && typeof regSearchWrap.contains === 'function' && regSearchWrap.contains(e.target);
      if (!insideProfile && !insideOnboarding) {
        closeLocSuggestions();
      }
    });

    // Shared Subsection Auto-Save Configurations (Profile & Room)
    async function executeProfilePut(payload, ctx) {
      if (!currentToken) throw new Error('Please sign in first');
      const res = await fetch('/api/v1/profiles/me', {
        method: 'PUT',
        headers: { 'Authorization': 'Bearer ' + currentToken, 'Content-Type': 'application/json' },
        body: JSON.stringify(getMergedProfilePayload(payload)),
        signal: ctx && ctx.signal,
        keepalive: Boolean(ctx && ctx.keepalive)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || err.title || 'Validation error');
      }
      const saved = await res.json().catch(() => null);
      if (saved && currentUser) {
        currentUser.profile = { ...(currentUser.profile || {}), ...saved };
        currentUser.name = saved.displayName || '';
        if (saved.occupation !== undefined) currentUser.work = saved.occupation;
        currentUser.modality = saved.modality || '';
        if (saved.modality) {
          selectedModality = saved.modality;
        }
        updateHeaderUser(currentUser);
        refreshInterestMissingHighlightsInPlace();
      }
      return saved;
    }

    async function executeLifestylePut(payload, ctx) {
      if (!currentToken) throw new Error('Please sign in first');
      const res = await fetch('/api/v1/lifestyle/me', {
        method: 'PUT',
        headers: { 'Authorization': 'Bearer ' + currentToken, 'Content-Type': 'application/json' },
        body: JSON.stringify(getMergedLifestylePayload(payload)),
        signal: ctx && ctx.signal,
        keepalive: Boolean(ctx && ctx.keepalive)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || err.title || 'Validation error');
      }
      const saved = await res.json().catch(() => null);
      if (saved) currentLifestyle = { ...(currentLifestyle || {}), ...saved };
      return saved;
    }

    async function executeRoomPut(updates, ctx) {
      if (!currentToken) throw new Error('Please sign in first');
      const res = await fetch('/api/v1/profiles/me/room', {
        method: 'PUT',
        headers: { 'Authorization': 'Bearer ' + currentToken, 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
        signal: ctx && ctx.signal,
        keepalive: Boolean(ctx && ctx.keepalive)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.title || 'Failed to save room details');
      }
      currentRoom = data.room || data;
      return currentRoom;
    }

    function ensureAutoSaveForSection(sectionId) {
      switch (sectionId) {
        case 'prof-sec-basics':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              displayName: (document.getElementById('profBasicsName')?.value || '').trim(),
              gender: document.getElementById('profBasicsGender')?.value || '',
              birthDate: document.getElementById('profBasicsBirthDate')?.value || ''
            }),
            validate: (raw) => {
              const valid = {};
              const errors = [];
              if (raw.displayName) valid.displayName = raw.displayName;
              else {
                if (currentUser && currentUser.profile && currentUser.profile.displayName) {
                  valid.displayName = '';
                }
                errors.push('Please enter your full name.');
              }
              if (raw.gender !== undefined) valid.gender = raw.gender;
              if (raw.birthDate) {
                const ageYears = Math.floor((Date.now() - Date.parse(raw.birthDate)) / (365.25 * 24 * 3600 * 1000));
                if (Number.isFinite(ageYears) && ageYears >= 18) valid.birthDate = raw.birthDate;
                else errors.push('Date of birth must be 18+.');
              } else {
                errors.push('Please select your date of birth.');
              }
              return { validPayload: valid, errorMessage: errors.join(' ') };
            },
            saveFn: async (valid, ctx) => {
              const profileUpdates = {};
              if (valid.displayName !== undefined) profileUpdates.displayName = valid.displayName;
              if (valid.gender !== undefined) profileUpdates.gender = valid.gender;
              if (valid.birthDate !== undefined) profileUpdates.birthDate = valid.birthDate;
              if (!currentUser.profile || Object.keys(profileUpdates).length > 0) {
                await executeProfilePut(profileUpdates, ctx);
              }
            },
            onSuccess: (valid) => {
              const nameEl = document.getElementById('myProfName');
              const displayName = (valid.displayName || (currentUser && currentUser.name) || '').trim();
              if (nameEl && valid.displayName && currentUser && currentUser.profile) {
                const age = currentUser.profile.birthDate ? Math.max(18, Math.floor((Date.now() - new Date(currentUser.profile.birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000))) : '';
                nameEl.textContent = valid.displayName + (age ? ', ' + age : '');
              }
              const mediaWrap = document.getElementById('profileAvatarMedia');
              if (mediaWrap && currentUser && !isLocalProfilePhotoPath(currentUser.avatar)) {
                mediaWrap.innerHTML = renderProfileAvatarMediaHtml(currentUser.avatar, displayName, 'myProfAvatar');
              }
              updateHeaderUser(currentUser);
              syncProfileProgressUiInPlace();
              refreshInterestMissingHighlightsInPlace();
            }
          });
        case 'prof-sec-about':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              occupation: (document.getElementById('profAboutOccupation')?.value || '').trim(),
              collegeOrCompany: (document.getElementById('profAboutCompany')?.value || '').trim(),
              bio: (document.getElementById('profAboutBio')?.value || '').trim()
            }),
            saveFn: async (valid, ctx) => {
              await executeProfilePut(valid, ctx);
              if (currentUser && valid.occupation !== undefined) currentUser.work = valid.occupation;
            },
            onSuccess: () => syncProfileProgressUiInPlace()
          });
        case 'prof-sec-housing':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => {
              const rawBudget = (document.getElementById('profHousingBudget')?.value || '').trim();
              const activeLoc = currentSelectedLocation;
              const suburbs = activeLoc && activeLoc.suburbCode
                ? [activeLoc.suburbCode]
                : [];
              return {
                modality: document.getElementById('profHousingModality')?.value,
                preferredGender: document.getElementById('profHousingPrefGender')?.value,
                moveInFlexibility: document.getElementById('profHousingFlexibility')?.value,
                maxBudgetRaw: rawBudget,
                ...(activeLoc ? { location: activeLoc } : {}),
                preferredSuburbs: suburbs
              };
            },
            validate: (raw) => {
              const valid = {
                modality: raw.modality,
                preferredGender: raw.preferredGender,
                moveInFlexibility: raw.moveInFlexibility,
                ...(raw.location ? { location: raw.location } : {}),
                preferredSuburbs: raw.preferredSuburbs
              };
              let errorMessage = '';
              if (raw.maxBudgetRaw !== '') {
                const parsed = Number(raw.maxBudgetRaw);
                if (Number.isFinite(parsed) && parsed >= 2000 && parsed <= 35000) {
                  valid.maxBudget = Math.round(parsed);
                } else {
                  errorMessage = 'Max monthly rent must be between ₹2,000 and ₹35,000.';
                }
              }
              return { validPayload: valid, errorMessage };
            },
            saveFn: async (valid, ctx) => {
              await executeProfilePut(valid, ctx);
              if (currentUser && currentUser.profile) {
                currentUser.profile.location = currentSelectedLocation;
                updateHeaderUser(currentUser);
              }
            },
            onSuccess: () => {
              syncProfileProgressUiInPlace();
              refreshInterestMissingHighlightsInPlace();
              loadFeed().catch(() => {});
            }
          });
        case 'prof-sec-lifestyle':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => ({
              sleep: { sleepPattern: document.getElementById('profLifeSleep')?.value || 'FLEXIBLE' },
              cleanliness: { cleanlinessLevel: document.getElementById('profLifeClean')?.value || 'MODERATE' },
              dietary: { dietType: document.getElementById('profLifeDiet')?.value || 'NON_VEGETARIAN' },
              substances: {
                smokingHabit: document.getElementById('profLifeSmoke')?.value || 'NON_SMOKER_STRICT',
                alcoholHabit: document.getElementById('profLifeAlcohol')?.value || ''
              }
            }),
            saveFn: async (valid, ctx) => {
              await executeLifestylePut(valid, ctx);
            },
            onSuccess: () => {
              syncProfileProgressUiInPlace();
              refreshInterestMissingHighlightsInPlace();
              loadFeed().catch(() => {});
            }
          });
        case 'prof-sec-hosting':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => {
              const vibe = document.getElementById('profHostVibe')?.value || 'BALANCED_CASUAL';
              const guest = document.getElementById('profHostGuest')?.value || 'OCCASIONAL_FRIENDS';
              const bills = document.getElementById('profHostBills')?.value || '';
              const sharing = document.getElementById('profHostSharing')?.value || '';
              return {
                social: {
                  guestFrequency: guest,
                  partyPreference: vibe === 'SOCIALLY_ACTIVE' ? 'FREQUENT' : 'NEVER_AT_HOME'
                },
                household: {
                  householdVibe: vibe,
                  billsHabit: bills,
                  sharingHabit: sharing
                }
              };
            },
            saveFn: async (valid, ctx) => {
              await executeLifestylePut(valid, ctx);
            },
            onSuccess: () => syncProfileProgressUiInPlace()
          });
        case 'prof-sec-interests':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => ({ interests: Array.from(tempSelectedInterests) }),
            saveFn: async (valid, ctx) => {
              await executeProfilePut({ interests: valid.interests }, ctx);
              if (currentUser) {
                if (!currentUser.profile) currentUser.profile = {};
                currentUser.profile.interests = valid.interests;
              }
            },
            onSuccess: () => syncProfileProgressUiInPlace()
          });
        case 'room-sec-availability':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => ({
              roomAvailable: Boolean(currentRoom && currentRoom.roomAvailable === true)
            }),
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-building':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              propertyType: document.getElementById('roomPropertyType')?.value || '',
              configuration: document.getElementById('roomConfiguration')?.value || '',
              locationLocality: (document.getElementById('roomLocationLocality')?.value || '').trim(),
              locationCity: (document.getElementById('roomLocationCity')?.value || '').trim()
            }),
            validate: (raw) => {
              const valid = {};
              if (raw.propertyType) valid.propertyType = raw.propertyType;
              if (raw.configuration) valid.configuration = raw.configuration;
              if (raw.locationLocality !== undefined) valid.locationLocality = raw.locationLocality;
              if (raw.locationCity !== undefined) valid.locationCity = raw.locationCity;
              return { validPayload: valid, errorMessage: '' };
            },
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-rent-terms':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              rentRaw: (document.getElementById('roomDetailsRent')?.value || '').trim(),
              depositRaw: (document.getElementById('roomDetailsDeposit')?.value || '').trim(),
              maintRaw: (document.getElementById('roomMaintenanceCharges')?.value || '').trim(),
              utilityBilling: document.getElementById('roomUtilityBilling')?.value || '',
              availableFrom: document.getElementById('roomDetailsAvailableFrom')?.value || '',
              minStayRaw: (document.getElementById('roomMinimumStayMonths')?.value || '').trim()
            }),
            validate: (raw) => {
              const valid = {};
              const errors = [];
              if (raw.rentRaw !== '') {
                const rent = Number(raw.rentRaw);
                if (Number.isFinite(rent) && rent > 0) valid.monthlyRent = rent;
                else errors.push('Monthly rent must be greater than 0.');
              }
              if (raw.depositRaw !== '') {
                const dep = Number(raw.depositRaw);
                if (Number.isFinite(dep) && dep >= 0) valid.securityDeposit = dep;
                else errors.push('Security deposit cannot be negative.');
              }
              if (raw.maintRaw !== '') {
                const maint = Number(raw.maintRaw);
                if (Number.isFinite(maint) && maint >= 0) valid.maintenanceCharges = maint;
                else errors.push('Maintenance charges cannot be negative.');
              }
              if (raw.utilityBilling) valid.utilityBilling = raw.utilityBilling;
              if (raw.availableFrom) valid.availableFrom = raw.availableFrom;
              if (raw.minStayRaw !== '') {
                const minStay = Number(raw.minStayRaw);
                if (Number.isInteger(minStay) && minStay >= 1) valid.minimumStayMonths = minStay;
                else errors.push('Minimum stay must be a whole number of at least 1 month.');
              }
              return { validPayload: valid, errorMessage: errors.join(' ') };
            },
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-occupancy':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              maxRaw: (document.getElementById('roomMaxOccupants')?.value || '').trim(),
              bedsRaw: (document.getElementById('roomBedsAvailable')?.value || '').trim()
            }),
            validate: (raw) => {
              const valid = {};
              const errors = [];
              let effectiveMax = currentRoom && typeof currentRoom.maxOccupants === 'number' ? currentRoom.maxOccupants : undefined;
              if (raw.maxRaw !== '') {
                const m = Number(raw.maxRaw);
                if (Number.isInteger(m) && m >= 2) {
                  valid.maxOccupants = m;
                  effectiveMax = m;
                } else {
                  errors.push('Preferred max occupants must be a whole number of at least 2.');
                }
              }
              if (raw.bedsRaw !== '') {
                const b = Number(raw.bedsRaw);
                if (!Number.isInteger(b) || b < 1) {
                  errors.push('Beds available must be a whole number of at least 1.');
                } else if (typeof effectiveMax === 'number' && b > effectiveMax) {
                  errors.push('Beds available cannot exceed preferred max occupants.');
                } else {
                  valid.bedsAvailable = b;
                }
              }
              return { validPayload: valid, errorMessage: errors.join(' ') };
            },
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-house-rules':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 800,
            getPayload: () => ({
              entryTimeType: document.getElementById('roomEntryTimeType')?.value || '',
              entryCurfewTime: (document.getElementById('roomEntryCurfewTime')?.value || '').trim(),
              noticeRaw: (document.getElementById('roomNoticePeriodValue')?.value || '').trim(),
              noticePeriodUnit: document.getElementById('roomNoticePeriodUnit')?.value || 'MONTHS'
            }),
            validate: (raw) => {
              const valid = {};
              const errors = [];
              if (raw.entryTimeType === 'NONE') {
                valid.entryTimeType = 'NONE';
              } else if (raw.entryTimeType === 'CURFEW') {
                if (raw.entryCurfewTime) {
                  valid.entryTimeType = 'CURFEW';
                  valid.entryCurfewTime = raw.entryCurfewTime;
                } else {
                  errors.push('Please select the curfew time.');
                }
              }
              if (raw.noticeRaw !== '') {
                const nVal = Number(raw.noticeRaw);
                if (Number.isInteger(nVal) && nVal >= 0) {
                  valid.noticePeriodValue = nVal;
                  valid.noticePeriodUnit = raw.noticePeriodUnit || 'MONTHS';
                } else {
                  errors.push('Notice period must be a non-negative whole number.');
                }
              }
              return { validPayload: valid, errorMessage: errors.join(' ') };
            },
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-furnishing':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => ({ furnishings: Array.from(tempSelectedFurnishings) }),
            saveFn: async (valid, ctx) => { await executeRoomPut({ furnishings: valid.furnishings }, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        case 'room-sec-parking':
          return ensureAutoSaveController(sectionId, {
            debounceMs: 0,
            getPayload: () => ({}),
            saveFn: async (valid, ctx) => { await executeRoomPut(valid, ctx); },
            onSuccess: () => {
              syncRoomProgressUiInPlace();
              loadConversations().catch(() => {});
              loadFeed().catch(() => {});
            }
          });
        default:
          return null;
      }
    }

    async function autoSaveRoomFields(sectionId, updates) {
      const ctrl = ensureAutoSaveForSection(sectionId);
      if (ctrl) {
        return ctrl.saveNow({ force: true, payloadOverride: updates, skipValidate: true });
      }
      return false;
    }

    async function saveProfileBasics() { return ensureAutoSaveForSection('prof-sec-basics').saveNow({ force: true }); }
    async function saveProfileAbout() { return ensureAutoSaveForSection('prof-sec-about').saveNow({ force: true }); }
    async function saveProfileHousing() { return ensureAutoSaveForSection('prof-sec-housing').saveNow({ force: true }); }
    async function saveProfileLifestyle() { return ensureAutoSaveForSection('prof-sec-lifestyle').saveNow({ force: true }); }
    async function saveProfileHosting() { return ensureAutoSaveForSection('prof-sec-hosting').saveNow({ force: true }); }

    async function saveProfileTrust() {
      const email = document.getElementById('profTrustEmail')?.value.trim();
      const type = document.getElementById('profTrustType')?.value || 'CORPORATE';
      if (!email) {
        alert('Please enter your official institutional or company email.');
        return;
      }
      try {
        const reqRes = await fetch('/api/v1/auth/institution/verify-request', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ institutionType: type, institutionName: 'Technopark/CET', email })
        });
        const reqData = await reqRes.json();
        if (reqData.previewToken) {
          await fetch('/api/v1/auth/institution/verify-confirm', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ token: reqData.previewToken })
          });
          showToast('Trust badge verified successfully! ⭐');
          await loadUserProfile();
          renderProfileView();
        } else {
          showToast('Verification link sent to ' + email + ' ✉️');
        }
      } catch (e) {
        showToast('Verification request failed: ' + e.message);
      }
    }

    // Centralised Profile Management Screen
    function renderProfileView() {
      const container = document.getElementById('profileContainer');
      const viewProfile = document.getElementById('view-profile');
      if (!container) return;

      if (!currentToken) {
        if (viewProfile) viewProfile.classList.add('auth-center-panel');
        container.classList.add('auth-center-wrap');
        // GUEST: Render Login Gateway Card
        container.innerHTML = 
          '<div class="login-container">' +
            '<div id="loginAlertBox" style="display: none; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0 0 14px 0; font-weight: 600; text-align: left;"></div>' +
            '<div style="margin-bottom: 14px;">' +
              '<input type="tel" id="loginPhoneInput" placeholder="Phone number" aria-label="Phone number" autocomplete="tel" style="width: 100%; min-height: 48px; padding: 12px 14px; border: 1.5px solid var(--border); border-radius: 12px; font-size: 15px; font-weight: 600; box-sizing: border-box;">' +
            '</div>' +
            '<div id="loginOtpGroup" style="display: none; text-align: left; margin-bottom: 14px;">' +
              '<label for="loginOtpInput" style="font-size: 13px; font-weight: 700; color: var(--text); display: block; margin-bottom: 6px;">' +
                'Enter 6-Digit OTP Code' +
              '</label>' +
              '<input type="text" id="loginOtpInput" value="123456" placeholder="123456" maxlength="6" style="width: 100%; padding: 12px 14px; border: 1.5px solid var(--primary); border-radius: 12px; font-size: 18px; font-weight: 800; letter-spacing: 4px; text-align: center; box-sizing: border-box;">' +
              '<p style="font-size: 12px; color: var(--primary-dark); margin-top: 6px;">✔ Universal dev OTP code is <code>123456</code></p>' +
            '</div>' +
            '<button class="btn btn-primary" id="btnLoginAction" style="width: 100%; min-height: 48px; padding: 14px; font-size: 15px; font-weight: 800; border-radius: 12px; justify-content: center;" onclick="handleLoginSubmit()">' +
              'Send OTP Code →' +
            '</button>' +
            '<div style="margin-top: 20px; border-top: 1px solid var(--border); padding-top: 18px;">' +
              '<p style="font-size: 12px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px;">' +
                '⚡ Quick Sign In as Demo Persona' +
              '</p>' +
              '<div class="login-persona-grid">' +
                '<div class="login-persona-chip" onclick="quickLoginPersona(&apos;adarsh&apos;)">' +
                  '<img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80" alt="Adarsh">' +
                  '<div>' +
                    '<div class="name">Adarsh Nair</div>' +
                    '<div class="role">Complete • Has Room (M1)</div>' +
                  '</div>' +
                '</div>' +
                '<div class="login-persona-chip" onclick="quickLoginPersona(&apos;kiran&apos;)">' +
                  '<img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80" alt="Kiran">' +
                  '<div>' +
                    '<div class="name">Kiran Kumar</div>' +
                    '<div class="role" style="color: #D97706; font-weight: 700;">⚠️ Incomplete Reg</div>' +
                  '</div>' +
                '</div>' +
                '<div class="login-persona-chip" onclick="quickLoginPersona(&apos;rahul&apos;)">' +
                  '<img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80" alt="Rahul">' +
                  '<div>' +
                    '<div class="name">Rahul Pillai</div>' +
                    '<div class="role">Complete • Relocating (M3)</div>' +
                  '</div>' +
                '</div>' +
                '<div class="login-persona-chip" onclick="quickLoginPersona(&apos;anjali&apos;)">' +
                  '<img src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=100&q=80" alt="Anjali">' +
                  '<div>' +
                    '<div class="name">Anjali Krishna</div>' +
                    '<div class="role">Complete • Team-Up (M4)</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
        return;
      }

      if (viewProfile) viewProfile.classList.remove('auth-center-panel');
      container.classList.remove('auth-center-wrap');

      // LOGGED IN: Centralised Profile Management
      const prof = (currentUser && currentUser.profile) ? currentUser.profile : (currentUser || {});
      initProfileLocations(prof);
      const l = currentLifestyle || {};
      const comp = calculateProfileCompletion(currentUser, currentLifestyle);
      const isComplete = currentUser.isOnboardingCompleted;
      const birthDateStr = prof.birthDate ? (typeof prof.birthDate === 'string' ? prof.birthDate.split('T')[0] : '1998-05-15') : '1998-05-15';

      // 1. Top Header or Incomplete Banner
      let topHtml = '';
      if (!isComplete && !isRegistrationWizardDismissed(currentUser)) {
        topHtml = 
          '<div style="background: white; border: 1.5px solid #FCD34D; border-radius: 20px; padding: 22px; box-shadow: 0 4px 16px rgba(245, 158, 11, 0.08);">' +
            '<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">' +
              '<div style="display: inline-flex; align-items: center; gap: 6px; background: #FEF3C7; color: #92400E; font-size: 12px; font-weight: 800; padding: 4px 12px; border-radius: 20px;">' +
                '⚠️ Registration Incomplete' +
              '</div>' +
              '<span style="font-size: 13px; font-weight: 700; color: var(--text-muted);">' + (currentUser.phone || '') + '</span>' +
            '</div>' +
            '<h2 style="font-size: 20px; font-weight: 900; color: var(--text); margin-bottom: 6px;">' +
              'Complete Your Registration 🚀' +
            '</h2>' +
            '<p style="font-size: 13px; color: var(--text-muted); line-height: 1.45; margin-bottom: 14px;">' +
              'Your phone is verified! Complete your core living preferences to unlock swiping right (LIKE), matching, and messaging.' +
            '</p>' +
            '<div style="display: flex; gap: 10px; flex-wrap: wrap;">' +
              '<button class="btn btn-primary" style="flex: 1 1 180px; padding: 13px; font-size: 14px; font-weight: 800; border-radius: 12px; justify-content: center;" onclick="startNewRegistration()">' +
                'Complete via Wizard (1 min) →' +
              '</button>' +
              '<button class="btn btn-outline" style="flex: 1 1 140px; border-radius: 12px; font-size: 13px; padding: 13px; justify-content: center;" onclick="dismissRegistrationWizard({ stayOnProfile: true, scrollToSection: &apos;prof-sec-basics&apos; })">' +
                'I&apos;ll do this later' +
              '</button>' +
            '</div>' +
          '</div>';
      } else {
        const displayName = currentUser.name || prof.displayName || 'Buddy Member';
        let userAge = null;
        if (typeof prof.age === 'number' && !isNaN(prof.age) && prof.age > 0) {
          userAge = prof.age;
        } else if (birthDateStr) {
          const bd = new Date(birthDateStr);
          if (!isNaN(bd.getTime())) {
            const today = new Date();
            let computed = today.getFullYear() - bd.getFullYear();
            const m = today.getMonth() - bd.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) {
              computed--;
            }
            if (computed > 0) userAge = computed;
          }
        }
        const nameAndAge = displayName + (userAge ? ', ' + userAge : '');

        let locationText = '';
        if (currentSelectedLocation && (currentSelectedLocation.displayName || currentSelectedLocation.area)) {
          locationText = currentSelectedLocation.displayName;
        } else if (prof.location && (prof.location.displayName || prof.location.area)) {
          locationText = prof.location.displayName || [prof.location.area, prof.location.city].filter(Boolean).join(', ');
        } else if (prof.preferredSuburbs && prof.preferredSuburbs.length > 0) {
          locationText = formatSuburbLabel(prof.preferredSuburbs[0]);
        } else {
          locationText = 'Set Location';
        }

        const isVerified = Boolean(prof.verificationBadge && prof.verificationBadge !== 'UNVERIFIED');
        const verifyMark = isVerified ? '<span class="verify-icon" title="Verified Member" style="vertical-align: middle;">✔</span>' : '';

        topHtml = 
          '<div class="profile-header-card" id="profileHeaderCard">' +
            '<button type="button" id="profileAvatarTrigger" class="profile-avatar-wrap profile-avatar-btn" onclick="openProfilePhotoPicker()" aria-label="Change profile photo" title="Tap to change profile photo">' +
              '<span id="profileAvatarMedia">' + renderProfileAvatarMediaHtml(currentUser.avatar, displayName, 'myProfAvatar') + '</span>' +
              '<span class="profile-avatar-badge-btn" aria-hidden="true">' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
              '</span>' +
            '</button>' +
            '<input type="file" id="profilePhotoInput" accept="image/jpeg,image/png,image/webp,image/gif" style="display: none;" onchange="handleProfilePhotoSelected(event)">' +
            '<div class="profile-header-details">' +
              '<div class="profile-name-row">' +
                '<h2 id="myProfName" class="profile-name-title">' + nameAndAge + '</h2>' +
                verifyMark +
              '</div>' +
              '<div class="profile-location-text">' +
                '📍 ' + locationText +
              '</div>' +
              '<div id="interestErr_photo" class="interest-field-error" style="display: none;"></div>' +
            '</div>' +
          '</div>';
      }

      // 2. Profile Strength Card
      const completionHtml = 
        '<div class="profile-change-card">' +
          '<div class="profile-change-header">' +
            '<div class="profile-change-title-group">' +
              '<span class="profile-change-title">Profile Strength</span>' +
              '<span id="profileStrengthPctBadge" class="profile-change-badge">' + comp.percentage + '%</span>' +
            '</div>' +
            '<button class="profile-change-btn" onclick="navigateTab(&apos;profile-completion&apos;)" title="View Breakdown" aria-label="View Profile Strength Breakdown">' +
              '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M5 12h14M12 5l7 7-7 7"/>' +
              '</svg>' +
            '</button>' +
          '</div>' +
          '<div id="profileStrengthBarWrap" class="profile-change-progress-bg" role="progressbar" aria-valuenow="' + comp.percentage + '" aria-valuemin="0" aria-valuemax="100" aria-label="Profile Strength">' +
            '<div id="profileStrengthBarFill" class="profile-change-progress-fill" style="width: ' + comp.percentage + '%;"></div>' +
          '</div>' +
        '</div>';

      // 3. Quick Section Jump Pills
      const quickJumpHtml = 
        '<div style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none;">' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-basics&apos;)">🪪 Basic</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-about&apos;)">💼 Professional Life</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-housing&apos;)">🏡 Housing</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-room-entry&apos;)">🏠 Room</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-lifestyle&apos;)">🌿 Lifestyle</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-hosting&apos;)">🎉 Hosting</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-interests&apos;)">🎯 Interests</button>' +
          '<button class="quick-jump-pill" onclick="jumpToSection(&apos;prof-sec-trust&apos;)">⭐ Get verified</button>' +
        '</div>';

      // 4. Section Cards + Minimal Log out / Delete profile actions
      const sectionsHtml = 
        // ROOM ENTRY CARD (HIGHLIGHTED ABOVE BASIC)
        renderProfileRoomEntryCard() +

        // SECTION 1: BASICS
        '<div class="profile-card" id="prof-sec-basics">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🪪</span> <span>Basic</span>' +
              '</div>' +
              renderSaveStatusSpan('prof-sec-basics') +
            '</div>' +
            '<span id="ring-slot-prof-sec-basics">' + renderSectionProgressRing(comp.sections.basics) + '</span>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 12px;">' +
            '<label for="profBasicsName" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Full Name</label>' +
            '<input type="text" id="profBasicsName" value="' + escapeHtml(prof.displayName !== undefined ? prof.displayName : (currentUser.name || '')) + '" oninput="triggerAutoSave(&apos;prof-sec-basics&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;prof-sec-basics&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '<div id="interestErr_displayName" class="interest-field-error" style="display: none;"></div>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 12px;">' +
            '<input type="hidden" id="profBasicsGender" value="' + escapeHtml(prof.gender || '') + '">' +
            renderOverviewRowHtml('profGender', 'Gender', getGenderDisplayLabel(prof.gender || ''), 'Basic') +
            '<div id="interestErr_gender" class="interest-field-error" style="display: none;"></div>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 4px;">' +
            '<label for="profBasicsBirthDate" style="font-size: 12.5px; font-weight: 700; color: var(--text); display: block; margin-bottom: 4px;">Date of Birth (18+)</label>' +
            '<input type="date" id="profBasicsBirthDate" value="' + birthDateStr + '" onchange="triggerAutoSave(&apos;prof-sec-basics&apos;, &apos;immediate&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13px; background: white;">' +
          '</div>' +
          renderInlineErrorDiv('prof-sec-basics') +
        '</div>' +

        // SECTION 2: PROFESSIONAL LIFE
        '<div class="profile-card" id="prof-sec-about">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>💼</span> <span>Professional Life</span>' +
              '</div>' +
              renderSaveStatusSpan('prof-sec-about') +
            '</div>' +
            '<span id="ring-slot-prof-sec-about">' + renderSectionProgressRing(comp.sections.about) + '</span>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 12px;">' +
            '<label for="profAboutOccupation" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Occupation / Role</label>' +
            '<input type="text" id="profAboutOccupation" value="' + (prof.occupation || currentUser.work || '') + '" placeholder="e.g. Senior Backend Engineer" oninput="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 12px;">' +
            '<label for="profAboutCompany" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Company or University</label>' +
            '<input type="text" id="profAboutCompany" value="' + (prof.collegeOrCompany || '') + '" placeholder="e.g. TCS Technopark Phase I / CET" oninput="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 4px;">' +
            '<label for="profAboutBio" style="font-size: 12.5px; font-weight: 700; color: var(--text);">About Me / Bio</label>' +
            '<textarea id="profAboutBio" rows="3" placeholder="Tell potential flatmates about your work rhythm, cleanliness habits, hobbies..." oninput="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;prof-sec-about&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13px; font-family: inherit; resize: vertical; background: white;">' + (prof.bio || '') + '</textarea>' +
          '</div>' +
          renderInlineErrorDiv('prof-sec-about') +
        '</div>' +

        // SECTION 3: HOUSING & CRITERIA
        '<div class="profile-card" id="prof-sec-housing">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🏡</span> <span>Housing & Living Criteria</span>' +
              '</div>' +
              renderSaveStatusSpan('prof-sec-housing') +
            '</div>' +
            '<span id="ring-slot-prof-sec-housing">' + renderSectionProgressRing(comp.sections.housing) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 12px;">' +
            '<input type="hidden" id="profHousingModality" value="' + escapeHtml(prof.modality || '') + '">' +
            renderOverviewRowHtml('profModality', 'Living Modality', getModalityDisplayLabel(prof.modality || ''), 'Housing Criteria') +
            '<div id="interestErr_modality" class="interest-field-error" style="display: none;"></div>' +
            '<div id="profModalityGateContainer">' + renderModalityGateHtml() + '</div>' +
            '<input type="hidden" id="profHousingPrefGender" value="' + (prof.preferredGender || 'ANY') + '">' +
            renderOverviewRowHtml('profHousingPrefGender', 'Preferred Gender', getGenderPrefDisplayLabel(prof.preferredGender || 'ANY'), 'Housing Criteria') +
            '<input type="hidden" id="profHousingFlexibility" value="' + (prof.moveInFlexibility || 'WITHIN_1_MONTH') + '">' +
            renderOverviewRowHtml('profFlexibility', 'Move-in Flexibility', getFlexibilityDisplayLabel(prof.moveInFlexibility || 'WITHIN_1_MONTH'), 'Housing Criteria') +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 12px;">' +
            '<label for="profHousingBudget" style="font-size: 12.5px; font-weight: 700; color: var(--text); display: block; margin-bottom: 4px;">Max Monthly Rent (₹)</label>' +
            '<input type="number" id="profHousingBudget" value="' + (prof.maxBudget || 9500) + '" step="500" min="2000" max="35000" oninput="triggerAutoSave(&apos;prof-sec-housing&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;prof-sec-housing&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 4px; position: relative;">' +
            '<label for="profLocSearchInput" style="font-size: 12.5px; font-weight: 700; color: var(--text); margin-bottom: 6px; display: block;">' +
              '<span>Location</span>' +
            '</label>' +
            '<div class="loc-search-wrap" id="locSearchWrap">' +
              '<div style="position: relative; display: flex; align-items: center;">' +
                '<span style="position: absolute; left: 11px; font-size: 13px; color: var(--text-muted); pointer-events: none;">🔍</span>' +
                '<input type="text" id="profLocSearchInput" class="loc-search-input" placeholder="Search area, neighbourhood or city (e.g. Koramangala, Kakkanad, Kazhakkoottam)..." autocomplete="off" oninput="handleLocSearchInput(this.value, &apos;profile&apos;)" onkeydown="handleLocSearchKeydown(event, &apos;profile&apos;)" onfocus="handleLocSearchFocus(&apos;profile&apos;)">' +
                '<div id="locSearchSpinner" class="loc-spinner" style="display: none;"></div>' +
              '</div>' +
              '<div id="locSuggestionsDropdown" class="loc-suggestions-dropdown" style="display: none;" role="listbox"></div>' +
            '</div>' +
            '<button type="button" class="loc-gps-btn" onclick="useCurrentLocationFor(&apos;profile&apos;)">📍 Use current location</button>' +
            '<div id="profSelectedLocationsChips" class="selected-loc-chips-wrap"></div>' +
          '</div>' +
          renderInlineErrorDiv('prof-sec-housing') +
        '</div>' +

        // SECTION 4: LIFESTYLE & HABITS
        '<div class="profile-card" id="prof-sec-lifestyle">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🌿</span> <span>Lifestyle & Daily Habits</span>' +
              '</div>' +
              renderSaveStatusSpan('prof-sec-lifestyle') +
            '</div>' +
            '<span id="ring-slot-prof-sec-lifestyle">' + renderSectionProgressRing(comp.sections.lifestyle) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 4px;">' +
            '<input type="hidden" id="profLifeSleep" value="' + ((l.sleep && l.sleep.sleepPattern) ? l.sleep.sleepPattern : 'FLEXIBLE') + '">' +
            renderOverviewRowHtml('profSleep', 'Sleep', getSleepDisplayLabel((l.sleep && l.sleep.sleepPattern) ? l.sleep.sleepPattern : 'FLEXIBLE'), 'Lifestyle') +
            '<input type="hidden" id="profLifeClean" value="' + ((l.cleanliness && l.cleanliness.cleanlinessLevel) ? l.cleanliness.cleanlinessLevel : 'MODERATE') + '">' +
            renderOverviewRowHtml('profClean', 'Cleanliness Level', getCleanDisplayLabel((l.cleanliness && l.cleanliness.cleanlinessLevel) ? l.cleanliness.cleanlinessLevel : 'MODERATE'), 'Lifestyle') +
            '<input type="hidden" id="profLifeDiet" value="' + ((l.dietary && l.dietary.dietType) ? l.dietary.dietType : 'NON_VEGETARIAN') + '">' +
            renderOverviewRowHtml('profDiet', 'Food', getDietDisplayLabel((l.dietary && l.dietary.dietType) ? l.dietary.dietType : 'NON_VEGETARIAN'), 'Lifestyle') +
            '<input type="hidden" id="profLifeSmoke" value="' + ((l.substances && l.substances.smokingHabit) ? l.substances.smokingHabit : 'NON_SMOKER_STRICT') + '">' +
            renderOverviewRowHtml('profSmoke', 'Smoking', getSmokeDisplayLabel((l.substances && l.substances.smokingHabit) ? l.substances.smokingHabit : 'NON_SMOKER_STRICT'), 'Lifestyle') +
            '<input type="hidden" id="profLifeAlcohol" value="' + ((l.substances && l.substances.alcoholHabit) ? l.substances.alcoholHabit : '') + '">' +
            renderOverviewRowHtml('profAlcohol', 'Alcohol', getAlcoholDisplayLabel(l.substances && l.substances.alcoholHabit), 'Lifestyle') +
          '</div>' +
          renderInlineErrorDiv('prof-sec-lifestyle') +
        '</div>' +

        // SECTION 5: HOUSEHOLD VIBE & HOSTING
        '<div class="profile-card" id="prof-sec-hosting">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🎉</span> <span>Household Vibe & Hosting</span>' +
              '</div>' +
              renderSaveStatusSpan('prof-sec-hosting') +
            '</div>' +
            '<span id="ring-slot-prof-sec-hosting">' + renderSectionProgressRing(comp.sections.hosting) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 4px;">' +
            '<input type="hidden" id="profHostVibe" value="' + ((l.household && l.household.householdVibe) ? l.household.householdVibe : 'BALANCED_CASUAL') + '">' +
            renderOverviewRowHtml('profHostVibe', 'Vibe', getVibeDisplayLabel((l.household && l.household.householdVibe) ? l.household.householdVibe : 'BALANCED_CASUAL'), 'Household Vibe') +
            '<input type="hidden" id="profHostGuest" value="' + ((l.social && l.social.guestFrequency) ? l.social.guestFrequency : 'OCCASIONAL_FRIENDS') + '">' +
            renderOverviewRowHtml('profHostGuest', 'Guests', getGuestDisplayLabel((l.social && l.social.guestFrequency) ? l.social.guestFrequency : 'OCCASIONAL_FRIENDS'), 'Household Vibe') +
            '<input type="hidden" id="profHostBills" value="' + ((l.household && l.household.billsHabit) ? l.household.billsHabit : '') + '">' +
            renderOverviewRowHtml('profHostBills', 'Bills', getBillsDisplayLabel(l.household && l.household.billsHabit), 'Household Vibe') +
            '<input type="hidden" id="profHostSharing" value="' + ((l.household && l.household.sharingHabit) ? l.household.sharingHabit : '') + '">' +
            renderOverviewRowHtml('profHostSharing', 'Sharing', getSharingDisplayLabel(l.household && l.household.sharingHabit), 'Household Vibe') +
          '</div>' +
          renderInlineErrorDiv('prof-sec-hosting') +
        '</div>' +

        // SECTION 6: INTERESTS
        renderInterestsCard(prof.interests || (currentUser.profile && currentUser.profile.interests) || []) +

        // SECTION 7: GET VERIFIED
        '<div class="profile-card" id="prof-sec-trust">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
              '<span>⭐</span> <span>Get verified</span>' +
            '</div>' +
            renderSectionProgressRing(comp.sections.trust) +
          '</div>' +
          '<div style="background: #F8FAFC; border: 1px solid var(--border); border-radius: 12px; padding: 14px; margin-bottom: 14px;">' +
            '<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">' +
              '<span style="font-size: 13px; font-weight: 800; color: var(--text);">Status</span>' +
              ((prof.verificationBadge && prof.verificationBadge !== 'UNVERIFIED') 
                ? '<span style="font-size: 12px; font-weight: 800; color: #0369A1; background: #E0F2FE; padding: 2px 8px; border-radius: 10px;">⭐ ' + prof.verificationBadge + '</span>'
                : '<span style="font-size: 12px; font-weight: 800; color: var(--text-muted); background: #F1F5F9; padding: 2px 8px; border-radius: 10px;">Unverified</span>'
              ) +
            '</div>' +
            '<p style="font-size: 12px; color: var(--text-muted); line-height: 1.4;">' +
              'Verified members receive the Blue Trust Badge on discovery cards, generating 3x more roommate inquiries.' +
            '</p>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 10px;">' +
            '<label style="font-size: 12.5px; font-weight: 700; color: var(--text);">Official Institutional / Company Email</label>' +
            '<input type="email" id="profTrustEmail" placeholder="e.g. name@technopark-company.com or name@cet.ac.in" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13px; background: white;">' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 14px;">' +
            '<input type="hidden" id="profTrustType" value="CORPORATE">' +
            renderOverviewRowHtml('profTrustType', 'Institution Type', getTrustTypeDisplayLabel('CORPORATE'), 'Trust & Verification') +
          '</div>' +
          '<button class="btn btn-outline" style="width: 100%; border-radius: 12px; padding: 11px; font-weight: 800; justify-content: center;" onclick="saveProfileTrust()">' +
            'Request Verification Link ✉️' +
          '</button>' +
        '</div>' +

        // SECTION 8: BLOCKED USERS
        '<div class="profile-card" id="prof-sec-blocked">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">' +
            '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
              '<span>🚫</span> <span>Blocked Users</span>' +
            '</div>' +
          '</div>' +
          '<div id="blockedUsersListBody">' + renderBlockedUsersListHtml() + '</div>' +
        '</div>' +

        '<div class="profile-minimal-actions">' +
          '<button type="button" id="profileLogoutBtn" class="profile-minimal-action-btn profile-logout-btn" onclick="handleLogout()">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>' +
            '<span>Log out</span>' +
          '</button>' +
          '<div class="profile-minimal-divider"></div>' +
          '<button type="button" id="profileDeleteBtn" class="profile-minimal-action-btn profile-delete-btn" onclick="openDeleteProfileConfirm()">' +
            '<span>Delete profile</span>' +
          '</button>' +
        '</div>';

      container.innerHTML = 
        topHtml + 
        completionHtml + 
        quickJumpHtml + 
        sectionsHtml;

      renderSelectedLocationsChips();
      applyInterestMissingFieldHighlights();
    }

    function renderProfileRoomEntryCard(roomArg) {
      const roomData = arguments.length > 0 ? roomArg : currentRoom;
      const roomReqProg = calculateRoomRequiredProgress(roomData);
      const pct = Math.max(0, Math.min(100, roomReqProg.percentage || 0));
      const summaryParts = [];
      if (roomData) {
        if (roomData.configuration) summaryParts.push(getConfigurationDisplayLabel(roomData.configuration));
        if (roomData.propertyType) summaryParts.push(getPropertyTypeDisplayLabel(roomData.propertyType));
        if (roomData.locationLocality || roomData.locationCity) {
          summaryParts.push([roomData.locationLocality, roomData.locationCity].filter(Boolean).join(', '));
        }
        if (roomData.monthlyRent > 0) summaryParts.push('₹' + roomData.monthlyRent + '/mo');
        const photoCount = Array.isArray(roomData.photos) ? roomData.photos.length : 0;
        if (photoCount > 0) summaryParts.push(photoCount + ' photo' + (photoCount === 1 ? '' : 's'));
      }
      const summaryText = summaryParts.length > 0
        ? summaryParts.join(' • ')
        : 'Add property specs, photos, furnishing, and parking';

      const cardClasses = [
        'profile-card',
        pct > 0 ? 'has-room-progress' : '',
        pct >= 100 ? 'is-room-progress-complete' : ''
      ].filter(Boolean).join(' ');

      return '<div class="' + cardClasses + '" id="prof-sec-room-entry" data-room-progress="' + pct + '" style="--room-progress: ' + pct + '%;">' +
        '<div class="interests-card-heading-row">' +
          '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
            '<span>🏠</span> <span>Rooms</span>' +
          '</div>' +
          '<div style="display: flex; align-items: center; gap: 6px;">' +
            '<button type="button" id="profileRoomArrowBtn" class="interests-card-action-btn" onclick="navigateTab(&apos;room&apos;)" aria-label="Open Rooms details">' +
              '<span class="interests-card-chevron" aria-hidden="true">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>' +
              '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
        '<p class="interests-card-subtitle" style="margin-bottom: 0;">' + escapeHtml(summaryText) + '</p>' +
      '</div>';
    }

    // -------------------------------------------------------------
    // ROOM DETAILS PAGE & FURNISHING SELECTION (FROM PROFILE > ADD ROOM)
    // -------------------------------------------------------------
    const FURNISHING_CATEGORIES = [
      {
        id: 'living',
        name: 'Living',
        items: [
          { id: 'tv', name: 'TV', emoji: '📺' },
          { id: 'sofa', name: 'Sofa', emoji: '🛋️' },
          { id: 'center_table', name: 'Center table', emoji: '🪵' },
          { id: 'dining_table', name: 'Dining table', emoji: '🍽️' },
          { id: 'curtains', name: 'Curtains', emoji: '🪟' }
        ]
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        items: [
          { id: 'gas_stove', name: 'Gas stove', emoji: '🔥' },
          { id: 'electric_stove', name: 'Electric stove', emoji: '🍳' },
          { id: 'induction', name: 'Induction', emoji: '⚡' },
          { id: 'fridge', name: 'Fridge', emoji: '🧊' },
          { id: 'microwave', name: 'Microwave', emoji: '♨️' },
          { id: 'water_purifier', name: 'Water purifier', emoji: '💧' },
          { id: 'chimney', name: 'Chimney', emoji: '🌬️' },
          { id: 'cookware_utensils', name: 'Cookware and utensils', emoji: '🍲' },
          { id: 'gas_connection', name: 'Gas connection', emoji: '🔵' }
        ]
      },
      {
        id: 'appliances',
        name: 'Appliances',
        items: [
          { id: 'washing_machine', name: 'Washing machine', emoji: '🧺' },
          { id: 'ac', name: 'AC', emoji: '❄️' },
          { id: 'fan', name: 'Fan', emoji: '🌀' },
          { id: 'geyser', name: 'Geyser', emoji: '🚿' },
          { id: 'heater', name: 'Heater', emoji: '🌡️' },
          { id: 'iron_box', name: 'Iron box', emoji: '🧼' }
        ]
      },
      {
        id: 'bedroom',
        name: 'Bedroom',
        items: [
          { id: 'bed', name: 'Bed', emoji: '🛏️' },
          { id: 'mattress', name: 'Mattress', emoji: '🛌' },
          { id: 'wardrobe', name: 'Wardrobe', emoji: '🚪' },
          { id: 'study_table', name: 'Study table', emoji: '📚' },
          { id: 'chair', name: 'Chair', emoji: '🪑' }
        ]
      },
      {
        id: 'utilities_services',
        name: 'Utilities and services',
        items: [
          { id: 'wifi', name: 'Wi-Fi', emoji: '📶' },
          { id: 'water_24x7', name: '24x7 water supply', emoji: '🚰' },
          { id: 'housekeeping', name: 'Housekeeping/maid', emoji: '🧹' },
          { id: 'cook', name: 'Cook', emoji: '👨‍🍳' },
          { id: 'power_backup', name: 'Power backup', emoji: '🔋' },
          { id: 'lift', name: 'Lift', emoji: '🛗' },
          { id: 'security_cctv', name: 'Security/CCTV', emoji: '📹' }
        ]
      }
    ];

    const FURNISHING_BY_ID = {};
    for (const cat of FURNISHING_CATEGORIES) {
      for (const item of cat.items) {
        FURNISHING_BY_ID[item.id] = item;
      }
    }

    let initialSelectedFurnishings = new Set();
    let tempSelectedFurnishings = new Set();

    function hasFurnishingChanges() {
      if (initialSelectedFurnishings.size !== tempSelectedFurnishings.size) return true;
      for (const id of tempSelectedFurnishings) {
        if (!initialSelectedFurnishings.has(id)) return true;
      }
      return false;
    }

    function updateFurnishingSaveButton() {
      const btn = document.getElementById('furnishingSaveBtn');
      if (!btn) return;
      const count = tempSelectedFurnishings.size;
      btn.disabled = !hasFurnishingChanges();
      btn.textContent = count > 0 ? 'Save furnishing (' + count + ')' : 'Save furnishing';
    }

    function updateFurnishingCounter() {
      const counterEl = document.getElementById('furnishingCounterText');
      if (counterEl) {
        const count = tempSelectedFurnishings.size;
        counterEl.textContent = count > 0
          ? count + ' furnishing item' + (count === 1 ? '' : 's') + ' selected.'
          : 'Select the furnishings available in your room or flat.';
      }
      updateFurnishingSaveButton();
    }

    function renderFurnishingCategories() {
      const listEl = document.getElementById('furnishingCategoriesList');
      if (!listEl) return;

      listEl.innerHTML = FURNISHING_CATEGORIES.map(cat => {
        const catSelectedCount = cat.items.filter(item => tempSelectedFurnishings.has(item.id)).length;
        const pillsHtml = cat.items.map(item => {
          const isSelected = tempSelectedFurnishings.has(item.id);
          const selClass = isSelected ? 'selected' : '';
          const ariaChecked = isSelected ? 'true' : 'false';
          const emojiHtml = renderInterestEmojiHtml(item.emoji, 'interest-pill-icon');
          return '<button type="button" class="interest-pill-badge ' + selClass + '" role="checkbox" aria-checked="' + ariaChecked + '" tabindex="0" onclick="toggleFurnishingSelection(&apos;' + item.id + '&apos;)" aria-label="' + escapeHtml(item.name) + ': ' + (isSelected ? 'selected' : 'not selected') + '">' +
            emojiHtml +
            '<span class="interest-pill-label">' + escapeHtml(item.name) + '</span>' +
            '<span class="interest-pill-action">' + (isSelected ? '×' : '+') + '</span>' +
          '</button>';
        }).join('');

        const countHtml = catSelectedCount > 0
          ? '<span class="interests-cat-count">· ' + catSelectedCount + ' selected</span>'
          : '';

        return '<div class="interests-cat-block">' +
          '<div class="interests-cat-title"><span>' + escapeHtml(cat.name) + '</span>' + countHtml + '</div>' +
          '<div class="interests-pills-wrap">' + pillsHtml + '</div>' +
        '</div>';
      }).join('');
    }

    function openFurnishingSelectionPage() {
      if (!(currentRoom && currentRoom.roomAvailable === true)) return;
      const overlay = document.getElementById('furnishingPageOverlay');
      if (!overlay) return;

      initialSelectedFurnishings = new Set();
      tempSelectedFurnishings = new Set();
      const current = (currentRoom && Array.isArray(currentRoom.furnishings))
        ? currentRoom.furnishings
        : [];
      current.forEach(id => {
        initialSelectedFurnishings.add(id);
        tempSelectedFurnishings.add(id);
      });

      updateFurnishingCounter();
      renderFurnishingCategories();

      overlay.style.display = 'flex';
      document.body.classList.add('furnishing-overlay-open');
      document.body.style.overflow = 'hidden';
    }

    function cancelFurnishingSelection() {
      const overlay = document.getElementById('furnishingPageOverlay');
      if (overlay) overlay.style.display = 'none';
      document.body.classList.remove('furnishing-overlay-open');
      document.body.style.overflow = '';
      tempSelectedFurnishings.clear();
      triggerAutoSave('room-sec-furnishing', 'flush');
      if (activeTabName === 'room') renderRoomView();
    }

    function updateFurnishingSaveButton() {
      // Auto-saves immediately on chip toggle
    }

    function toggleFurnishingSelection(itemId) {
      if (tempSelectedFurnishings.has(itemId)) {
        tempSelectedFurnishings.delete(itemId);
      } else {
        tempSelectedFurnishings.add(itemId);
      }
      updateFurnishingCounter();
      renderFurnishingCategories();
      triggerAutoSave('room-sec-furnishing', 'immediate');
    }

    async function saveRoomSubsection(updates, toastMessage) {
      if (!currentToken) {
        showToast('Please sign in first');
        return;
      }
      try {
        await executeRoomPut(updates);
        if (toastMessage) showToast(toastMessage);
        syncRoomProgressUiInPlace();
        await loadConversations();
        await loadFeed();
      } catch (e) {
        showToast('Error saving room: ' + e.message);
      }
    }

    function getPropertyTypeDisplayLabel(val) {
      if (val === 'FLAT') return 'Flat';
      if (val === 'APARTMENT') return 'Apartment';
      if (val === 'INDEPENDENT_HOUSE') return 'Independent house';
      return 'Add';
    }

    function getConfigurationDisplayLabel(val) {
      if (val === '1_RK') return '1 RK';
      if (val === 'STUDIO') return 'Studio';
      if (val === '1_BHK') return '1 BHK';
      if (val === '2_BHK') return '2 BHK';
      if (val === '3_BHK') return '3 BHK';
      if (val === '4_BHK_PLUS') return '4 BHK+';
      return 'Add';
    }

    function getParkingDisplayLabel(val) {
      if (val === 'NONE') return 'None';
      if (val === 'BIKE') return 'Bike';
      if (val === 'CAR') return 'Car';
      if (val === 'BOTH') return 'Both';
      return 'Add';
    }

    function getUtilityBillingDisplayLabel(val) {
      if (val === 'INCLUDED') return 'Included';
      if (val === 'SHARED') return 'Shared';
      if (val === 'SEPARATE') return 'Separate';
      return 'Add';
    }

    function getYesNoRuleLabel(val) {
      if (val === true) return 'Yes';
      if (val === false) return 'No';
      return 'Add';
    }

    function getVisitorsPolicyDisplayLabel(val) {
      if (val === 'YES') return 'Yes';
      if (val === 'NO') return 'No';
      if (val === 'DAY_ONLY') return 'Day only';
      return 'Add';
    }

    function getSubstancePolicyDisplayLabel(val) {
      if (val === 'ALLOWED') return 'Allowed';
      if (val === 'NOT_ALLOWED') return 'Not allowed';
      return 'Add';
    }

    async function saveRoomBuilding() { return ensureAutoSaveForSection('room-sec-building').saveNow({ force: true }); }
    async function saveRoomRentAndTerms() { return ensureAutoSaveForSection('room-sec-rent-terms').saveNow({ force: true }); }
    async function saveRoomHouseRules() { return ensureAutoSaveForSection('room-sec-house-rules').saveNow({ force: true }); }
    async function saveRoomOccupancy() { return ensureAutoSaveForSection('room-sec-occupancy').saveNow({ force: true }); }

    function selectEntryTimeType(val) {
      const input = document.getElementById('roomEntryTimeType');
      if (input) input.value = val;
      const timeWrap = document.getElementById('roomCurfewTimeWrap');
      if (timeWrap) timeWrap.style.display = val === 'CURFEW' ? 'block' : 'none';
      document.querySelectorAll('.room-entry-type-btn').forEach(btn => {
        const isAct = btn.getAttribute('data-val') === val;
        btn.classList.toggle('active', isAct);
        btn.style.background = isAct ? 'var(--primary)' : '';
        btn.style.color = isAct ? 'white' : '';
        btn.style.borderColor = isAct ? 'var(--primary)' : '';
      });
      triggerAutoSave('room-sec-house-rules', 'immediate');
    }

    function selectNoticePeriodUnit(unitVal) {
      const input = document.getElementById('roomNoticePeriodUnit');
      if (input) input.value = unitVal;
      document.querySelectorAll('.room-notice-unit-btn').forEach(btn => {
        const isAct = btn.getAttribute('data-val') === unitVal;
        btn.classList.toggle('active', isAct);
        btn.style.background = isAct ? 'var(--primary)' : '';
        btn.style.color = isAct ? 'white' : '';
        btn.style.borderColor = isAct ? 'var(--primary)' : '';
      });
      if ((document.getElementById('roomNoticePeriodValue')?.value || '').trim() !== '') {
        triggerAutoSave('room-sec-house-rules', 'immediate');
      }
    }

    function selectMaxOccupantsPreset(val) {
      const input = document.getElementById('roomMaxOccupants');
      if (input) input.value = String(val);
      document.querySelectorAll('.room-occ-preset-btn').forEach(btn => {
        const targetVal = Number(btn.getAttribute('data-val'));
        const isActive = val >= 5 ? targetVal === 5 : targetVal === val;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        btn.style.background = isActive ? 'var(--primary)' : '';
        btn.style.color = isActive ? 'white' : '';
        btn.style.borderColor = isActive ? 'var(--primary)' : '';
      });
      triggerAutoSave('room-sec-occupancy', 'immediate');
    }

    function readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
    }

    async function preparePhotoDataUrlForUpload(file, opts) {
      const o = opts || {};
      const maxDim = o.maxDimension || 1200;
      const quality = o.quality || 0.85;
      const rawDataUrl = await readFileAsDataUrl(file);
      const mimeType = (file && file.type) ? String(file.type).toLowerCase() : 'image/jpeg';

      if (
        mimeType === 'image/gif' ||
        typeof Image === 'undefined' ||
        typeof document === 'undefined' ||
        typeof document.createElement !== 'function'
      ) {
        return { dataUrl: rawDataUrl, mimeType };
      }

      try {
        const compressed = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            try {
              const w = img.naturalWidth || img.width || 0;
              const h = img.naturalHeight || img.height || 0;
              if (!w || !h) return resolve(null);
              const scale = Math.min(1, maxDim / Math.max(w, h));
              if (scale >= 1 && rawDataUrl.length < 350000) return resolve(null);
              const canvas = document.createElement('canvas');
              if (!canvas || typeof canvas.getContext !== 'function') return resolve(null);
              canvas.width = Math.max(1, Math.round(w * scale));
              canvas.height = Math.max(1, Math.round(h * scale));
              const ctx = canvas.getContext('2d');
              if (!ctx) return resolve(null);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const outMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
              const outUrl = canvas.toDataURL(outMime, quality);
              resolve(outUrl && outUrl.startsWith('data:image/') ? { dataUrl: outUrl, mimeType: outMime } : null);
            } catch (err) {
              resolve(null);
            }
          };
          img.onerror = () => resolve(null);
          img.src = rawDataUrl;
        });
        if (compressed) return compressed;
      } catch (err) {}

      return { dataUrl: rawDataUrl, mimeType };
    }

    async function uploadPhotoToEndpoint(endpoint, file, prepared) {
      const payload = prepared || await preparePhotoDataUrlForUpload(file);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + currentToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          dataUrl: payload.dataUrl,
          filename: file && file.name ? file.name : 'photo.jpg',
          mimeType: payload.mimeType
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert('Photo upload error: ' + (data.detail || data.title || 'Invalid image'));
        return { ok: false, data };
      }
      return { ok: true, data };
    }

    function openProfilePhotoPicker() {
      const input = document.getElementById('profilePhotoInput');
      if (input && typeof input.click === 'function') {
        input.click();
      }
    }

    async function handleProfilePhotoSelected(event) {
      const input = event && event.target;
      const files = input && input.files ? Array.from(input.files) : [];
      if (files.length === 0) return;

      const file = files[0];
      const displayName = (currentUser && (currentUser.name || (currentUser.profile && currentUser.profile.displayName))) || '';
      const prevAvatar = currentUser ? (currentUser.avatar || '') : '';
      const prevProfileAvatarUrl = (currentUser && currentUser.profile) ? currentUser.profile.avatarUrl : undefined;
      const prevProfilePhotos = (currentUser && currentUser.profile && Array.isArray(currentUser.profile.photos))
        ? currentUser.profile.photos.slice()
        : [];
      const mediaWrap = document.getElementById('profileAvatarMedia');

      try {
        const prepared = await preparePhotoDataUrlForUpload(file, { maxDimension: 640, quality: 0.85 });
        if (mediaWrap && prepared && prepared.dataUrl) {
          mediaWrap.innerHTML = renderProfileAvatarMediaHtml(prepared.dataUrl, displayName, 'myProfAvatar');
        }
        const result = await uploadPhotoToEndpoint('/api/v1/profiles/me/photo/upload', file, prepared);
        if (!result.ok || !result.data || !result.data.profile) {
          if (mediaWrap) {
            mediaWrap.innerHTML = renderProfileAvatarMediaHtml(prevAvatar, displayName, 'myProfAvatar');
          }
          return;
        }
        const savedProfile = result.data.profile;
        const savedPath = savedProfile.avatarUrl || (savedProfile.photos && savedProfile.photos[0] && savedProfile.photos[0].photoUrl) || '';
        if (currentUser) {
          currentUser.avatar = savedPath;
          currentUser.profile = savedProfile;
          try {
            localStorage.setItem('buddy_user', JSON.stringify({
              id: currentUser.id,
              phone: currentUser.phone,
              name: currentUser.name,
              avatar: currentUser.avatar,
              isOnboardingCompleted: currentUser.isOnboardingCompleted,
              registrationWizardDismissed: currentUser.registrationWizardDismissed
            }));
          } catch (e) {}
        }
        if (mediaWrap) {
          mediaWrap.innerHTML = renderProfileAvatarMediaHtml(savedPath, displayName, 'myProfAvatar');
        }
        updateHeaderUser(currentUser);
        syncProfileProgressUiInPlace();
        refreshInterestMissingHighlightsInPlace();
        showToast('Profile photo updated ✔');
        await loadConversations();
        await loadFeed();
      } catch (e) {
        if (currentUser) {
          currentUser.avatar = prevAvatar;
          if (currentUser.profile) {
            currentUser.profile.avatarUrl = prevProfileAvatarUrl;
            currentUser.profile.photos = prevProfilePhotos;
          }
        }
        if (mediaWrap) {
          mediaWrap.innerHTML = renderProfileAvatarMediaHtml(prevAvatar, displayName, 'myProfAvatar');
        }
        showToast('Error uploading photo: ' + e.message);
      } finally {
        if (input) input.value = '';
      }
    }

    async function handleRoomPhotosSelected(event) {
      const input = event && event.target;
      const files = input && input.files ? Array.from(input.files) : [];
      if (files.length === 0) return;

      try {
        let uploadedAny = false;
        for (const file of files) {
          const prepared = await preparePhotoDataUrlForUpload(file, { maxDimension: 1200, quality: 0.85 });
          const result = await uploadPhotoToEndpoint('/api/v1/profiles/me/room/photos/upload', file, prepared);
          if (!result.ok) break;
          if (result.data && result.data.room) currentRoom = result.data.room;
          uploadedAny = true;
        }
        if (uploadedAny) {
          showToast('Room photo' + (files.length > 1 ? 's' : '') + ' uploaded ✔');
          renderRoomView();
          await loadConversations();
          await loadFeed();
        }
      } catch (e) {
        showToast('Error uploading photo: ' + e.message);
      } finally {
        if (input) input.value = '';
      }
    }

    async function deleteRoomPhoto(photoId) {
      if (!currentToken || !photoId) return;
      try {
        const res = await fetch('/api/v1/profiles/me/room/photos/' + encodeURIComponent(photoId), {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.room) {
          currentRoom = data.room;
          showToast('Photo removed');
          renderRoomView();
          await loadConversations();
        }
      } catch (e) {
        showToast('Failed to remove photo');
      }
    }

    async function moveRoomPhoto(index, delta) {
      if (!currentRoom || !Array.isArray(currentRoom.photos)) return;
      const photos = [...currentRoom.photos];
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= photos.length) return;
      const temp = photos[index];
      photos[index] = photos[nextIdx];
      photos[nextIdx] = temp;
      const photoIds = photos.map(p => p.id);

      try {
        const res = await fetch('/api/v1/profiles/me/room/photos/reorder', {
          method: 'PUT',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ photoIds })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.room) {
          currentRoom = data.room;
          renderRoomView();
        }
      } catch (e) {
        showToast('Failed to reorder photos');
      }
    }

    async function deleteMyRoomListing() {
      if (!currentToken || !currentRoom) return;
      if (!confirm('Remove your saved room details? Your room will no longer appear in Match.')) return;
      try {
        const res = await fetch('/api/v1/profiles/me/room', {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (res.ok) {
          currentRoom = null;
          showToast('Room details removed');
          syncModalityGateUiInPlace();
          navigateTab('profile');
          await loadConversations();
          await loadFeed();
        }
      } catch (e) {
        showToast('Failed to remove room details');
      }
    }

    function renderFurnishingRoomCard(selectedIds) {
      const ids = Array.isArray(selectedIds) ? selectedIds : [];
      const hasItems = ids.length > 0;
      const actionLabel = hasItems ? 'Edit furnishing' : 'Add furnishing';

      const actionControlHtml = hasItems
        ? '<span class="interests-card-chevron" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>' +
          '</span>'
        : '<span class="interests-card-plus-circle" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
          '</span>';

      let chipsAreaHtml = '<div class="interests-empty-hint">No furnishings selected yet</div>';
      if (hasItems) {
        const chipsHtml = ids.map(id => {
          const item = FURNISHING_BY_ID[id] || { name: id, emoji: '🛋️' };
          const emojiHtml = renderInterestEmojiHtml(item.emoji, 'interests-overview-badge-icon');
          return '<span class="interests-overview-badge">' + emojiHtml + '<span>' + escapeHtml(item.name) + '</span></span>';
        }).join('');
        chipsAreaHtml = '<div class="interests-overview-badges-list">' + chipsHtml + '</div>';
      }

      return '<div class="profile-card interests-card-clickable" id="room-sec-furnishing" role="button" tabindex="0" onclick="openFurnishingSelectionPage()" onkeydown="if(event.key===&apos;Enter&apos;||event.key===&apos; &apos;)openFurnishingSelectionPage()" aria-label="' + actionLabel + '">' +
        '<div class="interests-card-heading-row">' +
          '<div class="section-title-cluster">' +
            '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
              '<span>🛋️</span> <span>Furnishing</span>' +
            '</div>' +
            renderSaveStatusSpan('room-sec-furnishing') +
          '</div>' +
          '<div style="display: flex; align-items: center; gap: 10px;">' +
            '<button type="button" class="interests-card-action-btn" onclick="event.stopPropagation(); openFurnishingSelectionPage()" aria-label="' + actionLabel + '">' +
              actionControlHtml +
            '</button>' +
          '</div>' +
        '</div>' +
        renderInlineErrorDiv('room-sec-furnishing') +
        '<p class="interests-card-subtitle">Select living, kitchen, appliances, bedroom, and utilities included with the room.</p>' +
        chipsAreaHtml +
      '</div>';
    }

    function renderRoomModalityMismatchHtml() {
      const prof = (currentUser && currentUser.profile) ? currentUser.profile : (currentUser || {});
      if (prof.modality === 'MODALITY_1' && !isRoomLive(currentRoom)) {
        return '<div id="roomModalityMismatchBanner" class="modality-gate-banner" role="alert">' +
          '<span>Your Living modality is &ldquo;I have a room&rdquo;, but your room is not live yet. Set Room available to Yes and fill all required fields (property type, configuration, locality, city, and at least 2 photos), or update your Living modality.</span>' +
          '<div class="modality-gate-actions">' +
            '<button type="button" class="modality-gate-link" onclick="navigateTab(&apos;profile&apos;); setTimeout(() => openSelectionPage(&apos;profModality&apos;), 50);">Change living modality</button>' +
          '</div>' +
        '</div>';
      }
      return '';
    }

    function applyRoomAvailabilityDomState(isAvail) {
      const yesBtn = document.getElementById('roomAvailableYesBtn');
      const noBtn = document.getElementById('roomAvailableNoBtn');
      if (yesBtn) {
        yesBtn.classList.toggle('active', isAvail);
        yesBtn.setAttribute('aria-pressed', isAvail ? 'true' : 'false');
        yesBtn.style.background = isAvail ? 'var(--primary)' : '';
        yesBtn.style.color = isAvail ? 'white' : '';
        yesBtn.style.borderColor = isAvail ? 'var(--primary)' : '';
      }
      if (noBtn) {
        noBtn.classList.toggle('active', !isAvail);
        noBtn.setAttribute('aria-pressed', !isAvail ? 'true' : 'false');
        noBtn.style.background = !isAvail ? 'var(--primary)' : '';
        noBtn.style.color = !isAvail ? 'white' : '';
        noBtn.style.borderColor = !isAvail ? 'var(--primary)' : '';
      }
      const wrap = document.getElementById('roomSubsectionsWrap');
      if (wrap) {
        wrap.classList.toggle('room-subsections-disabled', !isAvail);
        wrap.setAttribute('aria-disabled', isAvail ? 'false' : 'true');
        if ('inert' in wrap) {
          wrap.inert = !isAvail;
        }
        const controls = wrap.querySelectorAll('input, button, select, textarea');
        controls.forEach(ctrl => {
          if (ctrl.classList && ctrl.classList.contains('room-photo-action-btn')) {
            if (!isAvail) ctrl.disabled = true;
            return;
          }
          ctrl.disabled = !isAvail;
        });
      }
    }

    function syncRoomLiveUiInPlace() {
      const r = currentRoom || {};
      const isAvail = r.roomAvailable === true;
      const missing = getRoomMissingRequiredFields(r);

      const mismatchSlot = document.getElementById('roomModalityMismatchSlot');
      if (mismatchSlot) mismatchSlot.innerHTML = renderRoomModalityMismatchHtml();

      const propRow = document.getElementById('overviewRow_roomPropertyType');
      if (propRow) propRow.classList.toggle('is-field-error', isAvail && missing.propertyType);

      const confRow = document.getElementById('overviewRow_roomConfiguration');
      if (confRow) confRow.classList.toggle('is-field-error', isAvail && missing.configuration);

      const locEl = document.getElementById('roomLocationLocality');
      if (locEl) locEl.classList.toggle('is-field-error', isAvail && missing.locationLocality);

      const cityEl = document.getElementById('roomLocationCity');
      if (cityEl) cityEl.classList.toggle('is-field-error', isAvail && missing.locationCity);

      const bldHint = document.getElementById('roomBuildingRequiredHint');
      if (bldHint) {
        const missingList = [];
        if (isAvail && missing.propertyType) missingList.push('property type');
        if (isAvail && missing.configuration) missingList.push('configuration');
        if (isAvail && missing.locationLocality) missingList.push('locality');
        if (isAvail && missing.locationCity) missingList.push('city');
        bldHint.textContent = missingList.length > 0
          ? ('Required for live room: ' + missingList.join(', ') + '.')
          : '';
        bldHint.classList.toggle('visible', missingList.length > 0);
      }

      const photosCard = document.getElementById('room-sec-photos');
      if (photosCard) photosCard.classList.toggle('room-card-required-error', isAvail && missing.photos);

      const photosHint = document.getElementById('roomPhotosRequiredHint');
      if (photosHint) {
        const showPhotosErr = isAvail && missing.photos;
        photosHint.textContent = showPhotosErr
          ? ('At least 2 photos required for your room to go live (' + missing.photoCount + ' of 2 added).')
          : '';
        photosHint.classList.toggle('visible', showPhotosErr);
      }

      applyRoomAvailabilityDomState(isAvail);
    }

    async function selectRoomAvailable(isAvail) {
      if (!currentRoom) {
        currentRoom = {
          photos: [],
          furnishings: [],
          monthlyRent: 0,
          securityDeposit: 0,
          availableFrom: ''
        };
      }
      currentRoom.roomAvailable = Boolean(isAvail);
      applyRoomAvailabilityDomState(Boolean(isAvail));
      syncRoomLiveUiInPlace();
      syncModalityGateUiInPlace();
      const ctrl = ensureAutoSaveForSection('room-sec-availability');
      if (ctrl) {
        await ctrl.saveNow({
          force: true,
          payloadOverride: { roomAvailable: Boolean(isAvail) },
          skipValidate: true
        });
      }
    }

    function renderRoomView() {
      const container = document.getElementById('roomContainer');
      if (!container) return;

      if (!currentToken) {
        navigateTab('profile', { replaceHistory: true });
        return;
      }

      const r = currentRoom || {};
      const isAvail = r.roomAvailable === true;
      const missing = getRoomMissingRequiredFields(r);
      const comp = calculateRoomCompletion(r);
      const photos = Array.isArray(r.photos) ? r.photos : [];
      const furnishings = Array.isArray(r.furnishings) ? r.furnishings : [];

      const topBarHtml =
        '<div style="display: flex; justify-content: space-between; align-items: center;">' +
          '<button type="button" class="btn btn-outline" style="border-radius: 20px; font-size: 13px; padding: 6px 14px; gap: 6px;" onclick="navigateTab(&apos;profile&apos;)">' +
            '← Back to Profile' +
          '</button>' +
          '<span style="font-size: 12.5px; font-weight: 700; color: var(--text-muted);">Property details only</span>' +
        '</div>' +
        '<div id="roomModalityMismatchSlot">' + renderRoomModalityMismatchHtml() + '</div>';

      const completionHtml =
        '<div class="profile-change-card">' +
          '<div class="profile-change-header">' +
            '<div class="profile-change-title-group">' +
              '<span class="profile-change-title">Room Strength</span>' +
              '<span id="roomStrengthPctBadge" class="profile-change-badge">' + comp.percentage + '%</span>' +
            '</div>' +
            '<span id="roomStrengthCountText" style="font-size: 12.5px; font-weight: 700; color: var(--primary-dark);">' + comp.completedFields + ' of ' + comp.totalFields + ' fields</span>' +
          '</div>' +
          '<div id="roomStrengthBarWrap" class="profile-change-progress-bg" role="progressbar" aria-valuenow="' + comp.percentage + '" aria-valuemin="0" aria-valuemax="100" aria-label="Room Strength">' +
            '<div id="roomStrengthBarFill" class="profile-change-progress-fill" style="width: ' + comp.percentage + '%;"></div>' +
          '</div>' +
          '<div style="margin-top: 10px;">' +
            '<div id="roomStrengthTierTitle" style="font-size: 14px; font-weight: 800; color: var(--text);">' + escapeHtml(comp.tierTitle) + '</div>' +
            '<div id="roomStrengthTierMsg" style="font-size: 12.5px; color: var(--text-muted); margin-top: 2px;">' + escapeHtml(comp.tierMessage) + '</div>' +
          '</div>' +
        '</div>';

      const quickJumpHtml =
        '<div style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none;">' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-building&apos;)">🏢 Building</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-rent-terms&apos;)">💰 Rent &amp; terms</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-occupancy&apos;)">👥 Occupancy</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-house-rules&apos;)">📋 House rules</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-photos&apos;)">📸 Photos</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-furnishing&apos;)">🛋️ Furnishing</button>' +
          '<button type="button" class="quick-jump-pill" onclick="jumpToSection(&apos;room-sec-parking&apos;)">🅿️ Parking</button>' +
        '</div>';

      const photosHtml = photos.length > 0
        ? '<div class="room-photos-grid">' +
            photos.map((ph, idx) =>
              '<div class="room-photo-tile">' +
                '<img src="' + escapeHtml(ph.photoUrl) + '" alt="Room photo ' + (idx + 1) + '">' +
                '<span class="room-photo-order-badge">' + (idx + 1) + '</span>' +
                '<div class="room-photo-actions">' +
                  '<div style="display: flex; gap: 4px;">' +
                    '<button type="button" class="room-photo-action-btn" onclick="moveRoomPhoto(' + idx + ', -1)" ' + (idx === 0 ? 'disabled' : '') + ' aria-label="Move photo left">←</button>' +
                    '<button type="button" class="room-photo-action-btn" onclick="moveRoomPhoto(' + idx + ', 1)" ' + (idx === photos.length - 1 ? 'disabled' : '') + ' aria-label="Move photo right">→</button>' +
                  '</div>' +
                  '<button type="button" class="room-photo-action-btn room-photo-remove-btn" onclick="deleteRoomPhoto(&apos;' + escapeHtml(ph.id) + '&apos;)" aria-label="Remove photo">×</button>' +
                '</div>' +
              '</div>'
            ).join('') +
          '</div>'
        : '<div class="interests-empty-hint">No room photos uploaded yet. Add at least one photo to complete this section.</div>';

      const maxOccVal = (typeof r.maxOccupants === 'number' && Number.isInteger(r.maxOccupants) && r.maxOccupants >= 2) ? r.maxOccupants : '';
      const bedsAvailVal = (typeof r.bedsAvailable === 'number' && Number.isInteger(r.bedsAvailable) && r.bedsAvailable >= 1) ? r.bedsAvailable : '';

      const missingBuildingList = [];
      if (isAvail && missing.propertyType) missingBuildingList.push('property type');
      if (isAvail && missing.configuration) missingBuildingList.push('configuration');
      if (isAvail && missing.locationLocality) missingBuildingList.push('locality');
      if (isAvail && missing.locationCity) missingBuildingList.push('city');
      const buildingReqHintText = missingBuildingList.length > 0
        ? ('Required for live room: ' + missingBuildingList.join(', ') + '.')
        : '';
      const photosReqHintText = (isAvail && missing.photos)
        ? ('At least 2 photos required for your room to go live (' + missing.photoCount + ' of 2 added).')
        : '';
      const disAttr = isAvail ? '' : ' disabled';

      const sectionsHtml =
        // FIRST FIELD: ROOM AVAILABLE (YES / NO)
        '<div class="profile-card" id="room-sec-availability">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🏠</span> <span>Room available</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-availability') +
            '</div>' +
          '</div>' +
          '<p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 12px; line-height: 1.4;">' +
            'Turn on when your room is available to flatmates. Turning off pauses editing and hides the room in Match while keeping your saved details.' +
          '</p>' +
          '<div style="display: flex; gap: 10px;" role="group" aria-label="Room available">' +
            '<button type="button" id="roomAvailableYesBtn" class="quick-jump-pill' + (isAvail ? ' active' : '') + '" data-val="true" aria-pressed="' + (isAvail ? 'true' : 'false') + '" onclick="selectRoomAvailable(true)" style="flex: 1; padding: 10px 14px; font-weight: 800;' + (isAvail ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">Yes</button>' +
            '<button type="button" id="roomAvailableNoBtn" class="quick-jump-pill' + (!isAvail ? ' active' : '') + '" data-val="false" aria-pressed="' + (!isAvail ? 'true' : 'false') + '" onclick="selectRoomAvailable(false)" style="flex: 1; padding: 10px 14px; font-weight: 800;' + (!isAvail ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">No</button>' +
          '</div>' +
        '</div>' +

        '<div id="roomSubsectionsWrap" class="room-subsections-wrap' + (isAvail ? '' : ' room-subsections-disabled') + '" aria-disabled="' + (isAvail ? 'false' : 'true') + '"' + (isAvail ? '' : ' inert') + '>' +
        // SUBSECTION 1: BUILDING
        '<div class="profile-card" id="room-sec-building">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🏢</span> <span>Building</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-building') +
            '</div>' +
            '<span id="ring-slot-room-sec-building">' + renderSectionProgressRing(comp.sections.building) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 12px;">' +
            '<input type="hidden" id="roomPropertyType" value="' + escapeHtml(r.propertyType || '') + '">' +
            renderOverviewRowHtml('roomPropertyType', 'Property type', getPropertyTypeDisplayLabel(r.propertyType), 'Building') +
            '<input type="hidden" id="roomConfiguration" value="' + escapeHtml(r.configuration || '') + '">' +
            renderOverviewRowHtml('roomConfiguration', 'Configuration', getConfigurationDisplayLabel(r.configuration), 'Building') +
          '</div>' +
          '<div class="form-grid-2col" style="margin-bottom: 4px;">' +
            '<div class="form-group">' +
              '<label for="roomLocationLocality" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Locality</label>' +
              '<input type="text" id="roomLocationLocality" class="' + ((isAvail && missing.locationLocality) ? 'is-field-error' : '') + '" value="' + escapeHtml(r.locationLocality || '') + '" placeholder="e.g. Kazhakkoottam" oninput="triggerAutoSave(&apos;room-sec-building&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-building&apos;, &apos;flush&apos;)"' + disAttr + ' style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="roomLocationCity" style="font-size: 12.5px; font-weight: 700; color: var(--text);">City</label>' +
              '<input type="text" id="roomLocationCity" class="' + ((isAvail && missing.locationCity) ? 'is-field-error' : '') + '" value="' + escapeHtml(r.locationCity || '') + '" placeholder="e.g. Thiruvananthapuram" oninput="triggerAutoSave(&apos;room-sec-building&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-building&apos;, &apos;flush&apos;)"' + disAttr + ' style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
          '</div>' +
          '<div id="roomBuildingRequiredHint" class="section-inline-error' + (buildingReqHintText ? ' visible' : '') + '">' + escapeHtml(buildingReqHintText) + '</div>' +
          renderInlineErrorDiv('room-sec-building') +
        '</div>' +

        // SUBSECTION 2: RENT AND TERMS
        '<div class="profile-card" id="room-sec-rent-terms">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>💰</span> <span>Rent and terms</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-rent-terms') +
            '</div>' +
            '<span id="ring-slot-room-sec-rent-terms">' + renderSectionProgressRing(comp.sections.rentTerms) + '</span>' +
          '</div>' +
          '<div class="form-grid-2col">' +
            '<div class="form-group">' +
              '<label for="roomDetailsRent" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Monthly Rent (₹)</label>' +
              '<input type="number" id="roomDetailsRent" value="' + (r.monthlyRent > 0 ? r.monthlyRent : '') + '" placeholder="e.g. 7500" min="500" step="500" oninput="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="roomDetailsDeposit" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Security Deposit (₹)</label>' +
              '<input type="number" id="roomDetailsDeposit" value="' + (r.securityDeposit !== undefined && r.securityDeposit !== null && (r.monthlyRent > 0 || r.securityDeposit > 0) ? r.securityDeposit : '') + '" placeholder="e.g. 20000" min="0" step="500" oninput="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
          '</div>' +
          '<div class="form-grid-2col">' +
            '<div class="form-group">' +
              '<label for="roomMaintenanceCharges" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Maintenance Charges (₹/mo)</label>' +
              '<input type="number" id="roomMaintenanceCharges" value="' + (r.maintenanceCharges !== undefined && r.maintenanceCharges !== null ? r.maintenanceCharges : '') + '" placeholder="e.g. 1200" min="0" step="100" oninput="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="roomMinimumStayMonths" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Minimum stay (months)</label>' +
              '<input type="number" id="roomMinimumStayMonths" value="' + (typeof r.minimumStayMonths === 'number' && Number.isInteger(r.minimumStayMonths) && r.minimumStayMonths >= 1 ? r.minimumStayMonths : '') + '" placeholder="e.g. 6" min="1" step="1" oninput="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 12px;">' +
            '<input type="hidden" id="roomUtilityBilling" value="' + escapeHtml(r.utilityBilling || '') + '">' +
            renderOverviewRowHtml('roomUtilityBilling', 'Electricity and water billing', getUtilityBillingDisplayLabel(r.utilityBilling), 'Rent and terms') +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 4px;">' +
            '<label for="roomDetailsAvailableFrom" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Available from</label>' +
            '<input type="date" id="roomDetailsAvailableFrom" value="' + escapeHtml(r.availableFrom || '') + '" onchange="triggerAutoSave(&apos;room-sec-rent-terms&apos;, &apos;immediate&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
          '</div>' +
          renderInlineErrorDiv('room-sec-rent-terms') +
        '</div>' +

        // SUBSECTION 3: OCCUPANCY
        '<div class="profile-card" id="room-sec-occupancy">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>👥</span> <span>Occupancy</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-occupancy') +
            '</div>' +
            '<span id="ring-slot-room-sec-occupancy">' + renderSectionProgressRing(comp.sections.occupancy) + '</span>' +
          '</div>' +
          '<div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">' +
            [2, 3, 4, 5].map(n => {
              const isAct = maxOccVal !== '' && (n === 5 ? maxOccVal >= 5 : maxOccVal === n);
              return '<button type="button" class="quick-jump-pill room-occ-preset-btn' + (isAct ? ' active' : '') + '" data-val="' + n + '" aria-pressed="' + (isAct ? 'true' : 'false') + '" onclick="selectMaxOccupantsPreset(' + n + ')" style="padding: 8px 14px; font-weight: 700;' + (isAct ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">' + (n === 5 ? '5+' : String(n)) + ' people</button>';
            }).join('') +
          '</div>' +
          '<div class="form-grid-2col" style="margin-bottom: 4px;">' +
            '<div class="form-group">' +
              '<label for="roomMaxOccupants" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Preferred max occupants</label>' +
              '<input type="number" id="roomMaxOccupants" value="' + escapeHtml(String(maxOccVal)) + '" placeholder="2 to 5+" min="2" step="1" oninput="triggerAutoSave(&apos;room-sec-occupancy&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-occupancy&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="roomBedsAvailable" style="font-size: 12.5px; font-weight: 700; color: var(--text);">Beds available</label>' +
              '<input type="number" id="roomBedsAvailable" value="' + escapeHtml(String(bedsAvailVal)) + '" placeholder="e.g. 1" min="1" step="1" oninput="triggerAutoSave(&apos;room-sec-occupancy&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-occupancy&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
          '</div>' +
          renderInlineErrorDiv('room-sec-occupancy') +
        '</div>' +

        // SUBSECTION 4: HOUSE RULES
        '<div class="profile-card" id="room-sec-house-rules">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>📋</span> <span>House rules</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-house-rules') +
            '</div>' +
            '<span id="ring-slot-room-sec-house-rules">' + renderSectionProgressRing(comp.sections.houseRules) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list" style="margin-bottom: 12px;">' +
            renderOverviewRowHtml('roomPetsAllowed', 'Pets allowed', getYesNoRuleLabel(r.petsAllowed), 'House rules') +
            renderOverviewRowHtml('roomVisitorsPolicy', 'Visitors in the property', getVisitorsPolicyDisplayLabel(r.visitorsPolicy), 'House rules') +
            renderOverviewRowHtml('roomSubstancePolicy', 'Smoking or drinking inside property', getSubstancePolicyDisplayLabel(r.substancePolicy), 'House rules') +
            renderOverviewRowHtml('roomCookingAllowed', 'Cooking allowed', getYesNoRuleLabel(r.cookingAllowed), 'House rules') +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 12px;">' +
            '<label style="font-size: 12.5px; font-weight: 700; color: var(--text); display: block; margin-bottom: 6px;">Entry time restriction</label>' +
            '<input type="hidden" id="roomEntryTimeType" value="' + escapeHtml(r.entryTimeType || '') + '">' +
            '<div style="display: flex; gap: 8px; margin-bottom: 8px;">' +
              '<button type="button" class="quick-jump-pill room-entry-type-btn' + (r.entryTimeType === 'NONE' ? ' active' : '') + '" data-val="NONE" onclick="selectEntryTimeType(&apos;NONE&apos;)" style="padding: 8px 14px; font-weight: 700;' + (r.entryTimeType === 'NONE' ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">None</button>' +
              '<button type="button" class="quick-jump-pill room-entry-type-btn' + (r.entryTimeType === 'CURFEW' ? ' active' : '') + '" data-val="CURFEW" onclick="selectEntryTimeType(&apos;CURFEW&apos;)" style="padding: 8px 14px; font-weight: 700;' + (r.entryTimeType === 'CURFEW' ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">Curfew</button>' +
            '</div>' +
            '<div id="roomCurfewTimeWrap" style="display: ' + (r.entryTimeType === 'CURFEW' ? 'block' : 'none') + ';">' +
              '<input type="time" id="roomEntryCurfewTime" value="' + escapeHtml(r.entryCurfewTime || '') + '" onchange="triggerAutoSave(&apos;room-sec-house-rules&apos;, &apos;immediate&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
            '</div>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom: 4px;">' +
            '<label for="roomNoticePeriodValue" style="font-size: 12.5px; font-weight: 700; color: var(--text); display: block; margin-bottom: 6px;">Notice period</label>' +
            '<input type="hidden" id="roomNoticePeriodUnit" value="' + escapeHtml(r.noticePeriodUnit || 'MONTHS') + '">' +
            '<div class="form-grid-2col" style="align-items: center;">' +
              '<input type="number" id="roomNoticePeriodValue" value="' + (typeof r.noticePeriodValue === 'number' ? r.noticePeriodValue : '') + '" placeholder="e.g. 1 or 30" min="0" step="1" oninput="triggerAutoSave(&apos;room-sec-house-rules&apos;, &apos;debounced&apos;)" onblur="triggerAutoSave(&apos;room-sec-house-rules&apos;, &apos;flush&apos;)" style="width: 100%; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; font-size: 13.5px; background: white;">' +
              '<div style="display: flex; gap: 6px;">' +
                '<button type="button" class="quick-jump-pill room-notice-unit-btn' + (r.noticePeriodUnit === 'DAYS' ? ' active' : '') + '" data-val="DAYS" onclick="selectNoticePeriodUnit(&apos;DAYS&apos;)" style="flex: 1; padding: 9px 10px; font-weight: 700;' + (r.noticePeriodUnit === 'DAYS' ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">Days</button>' +
                '<button type="button" class="quick-jump-pill room-notice-unit-btn' + (r.noticePeriodUnit !== 'DAYS' ? ' active' : '') + '" data-val="MONTHS" onclick="selectNoticePeriodUnit(&apos;MONTHS&apos;)" style="flex: 1; padding: 9px 10px; font-weight: 700;' + (r.noticePeriodUnit !== 'DAYS' ? ' background: var(--primary); color: white; border-color: var(--primary);' : '') + '">Months</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          renderInlineErrorDiv('room-sec-house-rules') +
        '</div>' +

        // SUBSECTION 5: PHOTOS
        '<div class="profile-card' + ((isAvail && missing.photos) ? ' room-card-required-error' : '') + '" id="room-sec-photos">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>📸</span> <span>Photos</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-photos') +
            '</div>' +
            '<span id="ring-slot-room-sec-photos">' + renderSectionProgressRing(comp.sections.photos) + '</span>' +
          '</div>' +
          '<div class="room-upload-box">' +
            '<div style="font-size: 12.5px; color: var(--text-muted); line-height: 1.4;">' +
              'Upload at least 2 photos (JPEG, PNG, WebP) to go live. Reorder or remove anytime.' +
            '</div>' +
            '<label for="roomPhotosInput" class="btn btn-outline" style="cursor: pointer; border-radius: 12px; padding: 9px 14px; font-size: 13px; font-weight: 700;">' +
              '+ Upload Photos' +
            '</label>' +
            '<input type="file" id="roomPhotosInput" accept="image/jpeg,image/png,image/webp,image/gif" multiple style="display: none;" onchange="handleRoomPhotosSelected(event)"' + disAttr + '>' +
          '</div>' +
          '<div id="roomPhotosRequiredHint" class="section-inline-error' + (photosReqHintText ? ' visible' : '') + '" style="margin-bottom: 8px;">' + escapeHtml(photosReqHintText) + '</div>' +
          photosHtml +
        '</div>' +

        // SUBSECTION 6: FURNISHING
        renderFurnishingRoomCard(furnishings) +

        // SUBSECTION 7: PARKING
        '<div class="profile-card" id="room-sec-parking">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">' +
            '<div class="section-title-cluster">' +
              '<div style="font-size: 16px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px;">' +
                '<span>🅿️</span> <span>Parking</span>' +
              '</div>' +
              renderSaveStatusSpan('room-sec-parking') +
            '</div>' +
            '<span id="ring-slot-room-sec-parking">' + renderSectionProgressRing(comp.sections.parking) + '</span>' +
          '</div>' +
          '<div class="selection-overview-list">' +
            renderOverviewRowHtml('roomParking', 'Parking availability', getParkingDisplayLabel(r.parking), 'Parking') +
          '</div>' +
          renderInlineErrorDiv('room-sec-parking') +
        '</div>' +
        '</div>' +

        (currentRoom
          ? '<div class="profile-minimal-actions" style="margin-top: 8px;">' +
              '<button type="button" class="profile-minimal-action-btn profile-delete-btn" onclick="deleteMyRoomListing()">' +
                '<span>Remove room details</span>' +
              '</button>' +
            '</div>'
          : '');

      container.innerHTML = topBarHtml + completionHtml + quickJumpHtml + sectionsHtml;
      syncRoomLiveUiInPlace();
    }

    function resolveRouteViewFromLocation() {
      const pathname = (window.location && window.location.pathname) ? window.location.pathname : '/';
      const urlParams = new URLSearchParams(window.location.search);
      const requestedView = urlParams.get('view');
      const pathMap = {
        '/preferences': 'preferences',
        '/profile': 'profile',
        '/profile/room': 'room',
        '/chats': 'chats',
        '/matches': 'chats',
        '/discover': 'discover'
      };
      if (pathMap[pathname]) return pathMap[pathname];
      if (requestedView === 'matches') return 'chats';
      if (requestedView && requestedView !== 'registration' && requestedView !== 'login') return requestedView;
      return 'discover';
    }

    function getRoutePathForTab(tabName) {
      const tabToPath = {
        discover: '/',
        chats: '/chats',
        profile: '/profile',
        room: '/profile/room',
        preferences: '/preferences',
        'profile-completion': '/?view=profile-completion'
      };
      return tabToPath[tabName] || '/';
    }

    function updateDocumentTitleForTab(tabName) {
      if (typeof document === 'undefined') return;
      const titles = {
        preferences: 'Match Preferences | Buddy – Thiruvananthapuram',
        profile: 'Profile | Buddy – Thiruvananthapuram',
        'profile-completion': 'Profile Strength | Buddy – Thiruvananthapuram',
        room: 'Room Details | Buddy – Thiruvananthapuram',
        chats: 'Chats | Buddy – Thiruvananthapuram'
      };
      document.title = titles[tabName] || 'Buddy – Person-First Flatmate & Roommate Discovery | Thiruvananthapuram';
    }

    // Navigation Switcher
    function navigateTab(tabName, options = {}) {
      if (tabName === 'login') {
        tabName = 'profile';
      }
      if (tabName === 'matches') {
        tabName = 'chats';
      }

      if (activeTabName === 'preferences' && tabName !== 'preferences' && !options.skipDirtyCheck && hasUnsavedPreferencesChanges()) {
        openDiscardPreferencesModal(() => navigateTab(tabName, { ...options, skipDirtyCheck: true }));
        return;
      }

      if (tabName === 'preferences' && !currentToken) {
        showToast('Sign in on your Profile to manage match preferences');
        navigateTab('profile', { skipDirtyCheck: true, replaceHistory: options.replaceHistory });
        return;
      }

      if (tabName === 'preferences' && activeTabName === 'preferences' && !options.forceReload) {
        const titleEl = document.getElementById('preferencesPageTitle');
        if (titleEl && typeof titleEl.focus === 'function') titleEl.focus({ preventScroll: true });
        return;
      }

      if (tabName === 'preferences' && activeTabName && activeTabName !== 'preferences' && activeTabName !== 'registration') {
        preferencesReturnTab = activeTabName;
      }

      if (activeTabName && activeTabName !== tabName && typeof flushAllAutoSaves === 'function') {
        flushAllAutoSaves({ keepalive: false });
      }

      activeTabName = tabName;

      if (tabName === 'registration') {
        document.body.classList.add('onboarding-mode');
      } else {
        document.body.classList.remove('onboarding-mode');
      }

      if (tabName === 'preferences') {
        document.body.classList.add('preferences-mode');
      } else {
        document.body.classList.remove('preferences-mode');
      }

      if (tabName === 'profile-completion') {
        document.body.classList.add('profile-completion-mode');
      } else {
        document.body.classList.remove('profile-completion-mode');
      }

      document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.m-nav-item').forEach(b => b.classList.remove('active'));
      const prefHeaderBtn = document.getElementById('headerMobilePrefBtn');
      if (prefHeaderBtn) prefHeaderBtn.classList.toggle('active', tabName === 'preferences');

      const targetView = document.getElementById('view-' + tabName);
      if (targetView) targetView.classList.add('active');

      if (typeof closeAllMatchTooltips === 'function') closeAllMatchTooltips();
      if (document.documentElement) document.documentElement.scrollLeft = 0;
      if (document.body) document.body.scrollLeft = 0;
      const appMainEl = typeof document.querySelector === 'function' ? document.querySelector('.app-main') : null;
      if (appMainEl) appMainEl.scrollLeft = 0;
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }

      const dnav = document.getElementById('dnav-' + tabName);
      if (dnav) dnav.classList.add('active');
      const mnav = document.getElementById('mnav-' + tabName);
      if (mnav) mnav.classList.add('active');

      updateDocumentTitleForTab(tabName);

      if (!options.fromPopState && tabName !== 'registration' && window.history && window.history.pushState) {
        const targetPath = getRoutePathForTab(tabName);
        const currentFull = (window.location.pathname || '/') + (window.location.search || '');
        if (options.replaceHistory) {
          window.history.replaceState({ view: tabName }, '', targetPath);
        } else if (currentFull !== targetPath) {
          window.history.pushState({ view: tabName }, '', targetPath);
        }
      }

      if (tabName === 'discover') {
        renderDeck();
        loadFeed();
      }
      if (tabName === 'chats') {
        closeChatAndBackToList();
        loadConversations();
      }
      if (tabName === 'profile') {
        renderProfileView();
        loadBlockedUsers().catch(() => {});
      }
      if (tabName === 'room') {
        if (!currentToken) {
          showToast('Sign in on your Profile to add room details');
          navigateTab('profile', { skipDirtyCheck: true, replaceHistory: options.replaceHistory });
          return;
        }
        profModalityGateError = '';
        const dnavProf = document.getElementById('dnav-profile');
        if (dnavProf) dnavProf.classList.add('active');
        const mnavProf = document.getElementById('mnav-profile');
        if (mnavProf) mnavProf.classList.add('active');
        renderRoomView();
      }
      if (tabName === 'preferences') {
        openPreferencesPage();
      }
      if (tabName === 'profile-completion') {
        renderProfileCompletionDashboard();
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
        if (document.documentElement) document.documentElement.scrollTop = 0;
        const titleEl = document.getElementById('profileCompletionTitle');
        if (titleEl && typeof titleEl.focus === 'function') titleEl.focus({ preventScroll: true });
      }
    }

    // App Initialization
    async function init() {
      const urlParams = new URLSearchParams(window.location.search);
      const demoPersona = urlParams.get('demo');
      const initialView = resolveRouteViewFromLocation();

      if (demoPersona && PERSONAS[demoPersona]) {
        await quickLoginPersona(demoPersona);
        navigateTab(initialView, { replaceHistory: true });
        return;
      }

      let savedToken = null;
      let savedPhone = null;
      try {
        savedToken = localStorage.getItem('buddy_token');
        savedPhone = localStorage.getItem('buddy_phone');
      } catch (e) {}
      if (!savedToken && savedPhone) {
        await tryRefreshAccessToken();
        savedToken = currentToken;
      }
      if (savedToken) {
        currentToken = savedToken;
        try {
          await loadUserProfile();
          if (!currentUser && currentToken) {
            await new Promise((r) => setTimeout(r, 400));
            await loadUserProfile();
          }
          if (currentUser && currentToken) {
            connectChatSocket();
            await loadFeed();
            await loadConversations();
            loadBlockedUsers().catch(() => {});
            navigateTab(initialView, { replaceHistory: true });
            return;
          }
        } catch (e) {
          // Token verification failed, fallback to guest
        }
      }

      // Guest: Browse Discover Feed without gating; Preferences redirects to Profile
      if (!currentToken) {
        currentUser = null;
        updateHeaderUser(null);
      }
      await loadFeed();
      if (initialView === 'preferences' || initialView === 'room') {
        showToast(initialView === 'room' ? 'Sign in on your Profile to add room details' : 'Sign in on your Profile to manage match preferences');
        navigateTab('profile', { replaceHistory: true });
      } else {
        navigateTab(initialView, { replaceHistory: true });
      }
    }

    // -------------------------------------------------------------
    // PROGRESSIVE CONVERSATIONAL ONBOARDING WIZARD LOGIC (BUMBLE-STYLE)
    // -------------------------------------------------------------
    async function startNewRegistration() {
      wizardCurrentStep = 1;
      activeTabName = 'registration';
      document.body.classList.remove('unauthenticated');
      document.body.classList.add('onboarding-mode');
      
      // Hide all panels, activate registration view
      document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
      const regView = document.getElementById('view-registration');
      if (regView) regView.classList.add('active');

      await populateWizardFromExistingProfile();
      updateWizardUI();
    }

    async function populateWizardFromExistingProfile() {
      if (!currentToken) return;
      try {
        const res = await fetch('/api/v1/profiles/me', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (res.ok) {
          const prof = await res.json();
          if (prof.displayName && document.getElementById('regName')) {
            document.getElementById('regName').value = prof.displayName;
          }
          if (prof.gender) {
            syncOptionCard('regGender', prof.gender);
          }
          if (prof.preferredGender) {
            syncOptionCard('regPrefGender', prof.preferredGender);
          }
          if (prof.birthDate && document.getElementById('regBirthDate')) {
            document.getElementById('regBirthDate').value = prof.birthDate.split('T')[0];
          }
          if (prof.occupation && document.getElementById('regOccupation')) {
            document.getElementById('regOccupation').value = prof.occupation;
          }
          if (prof.bio && document.getElementById('regBio')) {
            document.getElementById('regBio').value = prof.bio;
          }
          if (prof.modality) {
            selectedModality = prof.modality;
            document.querySelectorAll('.modality-select-card').forEach(c => {
              c.classList.toggle('selected', c.getAttribute('data-modality') === prof.modality);
            });
          }
          if (prof.maxBudget && document.getElementById('regMaxBudget')) {
            document.getElementById('regMaxBudget').value = prof.maxBudget;
          }
          if (prof.location && typeof prof.location === 'object') {
            setSingleSelectedLocation(prof.location, 'onboarding');
          } else if (prof.preferredSuburbs && prof.preferredSuburbs.length > 0) {
            const firstCode = prof.preferredSuburbs[0];
            const found = LOCAL_MAP_LOCATIONS.find(l => l.suburbCode === String(firstCode).toUpperCase());
            if (found) setSingleSelectedLocation(found, 'onboarding');
          }
        }
      } catch (e) {}
    }

    function pickOptionCard(inputId, value, cardEl) {
      const input = document.getElementById(inputId);
      if (input) input.value = value;
      const parent = cardEl.closest('.option-cards-list') || cardEl.parentElement;
      if (parent) {
        parent.querySelectorAll('.option-select-card').forEach(c => c.classList.remove('selected'));
      }
      cardEl.classList.add('selected');
    }

    function syncOptionCard(inputId, value) {
      const input = document.getElementById(inputId);
      if (input) input.value = value;
      document.querySelectorAll('.option-select-card').forEach(c => {
        const onclickAttr = c.getAttribute('onclick') || '';
        if (onclickAttr.includes("'" + inputId + "'") && c.getAttribute('data-val') === value) {
          const parent = c.closest('.option-cards-list') || c.parentElement;
          if (parent) parent.querySelectorAll('.option-select-card').forEach(sibling => sibling.classList.remove('selected'));
          c.classList.add('selected');
        }
      });
    }

    function cancelOnboarding() {
      document.body.classList.remove('onboarding-mode');
      const regView = document.getElementById('view-registration');
      if (regView) regView.classList.remove('active');
      navigateTab('profile');
    }

    async function dismissRegistrationWizard(options) {
      const opts = options || {};
      if (currentUser) {
        currentUser.registrationWizardDismissed = true;
        if (currentUser.profile) {
          currentUser.profile.registrationWizardDismissed = true;
        }
        try {
          localStorage.setItem('buddy_user', JSON.stringify({
            id: currentUser.id,
            phone: currentUser.phone,
            name: currentUser.name,
            avatar: currentUser.avatar,
            isOnboardingCompleted: Boolean(currentUser.isOnboardingCompleted),
            registrationWizardDismissed: true
          }));
        } catch (e) {}
      }
      saveWizardDismissedLocally(currentUser);

      if (currentToken && currentUser && currentUser.profile) {
        try {
          const payload = getMergedProfilePayload({
            registrationWizardDismissed: true,
            isOnboardingCompleted: Boolean(currentUser.isOnboardingCompleted)
          });
          const res = await fetch('/api/v1/profiles/me', {
            method: 'PUT',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            currentUser.profile = await res.json();
          }
        } catch (e) {}
      }

      document.body.classList.remove('onboarding-mode');
      const regView = document.getElementById('view-registration');
      if (regView) regView.classList.remove('active');

      if (opts.stayOnProfile) {
        renderProfileView();
        if (opts.scrollToSection) {
          jumpToSection(opts.scrollToSection);
        }
      } else {
        navigateTab('discover');
        showToast('You can complete your profile anytime from the Profile tab.');
      }
    }

    function goToOnboardingStep(stepNum) {
      wizardCurrentStep = stepNum;
      updateWizardUI();
    }

    function goBackOnboardingStep() {
      if (wizardCurrentStep > 1) {
        wizardCurrentStep--;
        updateWizardUI();
      }
    }

    function skipToStep(stepNum) {
      goToOnboardingStep(stepNum);
    }

    function updateWizardUI() {
      // Hide all steps, show active step
      document.querySelectorAll('.wizard-step').forEach(s => s.classList.remove('active'));
      const activeStepEl = document.getElementById('reg-step-' + wizardCurrentStep);
      if (activeStepEl) activeStepEl.classList.add('active');

      // Update top bar controls
      const backBtn = document.getElementById('obBackBtn');
      if (backBtn) backBtn.style.display = (wizardCurrentStep > 1 ? 'inline-flex' : 'none');
      
      const counter = document.getElementById('obStepCounter');
      if (counter) counter.textContent = 'Question ' + wizardCurrentStep + ' of 12';

      // Update progress fill percentage (1 to 12) strictly within track bounds
      const percent = Math.min(100, Math.max(0, Math.round(((wizardCurrentStep - 1) / 11) * 100)));
      const fillEl = document.getElementById('wizardProgressFill');
      if (fillEl) {
        fillEl.style.width = 'calc((100% - 36px) * ' + (percent / 100) + ')';
      }

      // 5 Subsections with completion ticks (✔)
      // Node 1: Basics (Steps 1, 2)
      const n1 = document.getElementById('node-step-1');
      const c1 = document.getElementById('circle-step-1');
      if (n1 && c1) {
        n1.classList.remove('active', 'completed');
        if (wizardCurrentStep > 2) {
          n1.classList.add('completed');
          c1.innerHTML = '✔';
        } else {
          n1.classList.add('active');
          c1.innerHTML = '1';
        }
      }

      // Node 2: About (Step 3)
      const n2 = document.getElementById('node-step-2');
      const c2 = document.getElementById('circle-step-2');
      if (n2 && c2) {
        n2.classList.remove('active', 'completed');
        if (wizardCurrentStep > 3) {
          n2.classList.add('completed');
          c2.innerHTML = '✔';
        } else if (wizardCurrentStep === 3) {
          n2.classList.add('active');
          c2.innerHTML = '2';
        } else {
          c2.innerHTML = '2';
        }
      }

      // Node 3: Housing (Steps 4, 5)
      const n3 = document.getElementById('node-step-3');
      const c3 = document.getElementById('circle-step-3');
      if (n3 && c3) {
        n3.classList.remove('active', 'completed');
        if (wizardCurrentStep > 5) {
          n3.classList.add('completed');
          c3.innerHTML = '✔';
        } else if (wizardCurrentStep >= 4 && wizardCurrentStep <= 5) {
          n3.classList.add('active');
          c3.innerHTML = '3';
        } else {
          c3.innerHTML = '3';
        }
      }

      // Node 4: Lifestyle (Steps 6, 7, 8, 9, 10)
      const n4 = document.getElementById('node-step-4');
      const c4 = document.getElementById('circle-step-4');
      if (n4 && c4) {
        n4.classList.remove('active', 'completed');
        if (wizardCurrentStep > 10) {
          n4.classList.add('completed');
          c4.innerHTML = '✔';
        } else if (wizardCurrentStep >= 6 && wizardCurrentStep <= 10) {
          n4.classList.add('active');
          c4.innerHTML = '4';
        } else {
          c4.innerHTML = '4';
        }
      }

      // Node 5: Finish (Steps 11, 12)
      const n5 = document.getElementById('node-step-5');
      const c5 = document.getElementById('circle-step-5');
      if (n5 && c5) {
        n5.classList.remove('active', 'completed');
        if (wizardCurrentStep >= 11) {
          n5.classList.add('active');
          c5.innerHTML = '5';
        } else {
          c5.innerHTML = '5';
        }
      }
    }

    function toggleSuburbPill(suburbCode, el) {
      el.classList.toggle('selected');
      const selectedPills = Array.from(document.querySelectorAll('#suburbPillsWrap .suburb-pill.selected'))
        .map(p => p.getAttribute('data-suburb') || p.textContent.trim().toUpperCase());
      document.getElementById('regSuburbs').value = selectedPills.join(', ');
    }

    function pickModalityCard(mod, el) {
      selectedModality = mod;
      document.querySelectorAll('.modality-select-card').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
    }

    function setRegAvatar(url) {
      document.getElementById('regPhotoUrl').value = url;
      document.getElementById('regPhotoPreview').src = url;
    }

    // STEP 11: Optional Trust Badge
    async function handleStepTrustBadge() {
      const email = document.getElementById('regInstEmail').value.trim();
      const type = document.getElementById('regInstType').value;
      if (email) {
        try {
          const reqRes = await fetch('/api/v1/auth/institution/verify-request', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ institutionType: type, institutionName: 'Technopark/CET', email })
          });
          const reqData = await reqRes.json();
          if (reqData.previewToken) {
            await fetch('/api/v1/auth/institution/verify-confirm', {
              method: 'POST',
              headers: {
                'Authorization': 'Bearer ' + currentToken,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ token: reqData.previewToken })
            });
          }
        } catch (e) {}
      }
      goToOnboardingStep(12);
    }

    function skipTrustBadge() {
      goToOnboardingStep(12);
    }

    function skipAndCompleteRegistration() {
      const photoInput = document.getElementById('regPhotoUrl');
      if (photoInput) photoInput.value = '';
      completeRegistrationAndLaunch();
    }

    function finishMandatoryAndLaunch() {
      completeRegistrationAndLaunch();
    }

    // Complete Registration & Launch
    async function completeRegistrationAndLaunch() {
      const name = document.getElementById('regName').value.trim() || 'Buddy User';
      const gender = document.getElementById('regGender').value;
      const prefGender = document.getElementById('regPrefGender').value;
      const birthDate = (document.getElementById('regBirthDate') && document.getElementById('regBirthDate').value) || '1998-05-15';
      const occupation = (document.getElementById('regOccupation') && document.getElementById('regOccupation').value.trim()) || 'Software Professional';
      const bio = (document.getElementById('regBio') && document.getElementById('regBio').value.trim()) || '';
      const rawSuburbs = (document.getElementById('regSuburbs') && document.getElementById('regSuburbs').value) || '';
      const suburbsFromHidden = rawSuburbs.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
      const chosenOnboardingLoc = onboardingSelectedLocation || (suburbsFromHidden.length > 0
        ? (LOCAL_MAP_LOCATIONS.find(l => l.suburbCode === suburbsFromHidden[0]) || { displayName: suburbsFromHidden[0], area: suburbsFromHidden[0], city: '' })
        : null);
      const maxBudget = parseInt(document.getElementById('regMaxBudget').value, 10) || 9500;

      const sleep = document.getElementById('regSleep').value;
      const clean = document.getElementById('regClean').value;
      const diet = document.getElementById('regDiet').value;
      const smoke = document.getElementById('regSmoke').value;
      const vibe = document.getElementById('regVibe') ? document.getElementById('regVibe').value : 'BALANCED_CASUAL';
      const photoUrl = document.getElementById('regPhotoUrl') ? document.getElementById('regPhotoUrl').value.trim() : '';

      // 1. Save Full Profile to Backend with isOnboardingCompleted: true
      try {
        const profBody = {
          displayName: name,
          gender: gender,
          preferredGender: prefGender,
          birthDate: birthDate,
          occupation: occupation,
          collegeOrCompany: occupation,
          bio: bio,
          modality: selectedModality,
          minBudget: 3000,
          maxBudget: maxBudget,
          moveInFlexibility: 'WITHIN_1_MONTH',
          isOnboardingCompleted: true
        };
        if (chosenOnboardingLoc) {
          profBody.location = chosenOnboardingLoc;
          if (chosenOnboardingLoc.suburbCode) {
            profBody.preferredSuburbs = [chosenOnboardingLoc.suburbCode];
          }
        } else if (suburbsFromHidden.length > 0) {
          profBody.preferredSuburbs = suburbsFromHidden;
        } else {
          profBody.location = {
            displayName: 'Kazhakkoottam, Thiruvananthapuram',
            area: 'Kazhakkoottam',
            city: 'Thiruvananthapuram',
            latitude: 8.5686,
            longitude: 76.8731,
            provider: 'curated',
            providerPlaceId: 'curated-tvm-kazhakkoottam'
          };
        }

        const profRes = await fetch('/api/v1/profiles/me', {
          method: 'PUT',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(profBody)
        });
        if (!profRes.ok) {
          const errData = await profRes.json();
          alert('Could not save profile: ' + (errData.detail || errData.title || 'Validation error'));
          return;
        }
      } catch (e) {
        alert('Network error while saving profile. Please try again.');
        return;
      }

      // 2. Upload Photo if provided
      if (photoUrl) {
        try {
          await fetch('/api/v1/profiles/me/photos', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              photoUrl: photoUrl,
              orderIndex: 0,
              isPrimary: true
            })
          });
        } catch (e) {}
      }

      // 3. Save Lifestyle & Vibe Preferences
      try {
        await fetch('/api/v1/lifestyle/me', {
          method: 'PUT',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            sleep: {
              sleepPattern: sleep,
              shiftSchedule: 'NORMAL_DAY',
              noiseSensitivity: 'LIGHT_SLEEPER'
            },
            cleanliness: {
              cleanlinessLevel: clean,
              kitchenSinkRule: 'IMMEDIATE_WASH',
              maidPreference: 'OPEN_TO_MAID'
            },
            dietary: {
              dietType: diet,
              kitchenPolicy: 'NO_RESTRICTIONS'
            },
            social: {
              guestFrequency: vibe === 'QUIET_SANCTUARY' ? 'NEVER' : vibe === 'SOCIALLY_ACTIVE' ? 'REGULAR_GUESTS' : 'OCCASIONAL_FRIENDS',
              overnightGuestPolicy: 'SAME_GENDER_ONLY',
              partyPreference: vibe === 'SOCIALLY_ACTIVE' ? 'FREQUENT' : 'NEVER_AT_HOME'
            },
            substances: {
              smokingHabit: smoke,
              alcoholHabit: 'TEETOTALER'
            },
            financial: {
              rentPaymentHabit: 'STRICT_1ST_OF_MONTH',
              acBillSplit: 'EQUAL_SPLIT',
              groceryTracking: 'SPLITWISE_APP'
            },
            work: {
              workMode: 'HYBRID',
              callFrequency: 'LOW',
              workspacePreference: 'PRIVATE_ROOM_DESK'
            }
          })
        });
      } catch (e) {}

      if (currentUser) {
        currentUser.name = name;
        currentUser.isOnboardingCompleted = true;
        if (photoUrl) currentUser.avatar = photoUrl;
      }

      document.body.classList.remove('onboarding-mode');
      updateHeaderUser(currentUser);
      await loadUserProfile();
      await loadFeed();
      await loadConversations();
      loadBlockedUsers().catch(() => {});

      // Check for deferred interest / like!
      if (pendingInterestCandidate) {
        const cand = pendingInterestCandidate;
        pendingInterestCandidate = null;
        try {
          const res = await fetch('/api/v1/discovery/swipe', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ candidateUserId: cand.userId, action: 'LIKE' })
          });
          const data = await res.json();
          navigateTab('discover');
          if (data && data.conversationId) {
            loadConversations().catch(() => {});
            showSwipeChatPrompt(cand, data.conversationId);
          } else {
            showToast('Liked ' + cand.displayName + '!');
          }
          return;
        } catch (e) {}
      }

      showToast('🎉 Profile registration complete! Discovery feed unlocked.');
      navigateTab('discover');
    }

    // -------------------------------------------------------------
    // DISCOVERY FEED, DISTANCE FILTER & SWIPING
    // -------------------------------------------------------------
    var activeDistanceFilterKm = (function readSavedSessionDistance() {
      try {
        if (typeof sessionStorage !== 'undefined') {
          const raw = sessionStorage.getItem('buddy_distance_filter');
          if (raw && raw !== 'all' && raw !== '100+') {
            const n = Number(raw);
            if (Number.isFinite(n) && n >= 10 && n <= 100) return Math.round(n);
          }
        }
      } catch (e) {}
      return null; // null = 100+ km (All)
    })();

    function updateDistanceFilterUi(kmOrNull) {
      const slider = document.getElementById('prefDistanceSlider');
      const chip = document.getElementById('prefDistanceChip');
      const val = (typeof kmOrNull === 'number' && kmOrNull >= 10 && kmOrNull <= 100) ? Math.round(kmOrNull) : null;
      if (slider) slider.value = val !== null ? String(val) : '110';
      if (chip) {
        if (val !== null) {
          chip.className = 'discover-distance-chip is-active';
          chip.innerHTML = 'Within ' + val + ' km <span aria-hidden="true">×</span>';
          chip.setAttribute('role', 'button');
          chip.setAttribute('tabindex', '0');
          chip.setAttribute('aria-label', 'Reset distance filter from Within ' + val + ' km to 100+ km');
          chip.onclick = () => resetDistanceFilter();
          chip.onkeydown = (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); resetDistanceFilter(); } };
        } else {
          chip.className = 'discover-distance-chip';
          chip.textContent = '100+ km (All)';
          chip.removeAttribute('role');
          chip.removeAttribute('tabindex');
          chip.removeAttribute('aria-label');
          chip.onclick = null;
          chip.onkeydown = null;
        }
      }
    }

    function previewDistanceFilter(rawVal) {
      const n = Number(rawVal);
      const km = (Number.isFinite(n) && n >= 10 && n <= 100) ? Math.round(n) : null;
      updateDistanceFilterUi(km);
    }

    async function applyDistanceFilter(rawVal) {
      const n = Number(rawVal);
      const km = (Number.isFinite(n) && n >= 10 && n <= 100) ? Math.round(n) : null;
      if (activeTabName === 'preferences') {
        if (!draftPreferences) draftPreferences = clonePreferences(currentPreferences);
        draftPreferences.maxDistanceKm = km;
        updatePreferencesDirtyUi();
        updateDistanceFilterUi(km);
        return;
      }

      activeDistanceFilterKm = km;
      updateDistanceFilterUi(km);
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('buddy_distance_filter', km !== null ? String(km) : 'all');
        }
      } catch (e) {}

      if (currentToken) {
        try {
          await fetch('/api/v1/preferences/me', {
            method: 'PUT',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ maxDistanceKm: activeDistanceFilterKm })
          });
        } catch (e) {}
      }
      await loadFeed();
    }

    function resetDistanceFilter() {
      return applyDistanceFilter(110);
    }

    function renderLocationPromptBanner(elId, hasLocation, needsReselect) {
      const el = document.getElementById(elId);
      if (!el) return;
      if (!currentToken || (hasLocation && !needsReselect)) {
        el.style.display = 'none';
        el.innerHTML = '';
        return;
      }
      const msg = needsReselect
        ? 'Your previous area could not be resolved. Please re-select your Location for distance matching.'
        : 'Set your Location to see nearby flatmates ordered by distance.';
      el.innerHTML =
        '<span>📍 ' + escapeHtml(msg) + '</span>' +
        '<button type="button" class="discover-loc-banner-btn" onclick="navigateToProfileSection(&apos;prof-sec-housing&apos;)">Set Location</button>';
      el.style.display = 'flex';
    }

    async function loadFeed() {
      try {
        const headers = {};
        if (currentToken) {
          headers['Authorization'] = 'Bearer ' + currentToken;
        }
        let hasSessionDistance = false;
        try {
          hasSessionDistance = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('buddy_distance_filter') !== null;
        } catch (e) {}
        const feedUrl = hasSessionDistance
          ? ('/api/v1/discovery/feed?maxDistanceKm=' + encodeURIComponent(activeDistanceFilterKm !== null ? String(activeDistanceFilterKm) : 'all'))
          : '/api/v1/discovery/feed';
        const res = await fetch(feedUrl, { headers });
        const data = await res.json();
        candidates = data.cards || [];
        currentCardIndex = 0;
        if (typeof data.activeMaxDistanceKm === 'number' || data.activeMaxDistanceKm === null) {
          activeDistanceFilterKm = data.activeMaxDistanceKm ?? null;
          if (currentPreferences) currentPreferences.maxDistanceKm = activeDistanceFilterKm;
        }
        updateDistanceFilterUi(activeDistanceFilterKm);
        renderLocationPromptBanner(
          'discoverLocationBanner',
          data.viewerHasLocation !== false,
          Boolean(data.viewerNeedsLocationReselect)
        );
        renderDeck();
      } catch (e) {
        // Fallback
      }
    }

    function renderDeck() {
      const stack = document.getElementById('cardStack');
      stack.innerHTML = '';

      if (candidates.length === 0) {
        const emptyHeading = activeDistanceFilterKm !== null
          ? ('No profiles within ' + activeDistanceFilterKm + ' km')
          : 'No profiles yet';
        const emptyAction = activeDistanceFilterKm !== null
          ? '<p style="font-size: 13px; color: var(--text-muted); max-width: 300px; line-height: 1.5;">Try widening your radius or switching to 100+ km to view all cities.</p>' +
            '<button type="button" class="btn btn-primary" onclick="resetDistanceFilter()" style="border-radius: 20px;">Show 100+ km (All)</button>'
          : '';
        stack.innerHTML =
          '<div style="width: 100%; height: 100%; min-height: 360px; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: var(--card-radius); padding: 32px 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 10px; box-shadow: var(--card-shadow);">' +
            '<div style="font-size: 44px;">👤</div>' +
            '<h3 style="font-size: 19px; font-weight: 800; color: var(--text);">' + escapeHtml(emptyHeading) + '</h3>' +
            emptyAction +
          '</div>';
        return;
      }

      if (currentCardIndex >= candidates.length) {
        stack.innerHTML = 
          '<div style="width: 100%; height: 100%; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: var(--card-radius); padding: 32px 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; box-shadow: var(--card-shadow);">' +
            '<div style="font-size: 52px;">🌟</div>' +
            '<h3 style="font-size: 20px; font-weight: 800;">All Candidates Explored!</h3>' +
            '<p style="font-size: 13px; color: var(--text-muted); max-width: 320px; line-height: 1.5;">' +
              'You have reviewed all available profiles matching your filters. Try rewinding your last swipe or widening your distance!' +
            '</p>' +
            '<div style="display: flex; gap: 10px; flex-wrap: wrap; justify-content: center;">' +
              '<button class="btn btn-primary" onclick="handleRewind()" style="border-radius: 20px;">↺ Rewind Last Swipe</button>' +
              '<button class="btn btn-outline" onclick="resetPreferencesAndReload()" style="border-radius: 20px;">Expand Filters ⚙️</button>' +
            '</div>' +
          '</div>';
        return;
      }

      // Render top 2 cards for depth
      for (let i = Math.min(candidates.length - 1, currentCardIndex + 1); i >= currentCardIndex; i--) {
        const c = candidates[i];
        const isTop = (i === currentCardIndex);
        const cardEl = document.createElement('div');
        cardEl.className = 'swipe-card' + (isTop ? '' : ' is-back-card');
        cardEl.id = 'deck-card-' + i;
        cardEl.style.zIndex = isTop ? '10' : '5';
        cardEl.style.transform = isTop ? 'scale(1)' : 'scale(0.96) translateY(12px)';

        const hasRoom = hasSavedRoom(c);
        const isRoomView = hasRoom && deckViewMode === 'room';
        cardEl.setAttribute('data-view-mode', isRoomView ? 'room' : 'profile');
        cardEl.setAttribute('data-user-id', c.userId || '');

        cardEl.innerHTML =
          '<div class="stamp-badge stamp-like" id="stamp-like-' + i + '">LIKE</div>' +
          '<div class="stamp-badge stamp-pass" id="stamp-pass-' + i + '">PASS</div>' +
          (isRoomView && c.roomListing
            ? renderRoomCardContentHtml({
                userId: c.userId,
                room: c.roomListing,
                photoIndex: deckRoomPhotoIndices[c.userId] || 0,
                toggleFn: 'toggleDeckCardRoomView',
                stepPhotoFn: 'stepDeckRoomPhoto',
                photoBoxClass: 'card-photo-box'
              })
            : renderProfileCardContentHtml({
                cand: c,
                compatibilityScore: c.compatibilityScore,
                hasRoom: hasRoom,
                toggleFn: 'toggleDeckCardRoomView',
                photoBoxClass: 'card-photo-box'
              }));

        stack.appendChild(cardEl);

        if (isTop) {
          attachCardSwipe(cardEl, i);
        }
      }
    }

    function attachCardSwipe(card, index) {
      let startX = 0, startY = 0, currentX = 0, isPointerDown = false, isDragging = false;

      function onStart(e) {
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('button, a, .match-tip-wrap, [role="tooltip"]')) {
          return;
        }
        isPointerDown = true;
        isDragging = false;
        currentX = 0;
        startX = e.type.includes('mouse') ? e.pageX : e.touches[0].clientX;
        startY = e.type.includes('mouse') ? e.pageY : e.touches[0].clientY;
      }

      function onMove(e) {
        if (!isPointerDown) return;
        const x = e.type.includes('mouse') ? e.pageX : e.touches[0].clientX;
        const y = e.type.includes('mouse') ? e.pageY : e.touches[0].clientY;
        const dx = x - startX;
        const dy = y - startY;

        if (!isDragging) {
          if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
            isPointerDown = false;
            return;
          }
          if (Math.abs(dx) < 8) return;
          isDragging = true;
          card.classList.add('dragging');
        }

        currentX = dx;
        const rotate = currentX * 0.08;
        card.style.transform = 'translate(' + currentX + 'px, 0px) rotate(' + rotate + 'deg)';

        const likeStamp = document.getElementById('stamp-like-' + index);
        const passStamp = document.getElementById('stamp-pass-' + index);
        if (likeStamp && passStamp) {
          if (currentX > 20) {
            likeStamp.style.opacity = Math.min(1, currentX / 70);
            passStamp.style.opacity = 0;
          } else if (currentX < -20) {
            passStamp.style.opacity = Math.min(1, -currentX / 70);
            likeStamp.style.opacity = 0;
          } else {
            likeStamp.style.opacity = 0;
            passStamp.style.opacity = 0;
          }
        }
      }

      function onEnd() {
        if (!isPointerDown) return;
        isPointerDown = false;
        if (!isDragging) return;
        isDragging = false;
        card.classList.remove('dragging');

        if (currentX > 85) executeSwipeAction(card, 'LIKE');
        else if (currentX < -85) executeSwipeAction(card, 'PASS');
        else {
          card.style.transform = 'translate(0px, 0px) rotate(0deg)';
          const likeStamp = document.getElementById('stamp-like-' + index);
          const passStamp = document.getElementById('stamp-pass-' + index);
          if (likeStamp) likeStamp.style.opacity = 0;
          if (passStamp) passStamp.style.opacity = 0;
        }
      }

      card.addEventListener('mousedown', onStart);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onEnd);
      card.addEventListener('touchstart', onStart, { passive: true });
      window.addEventListener('touchmove', onMove, { passive: true });
      window.addEventListener('touchend', onEnd);
    }

    async function executeSwipeAction(cardEl, action) {
      const candidate = candidates[currentCardIndex];
      if (!candidate) return;

      // 1. Guest Check: Must authenticate before performing interactions
      if (!currentToken) {
        cardEl.style.transition = 'transform 0.25s ease';
        cardEl.style.transform = 'translate(0px, 0px) rotate(0deg)';
        cardEl.style.opacity = '1';
        showGuestPromptModal(action === 'LIKE' ? 'like' : 'pass');
        return;
      }

      // Wait for any just-flushed profile auto-saves so eligibility reflects saved edits immediately
      if (activeAutoSaveFlushPromise) {
        try { await activeAutoSaveFlushPromise; } catch (e) {}
      }

      // 2. Basic Details Check (Matching, Express Interest, Chatting):
      // PASS is permitted; LIKE / SUPERLIKE requires ONLY Name, Gender, Profile Photo, and Living Modality
      if (action === 'LIKE' || action === 'SUPERLIKE') {
        const missingInterestFields = getMissingBasicFields(currentUser);
        if (missingInterestFields.length > 0) {
          cardEl.style.transition = 'transform 0.25s ease';
          cardEl.style.transform = 'translate(0px, 0px) rotate(0deg)';
          cardEl.style.opacity = '1';
          pendingInterestCandidate = candidate;
          showIncompleteRegModal(candidate.displayName, missingInterestFields);
          return;
        }
      }

      const dir = (action === 'LIKE' || action === 'SUPERLIKE') ? 1 : -1;

      cardEl.style.transition = 'transform 0.35s ease-out, opacity 0.3s';
      cardEl.style.transform = 'translate(' + (dir * 500) + 'px, 40px) rotate(' + (dir * 30) + 'deg)';
      cardEl.style.opacity = '0';

      try {
        const res = await fetch('/api/v1/discovery/swipe', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ candidateUserId: candidate.userId, action: action })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          cardEl.style.transition = 'transform 0.25s ease';
          cardEl.style.transform = 'translate(0px, 0px) rotate(0deg)';
          cardEl.style.opacity = '1';
          if (res.status === 403 && (action === 'LIKE' || action === 'SUPERLIKE')) {
            const backendMissing = Array.isArray(data.invalidParams) && data.invalidParams.length > 0
              ? data.invalidParams.map((p) => p.name).filter((k) => INTEREST_FIELD_META[k])
              : getMissingBasicFields(currentUser);
            pendingInterestCandidate = candidate;
            showIncompleteRegModal(candidate.displayName, backendMissing);
          } else {
            showToast(data.detail || data.title || 'Could not send interest');
          }
          return;
        }

        setTimeout(() => {
          currentCardIndex++;
          renderDeck();

          if ((action === 'LIKE' || action === 'SUPERLIKE') && data && data.conversationId) {
            loadConversations().catch(() => {});
            showSwipeChatPrompt(candidate, data.conversationId);
          }
        }, 180);

      } catch (e) {
        currentCardIndex++;
        renderDeck();
      }
    }

    function handleLike() {
      const card = document.getElementById('deck-card-' + currentCardIndex);
      if (card) executeSwipeAction(card, 'LIKE');
    }
    function handlePass() {
      const card = document.getElementById('deck-card-' + currentCardIndex);
      if (card) executeSwipeAction(card, 'PASS');
    }
    function handleSuperlike() { handleLike(); }

    async function handleRewind() {
      try {
        await fetch('/api/v1/discovery/rewind', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (currentCardIndex > 0) currentCardIndex--;
        renderDeck();
      } catch (e) {
        alert('Rewind limit reached.');
      }
    }

    // -------------------------------------------------------------
    // RESPONSIVE CHATS (DESKTOP LIST + MOBILE LIST)
    // -------------------------------------------------------------
    function showSwipeChatPrompt(candidate, conversationId) {
      if (!candidate || !conversationId) return;
      lastSwipedChatTarget = { candidate, conversationId };
      const banner = document.getElementById('swipeChatPromptBanner');
      if (!banner) return;
      const name = candidate.displayName || 'Flatmate';
      banner.innerHTML =
        '<span>Liked <strong>' + escapeHtml(name) + '</strong> — chat is ready.</span>' +
        '<div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">' +
          '<button type="button" id="swipeStartChatBtn" class="discover-loc-banner-btn" style="background: #059669;" onclick="openDirectChatFromSwipe()">Start Chat 💬</button>' +
          '<button type="button" class="btn btn-outline" style="padding: 4px 10px; font-size: 12px; border-radius: 10px;" onclick="dismissSwipeChatPrompt()" aria-label="Dismiss">✕</button>' +
        '</div>';
      banner.style.display = 'flex';
    }

    function dismissSwipeChatPrompt() {
      const banner = document.getElementById('swipeChatPromptBanner');
      if (banner) {
        banner.style.display = 'none';
        banner.innerHTML = '';
      }
      lastSwipedChatTarget = null;
    }

    async function openDirectChatFromSwipe() {
      const target = lastSwipedChatTarget;
      if (!target || !target.candidate) return;
      const missingBasics = getMissingBasicFields(currentUser);
      if (missingBasics.length > 0) {
        showIncompleteRegModal(target.candidate.displayName, missingBasics);
        return;
      }
      dismissSwipeChatPrompt();
      navigateTab('chats');
      await loadConversations();
      const existing = allLoadedConversations.find(
        (c) => c.id === target.conversationId || (c.participant && c.participant.id === target.candidate.userId)
      );
      if (existing) {
        await openChatWithConversation(existing);
      } else {
        await openChatWithConversation({
          id: target.conversationId,
          participant: {
            id: target.candidate.userId,
            displayName: target.candidate.displayName,
            avatarUrl: target.candidate.photos && target.candidate.photos[0] ? target.candidate.photos[0].photoUrl : target.candidate.avatarUrl,
            verificationBadge: target.candidate.verificationBadge || 'UNVERIFIED',
            isOnline: false
          },
          candidate: target.candidate
        });
      }
    }

    function getModalityBadgeText(mod) {
      if (mod === 'MODALITY_1') return 'I have a room';
      if (mod === 'MODALITY_2') return 'Seeking Room in Flat';
      if (mod === 'MODALITY_3') return 'Has Flat, Relocating';
      if (mod === 'MODALITY_4') return 'Team-Up First';
      return 'Buddy Member';
    }

    function getHomeIconSvg() {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' +
        '<polyline points="9 22 9 12 15 12 15 22"/>' +
      '</svg>';
    }

    function getProfileIconSvg() {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>' +
        '<circle cx="12" cy="7" r="4"/>' +
      '</svg>';
    }

    function renderViewToggleButtonHtml(userId, isRoomView, toggleFn) {
      const label = isRoomView ? 'View profile' : 'View room';
      const iconHtml = isRoomView ? getProfileIconSvg() : getHomeIconSvg();
      const tid = 'match-tip-' + (++tooltipIdSeq);
      return '<span class="match-tip-wrap">' +
        '<button type="button" class="match-home-toggle-btn' + (isRoomView ? ' active' : '') + '" onclick="event.stopPropagation(); ' + toggleFn + '(&apos;' + escapeHtml(userId) + '&apos;)" onmousedown="event.stopPropagation()" ontouchstart="event.stopPropagation()" onmouseenter="positionMatchTooltip(this.parentElement)" onfocus="positionMatchTooltip(this.parentElement)" aria-label="' + label + '" aria-pressed="' + (isRoomView ? 'true' : 'false') + '" aria-describedby="' + tid + '">' +
          iconHtml +
        '</button>' +
        '<span id="' + tid + '" class="match-tip-bubble" role="tooltip" aria-hidden="true">' + escapeHtml(label) + '</span>' +
      '</span>';
    }

    function hasSavedRoom(cand, roomFallbackObj) {
      const room = (cand && cand.roomListing) || (roomFallbackObj && roomFallbackObj.roomListing) || null;
      return Boolean(room && isRoomLive(room));
    }

    function toggleDeckCardRoomView(userId) {
      if (!userId) return;
      const candObj = candidates[currentCardIndex] || candidates.find(c => c.userId === userId);
      if (deckViewMode !== 'room' && !(candObj && hasSavedRoom(candObj))) {
        return;
      }
      deckViewMode = deckViewMode === 'room' ? 'profile' : 'room';
      renderDeck();
    }

    function stepDeckRoomPhoto(userId, delta, total) {
      if (!userId || !total) return;
      const curr = deckRoomPhotoIndices[userId] || 0;
      deckRoomPhotoIndices[userId] = (curr + delta + total) % total;
      renderDeck();
    }

    function mapDisplayLabel(raw, fn) {
      if (raw === undefined || raw === null || String(raw).trim() === '') return '';
      const out = fn(raw);
      if (!out || out === 'Add' || out === 'Not specified') return '';
      return String(out);
    }

    function formatSuburbLabel(sub) {
      if (!sub) return '';
      const code = String(sub).trim().toUpperCase();
      if (typeof LOCAL_MAP_LOCATIONS !== 'undefined' && Array.isArray(LOCAL_MAP_LOCATIONS)) {
        const found = LOCAL_MAP_LOCATIONS.find(l => l.suburbCode === code || l.name.toUpperCase() === code);
        if (found && found.name) return found.name;
      }
      return String(sub).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
    }

    function getCandidateLocationList(cand) {
      if (!cand) return [];
      if (cand.location && typeof cand.location === 'object') {
        const label = cand.location.displayName || [cand.location.area, cand.location.city].filter(Boolean).join(', ');
        if (label) return [label];
      }
      if (Array.isArray(cand.preferredLocations) && cand.preferredLocations.length > 0) {
        const first = cand.preferredLocations[0];
        const label = first && (first.displayName || first.name || (first.suburbCode ? formatSuburbLabel(first.suburbCode) : ''));
        if (label) return [label];
      }
      if (Array.isArray(cand.preferredSuburbs) && cand.preferredSuburbs.length > 0) {
        const first = formatSuburbLabel(cand.preferredSuburbs[0]);
        if (first) return [first];
      }
      return [];
    }

    function formatRoomLocationLabel(room) {
      const r = room || {};
      const parts = [r.locationLocality, r.locationCity].filter(v => typeof v === 'string' && v.trim().length > 0);
      if (parts.length > 0) return parts.join(', ');
      if (r.locationSuburb) return formatSuburbLabel(r.locationSuburb);
      return '';
    }

    let tooltipIdSeq = 0;

    function positionMatchTooltip(wrap) {
      if (!wrap || typeof wrap.querySelector !== 'function' || typeof window === 'undefined') return;
      const bubble = wrap.querySelector('.match-tip-bubble');
      if (!bubble || typeof bubble.getBoundingClientRect !== 'function') return;
      const inTopBar = typeof wrap.closest === 'function' && Boolean(wrap.closest('.card-top-badges'));
      if (wrap.classList && typeof wrap.classList.remove === 'function') {
        if (bubble && typeof bubble.setAttribute === 'function') bubble.setAttribute('aria-hidden', 'false');
        positionMatchTooltip(wrap);
      } else {
        wrap.classList.remove('is-open', 'is-hover-open', 'is-focus-open');
        if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'false');
        const bubble = typeof wrap.querySelector === 'function' ? wrap.querySelector('.match-tip-bubble') : null;
        if (bubble && typeof bubble.setAttribute === 'function') bubble.setAttribute('aria-hidden', 'true');
      }
    }

    function renderTooltipIconHtml(opts) {
      const o = opts || {};
      const tip = o.tooltip ? String(o.tooltip) : '';
      const ariaLabel = o.ariaLabel ? String(o.ariaLabel) : tip;
      const iconHtml = o.iconHtml ? String(o.iconHtml) : '';
      const btnClass = o.className ? (' ' + o.className) : '';
      const tid = 'match-tip-' + (++tooltipIdSeq);
      return '<span class="match-tip-wrap">' +
        '<button type="button" class="match-tip-trigger' + btnClass + '" ' +
          'aria-label="' + escapeHtml(ariaLabel) + '" ' +
          'aria-expanded="false" ' +
          'aria-describedby="' + tid + '" ' +
          'onclick="toggleMatchTooltip(this, event)" ' +
          'onmouseenter="positionMatchTooltip(this.parentElement)" ' +
          'onfocus="positionMatchTooltip(this.parentElement)" ' +
          'onmousedown="event.stopPropagation()" ' +
          'ontouchstart="event.stopPropagation()">' +
          iconHtml +
        '</button>' +
        '<span id="' + tid + '" class="match-tip-bubble" role="tooltip" aria-hidden="true">' +
          escapeHtml(tip) +
        '</span>' +
      '</span>';
    }

    function getWorkModeDisplayLabel(val) {
      return getParamOptionLabel('workMode', val, '');
    }

    function renderInfoCardHtml(opts) {
      const o = opts || {};
      const bodyHtml = o.bodyHtml ? String(o.bodyHtml) : '';
      if (!bodyHtml) return '';
      const cls = 'info-card' + (o.className ? (' ' + o.className) : '');
      const idAttr = o.id ? (' id="' + escapeHtml(o.id) + '"') : '';
      const titleHtml = o.title
        ? '<div class="info-card-header"><h3 class="info-card-title">' + escapeHtml(o.title) + '</h3>' + (o.headerExtraHtml || '') + '</div>'
        : '';
      return '<section class="' + cls + '"' + idAttr + '>' +
        titleHtml +
        '<div class="info-card-body">' + bodyHtml + '</div>' +
      '</section>';
    }

    function renderPropertyRowHtml(opts) {
      const o = opts || {};
      if (!o.label || o.value === undefined || o.value === null || String(o.value).trim() === '') return '';
      const iconHtml = o.icon
        ? '<span class="property-row-icon" data-icon="' + escapeHtml(o.icon) + '" aria-hidden="true">' + getMatchIconSvg(o.icon) + '</span>'
        : '';
      return '<div class="property-row">' +
        '<span class="property-row-left">' +
          iconHtml +
          '<span class="property-row-label">' + escapeHtml(o.label) + '</span>' +
        '</span>' +
        '<span class="property-row-val">' + escapeHtml(String(o.value)) + '</span>' +
      '</div>';
    }

    function resolveParamBadgeMeta(parameter, option, displayValue) {
      const meta = (typeof PARAM_METADATA !== 'undefined' && PARAM_METADATA[parameter]) ? PARAM_METADATA[parameter] : null;
      if (!meta) return null;
      let optEntry = (meta.options && option) ? meta.options[option] : null;
      if (!optEntry && meta.options && displayValue) {
        const norm = String(displayValue).trim().toLowerCase();
        const vals = Object.values(meta.options);
        optEntry = vals.find(v => v && v.value && v.value.toLowerCase() === norm) || null;
      }
      const valueText = displayValue !== undefined && displayValue !== null && String(displayValue).trim() !== ''
        ? String(displayValue).trim()
        : (optEntry && optEntry.value ? optEntry.value : '');
      if (!valueText) return null;
      const desc = (optEntry && optEntry.shortDescription) || meta.defaultDescription || '';
      return {
        label: meta.label,
        icon: meta.icon || 'default',
        value: valueText,
        shortDescription: desc,
        muted: Boolean(optEntry && optEntry.muted)
      };
    }

    function renderParamBadgeHtml(opts) {
      const o = opts || {};
      const resolved = resolveParamBadgeMeta(o.parameter, o.option, o.displayValue);
      if (!resolved) return '';
      const tid = 'match-tip-' + (++tooltipIdSeq);
      const popoverText = resolved.shortDescription
        ? (resolved.label + ': ' + resolved.shortDescription)
        : (resolved.label + ': ' + resolved.value);
      const ariaLabel = resolved.label + ': ' + resolved.value;
      const mutedCls = resolved.muted ? ' is-muted' : '';
      return '<span class="match-tip-wrap">' +
        '<button type="button" class="param-badge match-tip-trigger' + mutedCls + '" ' +
          'data-param="' + escapeHtml(o.parameter || '') + '" ' +
          (o.option ? ('data-option="' + escapeHtml(String(o.option)) + '" ') : '') +
          'aria-label="' + escapeHtml(ariaLabel) + '" ' +
          'aria-expanded="false" ' +
          'aria-describedby="' + tid + '" ' +
          'onclick="toggleMatchTooltip(this, event)" ' +
          'onmouseenter="positionMatchTooltip(this.parentElement)" ' +
          'onfocus="positionMatchTooltip(this.parentElement)" ' +
          'onmousedown="event.stopPropagation()" ' +
          'ontouchstart="event.stopPropagation()">' +
          '<span class="param-badge-icon" aria-hidden="true">' + getMatchIconSvg(resolved.icon) + '</span>' +
          '<span class="param-badge-text">' + escapeHtml(resolved.value) + '</span>' +
        '</button>' +
        '<span id="' + tid + '" class="match-tip-bubble param-popover" role="tooltip" aria-hidden="true">' +
          escapeHtml(popoverText) +
        '</span>' +
      '</span>';
    }

    function renderPlainInfoRowHtml(opts) {
      const o = opts || {};
      if (!o.label || o.value === undefined || o.value === null || String(o.value).trim() === '') return '';
      return '<div class="plain-kv-row">' +
        '<span class="plain-kv-label">' + escapeHtml(o.label) + ':</span>' +
        '<span class="plain-kv-val">' + escapeHtml(String(o.value)) + '</span>' +
      '</div>';
    }

    function renderPlainKvSectionHtml(title, rows) {
      const rowsHtml = (rows || []).map(r => renderPlainInfoRowHtml(r)).filter(Boolean).join('');
      if (!rowsHtml) return '';
      return renderInfoCardHtml({
        title: title,
        bodyHtml: '<div class="plain-kv-list">' + rowsHtml + '</div>'
      });
    }

    function renderParamGroupCardHtml(title, items) {
      const badgesHtml = (items || [])
        .map(item => renderParamBadgeHtml(item))
        .filter(Boolean)
        .join('');
      if (!badgesHtml) return '';
      return renderInfoCardHtml({
        title: title,
        bodyHtml: '<div class="param-badges-wrap">' + badgesHtml + '</div>'
      });
    }

    function renderKvSectionHtml(title, rows) {
      const validRows = (rows || []).filter(r => r && r.label && r.val !== undefined && r.val !== null && String(r.val).trim() !== '');
      if (validRows.length === 0) return '';
      const rowsHtml = validRows.map(r =>
        renderPropertyRowHtml({ icon: r.icon, label: r.label, value: r.val })
      ).join('');
      return renderInfoCardHtml({
        title: title,
        bodyHtml: '<div class="property-list">' + rowsHtml + '</div>'
      });
    }

    function getMatchIconSvg(kind) {
      const a = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
      const b = '</svg>';
      switch (kind) {
        case 'verified': return '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.5 12.5l2.3 2.3 4.8-5.2" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        case 'star': return a + '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' + b;
        case 'user': return a + '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' + b;
        case 'briefcase': return a + '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>' + b;
        case 'work': return a + '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/>' + b;
        case 'edu': return a + '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>' + b;
        case 'ruler': return a + '<path d="M21 6H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1z"/><path d="M6 6v3M10 6v2M14 6v3M18 6v2"/>' + b;
        case 'drink': return a + '<path d="M8 22h8M12 11v11M3 3h18l-9 8z"/>' + b;
        case 'smoke': return a + '<path d="M18 12H2v4h16"/><path d="M22 12v4"/><path d="M18 8c0-2-2-2-2-4"/><path d="M22 8c0-2-2-2-2-4"/>' + b;
        case 'sleep': return a + '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>' + b;
        case 'clean': return a + '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>' + b;
        case 'vibe': return a + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>' + b;
        case 'visitors': return a + '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' + b;
        case 'sharing': return a + '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>' + b;
        case 'bills': return a + '<path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="14" y2="13"/>' + b;
        case 'language': return a + '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>' + b;
        case 'sparkle': return a + '<path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z"/>' + b;
        case 'food': return a + '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3v7"/>' + b;
        case 'dog': return a + '<path d="M10 5.172C10 3.782 8.423 2.679 6.5 3c-2.823.47-4.113 6.006-4 7 .08.703 1.725 1.722 3.656 1 1.261-.472 1.96-1.45 2.344-2.5"/><path d="M14.267 5.172c0-1.39 1.577-2.493 3.5-2.172 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5"/><path d="M8 14v.5M16 14v.5M11.25 16.25h1.5L12 17z"/><path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444c0-1.061-.162-2.2-.493-3.309m-9.243-6.082A8.801 8.801 0 0 1 12 5c.78 0 1.5.108 2.161.306"/>' + b;
        case 'cook': return a + '<path d="M4 11h16"/><path d="M5 11v7a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>' + b;
        case 'home': return a + '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' + b;
        case 'heart': return a + '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>' + b;
        case 'calendar': return a + '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' + b;
        case 'wallet': return a + '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h2"/>' + b;
        case 'pin': return a + '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>' + b;
        case 'globe': return a + '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>' + b;
        case 'users': return a + '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' + b;
        default: return a + '<circle cx="12" cy="12" r="9"/>' + b;
      }
    }

    function renderIconChipHtml(iconName, val, label) {
      if (val === undefined || val === null || String(val).trim() === '') return '';
      const tip = label ? (label + ': ' + String(val)) : String(val);
      return '<span class="match-chip" data-icon="' + escapeHtml(iconName || '') + '" title="' + escapeHtml(tip) + '" aria-label="' + escapeHtml(tip) + '">' +
        getMatchIconSvg(iconName) +
        '<span>' + escapeHtml(String(val)) + '</span>' +
      '</span>';
    }

    function renderProfileDetailsHtml(cand) {
      const c = cand || {};
      const l = c.lifestyle || {};
      const sections = [];

      // 1. Lifestyle card (inline badges: Sleep, Cleanliness, Vibe)
      const rawSleep = l.sleepPattern || (l.sleep && l.sleep.sleepPattern);
      const rawClean = l.cleanlinessLevel || (l.cleanliness && l.cleanliness.cleanlinessLevel);
      const rawVibe = l.householdVibe || (l.household && l.household.householdVibe);
      const sleepVal = mapDisplayLabel(rawSleep, getSleepDisplayLabel);
      const cleanVal = mapDisplayLabel(rawClean, getCleanDisplayLabel);
      const vibeVal = mapDisplayLabel(rawVibe, getVibeDisplayLabel);
      const lifestyleItems = [
        { parameter: 'sleep', option: rawSleep, displayValue: sleepVal },
        { parameter: 'cleanliness', option: rawClean, displayValue: cleanVal },
        { parameter: 'vibe', option: rawVibe, displayValue: vibeVal }
      ].filter(item => item.displayValue);
      const highlights = Array.isArray(c.topHighlights) ? c.topHighlights.filter(Boolean) : [];
      if (lifestyleItems.length > 0) {
        sections.push(renderParamGroupCardHtml('Lifestyle', lifestyleItems));
      } else if (highlights.length > 0) {
        sections.push(renderInfoCardHtml({
          title: 'Lifestyle',
          bodyHtml: '<div class="match-chips-wrap">' + highlights.map(h => renderIconChipHtml('sparkle', h, 'Highlight')).join('') + '</div>'
        }));
      }

      // 2. Living habits card (inline badges: Visitors, Sharing and splitting, Bills)
      const rawGuest = l.guestFrequency || (l.social && l.social.guestFrequency);
      const rawSharing = l.sharingHabit || (l.household && l.household.sharingHabit);
      const rawBills = l.billsHabit || (l.household && l.household.billsHabit);
      const livingHabitsHtml = renderParamGroupCardHtml('Living habits', [
        { parameter: 'visitors', option: rawGuest, displayValue: mapDisplayLabel(rawGuest, getGuestDisplayLabel) },
        { parameter: 'sharing', option: rawSharing, displayValue: mapDisplayLabel(rawSharing, getSharingDisplayLabel) },
        { parameter: 'bills', option: rawBills, displayValue: mapDisplayLabel(rawBills, getBillsDisplayLabel) }
      ]);
      if (livingHabitsHtml) sections.push(livingHabitsHtml);

      // 3. About card (Bio + Work & Education plain rows + inline parameter badges)
      const bioText = typeof c.bio === 'string' ? c.bio.trim() : '';
      const occVal = typeof c.occupation === 'string' ? c.occupation.trim() : '';
      const compVal = typeof c.collegeOrCompany === 'string' ? c.collegeOrCompany.trim() : '';
      const rawDiet = l.dietType || (l.dietary && l.dietary.dietType);
      const rawAlcohol = l.alcoholHabit || (l.substances && l.substances.alcoholHabit);
      const rawSmoke = l.smokingHabit || (l.substances && l.substances.smokingHabit);
      const rawWork = l.workMode || (l.work && l.work.workMode);
      const genderVal = mapDisplayLabel(c.gender, getGenderDisplayLabel);
      const dietVal = mapDisplayLabel(rawDiet, getDietDisplayLabel);
      const drinkVal = c.drinking || mapDisplayLabel(rawAlcohol, getAlcoholDisplayLabel);
      const smokeVal = c.smoking || mapDisplayLabel(rawSmoke, getSmokeDisplayLabel);
      const workVal = mapDisplayLabel(rawWork, getWorkModeDisplayLabel);
      const languages = Array.isArray(c.languages) ? c.languages.filter(Boolean) : [];

      const eduCompVal = (compVal && compVal !== occVal)
        ? compVal
        : ((c.education && c.education !== occVal) ? c.education : '');
      const extraEduVal = (c.education && c.education !== compVal && c.education !== occVal && compVal) ? c.education : '';
      const workEduRowsHtml = [
        { label: 'Occupation', value: occVal },
        { label: 'Education / Company', value: eduCompVal },
        { label: 'Education', value: extraEduVal },
        { label: 'Work mode', value: workVal }
      ].map(r => renderPlainInfoRowHtml(r)).filter(Boolean).join('');

      const aboutItems = [
        { parameter: 'gender', option: c.gender, displayValue: genderVal },
        { parameter: 'pronouns', displayValue: c.pronouns },
        { parameter: 'height', displayValue: c.height },
        { parameter: 'food', option: rawDiet, displayValue: dietVal },
        { parameter: 'drinking', option: rawAlcohol, displayValue: drinkVal },
        { parameter: 'smoking', option: rawSmoke, displayValue: smokeVal },
        { parameter: 'kids', displayValue: c.kids },
        { parameter: 'politics', displayValue: c.politics },
        { parameter: 'zodiac', displayValue: c.zodiac },
        { parameter: 'religion', displayValue: c.religion },
        { parameter: 'languages', displayValue: languages.length > 0 ? languages.join(', ') : '' }
      ];
      const aboutBadgesHtml = aboutItems.map(item => renderParamBadgeHtml(item)).filter(Boolean).join('');

      if (bioText || workEduRowsHtml || aboutBadgesHtml) {
        const aboutBody =
          (bioText ? '<p class="match-bio-text">' + escapeHtml(bioText) + '</p>' : '') +
          (aboutBadgesHtml ? '<div class="param-badges-wrap">' + aboutBadgesHtml + '</div>' : '') +
          (workEduRowsHtml ? '<div class="plain-kv-list">' + workEduRowsHtml + '</div>' : '');
        sections.push(renderInfoCardHtml({ title: 'About', bodyHtml: aboutBody }));
      }

      // 4. Preferences card (inline badges; NO Modality here)
      const prefGenderVal = mapDisplayLabel(c.preferredGender, getGenderPrefDisplayLabel);
      const flexVal = mapDisplayLabel(c.moveInFlexibility, getFlexibilityDisplayLabel);
      const minB = (c.budgetRange && typeof c.budgetRange.min === 'number') ? c.budgetRange.min : c.minBudget;
      const maxB = (c.budgetRange && typeof c.budgetRange.max === 'number') ? c.budgetRange.max : c.maxBudget;
      let budgetText = '';
      if (typeof maxB === 'number' && maxB > 0) {
        budgetText = (typeof minB === 'number' && minB > 0 && minB < maxB)
          ? ('₹' + minB + ' – ₹' + maxB + '/mo')
          : ('Up to ₹' + maxB + '/mo');
      }
      const locList = getCandidateLocationList(c);
      const locParts = [];
      if (locList.length > 0) locParts.push(locList.join(', '));
      if (typeof c.distanceKm === 'number' && Number.isFinite(c.distanceKm)) {
        locParts.push(c.distanceKm + ' km away');
      }
      const prefLocHtml = renderParamGroupCardHtml('Preferences', [
        { parameter: 'budget', displayValue: budgetText },
        { parameter: 'location', displayValue: locParts.join(' • ') },
        { parameter: 'moveInFlexibility', option: c.moveInFlexibility, displayValue: flexVal },
        { parameter: 'preferredGender', option: c.preferredGender, displayValue: prefGenderVal }
      ]);
      if (prefLocHtml) sections.push(prefLocHtml);

      // 5. Interests & Causes cards
      const interestIds = Array.isArray(c.interests) ? c.interests.filter(Boolean) : [];
      if (interestIds.length > 0) {
        const interestChips = interestIds.map(id => {
          const item = (typeof INTERESTS_BY_ID !== 'undefined' && INTERESTS_BY_ID[id])
            ? INTERESTS_BY_ID[id]
            : { name: String(id).replace(/_/g, ' '), emoji: '✨' };
          return '<span class="match-chip">' +
            (item.emoji ? '<span aria-hidden="true">' + escapeHtml(item.emoji) + '</span>' : getMatchIconSvg('sparkle')) +
            '<span>' + escapeHtml(item.name) + '</span>' +
          '</span>';
        }).join('');
        sections.push(renderInfoCardHtml({
          title: 'Interests',
          bodyHtml: '<div class="match-chips-wrap">' + interestChips + '</div>'
        }));
      }

      const causes = Array.isArray(c.causes) ? c.causes.filter(Boolean) : [];
      if (causes.length > 0) {
        sections.push(renderInfoCardHtml({
          title: 'Causes',
          bodyHtml: '<div class="match-chips-wrap">' + causes.map(item => renderIconChipHtml('heart', item, 'Cause')).join('') + '</div>'
        }));
      }

      // 6. Prompts & extra photo cards
      const extraPhotos = Array.isArray(c.photos) ? c.photos.slice(1).filter(ph => ph && ph.photoUrl) : [];
      const prompts = Array.isArray(c.prompts)
        ? c.prompts.filter(p => p && (p.question || p.prompt) && (p.answer || p.response))
        : [];
      const cardCount = Math.max(prompts.length, extraPhotos.length);
      for (let i = 0; i < cardCount; i++) {
        const pr = prompts[i];
        const ph = extraPhotos[i];
        const promptBody =
          (ph ? '<img src="' + escapeHtml(ph.photoUrl) + '" class="match-photo-prompt-img" alt="' + escapeHtml(c.displayName || 'Profile photo') + '">' : '') +
          (pr
            ? '<div class="match-prompt-item">' +
                '<div class="match-prompt-q">' + escapeHtml(pr.question || pr.prompt) + '</div>' +
                '<div class="match-prompt-a">' + escapeHtml(pr.answer || pr.response) + '</div>' +
              '</div>'
            : '');
        if (promptBody) {
          sections.push(renderInfoCardHtml({ bodyHtml: promptBody }));
        }
      }

      return '<div class="match-sections-body">' + sections.join('') + '</div>';
    }

    function renderHeroPhotoCardHtml(opts) {
      const o = opts || {};
      const photoBoxClass = o.photoBoxClass || 'card-photo-box';
      const heroClass = o.heroClass ? (' ' + o.heroClass) : '';
      const imgClickAttr = o.onPhotoClick ? (' onclick="' + o.onPhotoClick + '"') : '';
      return '<div class="match-hero-card is-photo-hero' + heroClass + '">' +
        '<div class="' + photoBoxClass + '">' +
          '<div class="card-photo-media">' +
            '<img src="' + escapeHtml(o.photoUrl || '') + '" class="card-photo" alt="' + escapeHtml(o.photoAlt || '') + '"' + imgClickAttr + '>' +
            '<div class="card-gradient"></div>' +
          '</div>' +
          (o.middleHtml || '') +
          '<div class="card-top-badges">' +
            '<div class="match-tile-badge-cluster">' + (o.topLeftHtml || '') + '</div>' +
            '<div class="match-tile-badge-cluster">' + (o.topRightHtml || '') + '</div>' +
          '</div>' +
          (o.dotsHtml || '') +
          '<div class="card-info-overlay">' + (o.bottomOverlayHtml || '') + '</div>' +
        '</div>' +
        (o.factsHtml || '') +
      '</div>';
    }

    function renderProfileCardContentHtml(opts) {
      const c = opts.cand || {};
      const photoUrl = (c.photos && c.photos[0] && c.photos[0].photoUrl) || c.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80';
      const photoBoxClass = opts.photoBoxClass || 'card-photo-box';
      const score = opts.compatibilityScore !== undefined ? opts.compatibilityScore : c.compatibilityScore;
      const isVerified = Boolean(c.verificationBadge && c.verificationBadge !== 'UNVERIFIED');
      const modalityText = c.modality ? getModalityDisplayLabel(c.modality) : '';
      const displayName = c.displayName || 'Buddy Member';

      const verifiedBadgeHtml = isVerified
        ? renderTooltipIconHtml({
            iconHtml: getMatchIconSvg('verified'),
            tooltip: 'Verified member',
            ariaLabel: 'Verified member',
            className: 'verify-icon-btn'
          })
        : '';

      const compatBadgeHtml = (typeof score === 'number')
        ? renderTooltipIconHtml({
            iconHtml: '<span class="compat-badge">' + getMatchIconSvg('star') + '<span>' + score + '% match</span></span>',
            tooltip: score + '% compatibility based on lifestyle alignment',
            ariaLabel: score + '% compatibility match',
            className: 'compat-badge-trigger'
          })
        : '';

      const toggleBtnHtml = opts.hasRoom
        ? renderViewToggleButtonHtml(c.userId, false, opts.toggleFn)
        : '';

      const bottomOverlayHtml =
        '<div class="card-name-age">' +
          '<h3 class="card-name-text">' + escapeHtml(displayName) + (c.age ? ', ' + c.age : '') + '</h3>' +
          verifiedBadgeHtml +
        '</div>' +
        (modalityText ? '<span class="match-hero-modality-overlay">' + escapeHtml(modalityText) + '</span>' : '');

      const heroHtml = renderHeroPhotoCardHtml({
        photoUrl: photoUrl,
        photoAlt: displayName,
        photoBoxClass: photoBoxClass,
        topLeftHtml: compatBadgeHtml,
        topRightHtml: toggleBtnHtml,
        bottomOverlayHtml: bottomOverlayHtml,
        onPhotoClick: 'event.stopPropagation(); openPhotoViewer(&apos;' + escapeHtml(photoUrl) + '&apos;, &apos;' + escapeHtml(displayName) + '&apos;)'
      });

      return heroHtml + renderProfileDetailsHtml(c);
    }

    function renderRoomCardContentHtml(opts) {
      const r = opts.room || {};
      const roomPhotos = Array.isArray(r.photos) ? r.photos.filter(p => p && p.photoUrl) : [];
      const totalPhotos = roomPhotos.length;
      const pIdx = totalPhotos > 0 ? ((opts.photoIndex || 0) % totalPhotos) : 0;
      const roomPhotoUrl = (roomPhotos[pIdx] && roomPhotos[pIdx].photoUrl) || 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=600&q=80';
      const photoBoxClass = opts.photoBoxClass || 'card-photo-box';

      const photoNavHtml = totalPhotos > 1
        ? '<button type="button" class="match-room-photo-nav match-room-photo-prev" onclick="event.stopPropagation(); ' + opts.stepPhotoFn + '(&apos;' + escapeHtml(opts.userId) + '&apos;, -1, ' + totalPhotos + ')" onmousedown="event.stopPropagation()" ontouchstart="event.stopPropagation()" aria-label="Previous room photo">‹</button>' +
          '<button type="button" class="match-room-photo-nav match-room-photo-next" onclick="event.stopPropagation(); ' + opts.stepPhotoFn + '(&apos;' + escapeHtml(opts.userId) + '&apos;, 1, ' + totalPhotos + ')" onmousedown="event.stopPropagation()" ontouchstart="event.stopPropagation()" aria-label="Next room photo">›</button>'
        : '';

      const dotsHtml = totalPhotos > 1
        ? '<div class="match-carousel-dots" aria-hidden="true">' +
            roomPhotos.map((_, idx) => '<span class="match-carousel-dot' + (idx === pIdx ? ' active' : '') + '"></span>').join('') +
          '</div>'
        : '';

      const configLabel = mapDisplayLabel(r.configuration, getConfigurationDisplayLabel);
      const propLabel = mapDisplayLabel(r.propertyType, getPropertyTypeDisplayLabel);
      const roomHeading = [configLabel, propLabel].filter(Boolean).join(' ') || 'Room listing';
      const roomLocText = formatRoomLocationLabel(r);
      const rentText = r.monthlyRent > 0 ? ('₹' + r.monthlyRent + '/mo') : '';

      const toggleBtnHtml = renderViewToggleButtonHtml(opts.userId, true, opts.toggleFn);

      const factsHtml = (rentText || propLabel || configLabel || r.availableFrom)
        ? '<div class="match-hero-facts">' +
            '<div class="match-hero-facts-row">' +
              (rentText ? '<span class="match-hero-rent-pill">' + escapeHtml(rentText) + '</span>' : '') +
              (roomHeading ? '<span class="match-hero-modality">' + escapeHtml(roomHeading) + '</span>' : '') +
            '</div>' +
            (r.availableFrom ? '<div class="match-hero-subline">' + getMatchIconSvg('calendar') + '<span>Available from ' + escapeHtml(r.availableFrom) + '</span></div>' : '') +
          '</div>'
        : '';

      const heroHtml = renderHeroPhotoCardHtml({
        photoUrl: roomPhotoUrl,
        photoAlt: 'Room photo ' + (pIdx + 1),
        photoBoxClass: photoBoxClass,
        heroClass: 'is-room-hero',
        middleHtml: photoNavHtml,
        topLeftHtml: totalPhotos > 1 ? ('<span class="match-carousel-counter">' + (pIdx + 1) + ' / ' + totalPhotos + '</span>') : '',
        topRightHtml: toggleBtnHtml,
        dotsHtml: dotsHtml,
        bottomOverlayHtml:
          '<div class="card-name-age"><h3 class="card-name-text">' + escapeHtml(roomHeading) + '</h3></div>' +
          (roomLocText ? '<div class="card-workplace">' + getMatchIconSvg('pin') + ' ' + escapeHtml(roomLocText) + '</div>' : ''),
        factsHtml: factsHtml
      });

      return heroHtml + renderRoomPropertyDetailsHtml(r);
    }

    function renderRoomPropertyDetailsHtml(room) {
      const r = room || {};
      const sections = [];

      // 1. Rent and terms
      const rentRows = [];
      if (r.monthlyRent > 0) rentRows.push({ icon: 'wallet', label: 'Rent', val: '₹' + r.monthlyRent + '/mo' });
      if (r.securityDeposit !== undefined && r.securityDeposit !== null && (r.monthlyRent > 0 || r.securityDeposit > 0)) {
        rentRows.push({ icon: 'bills', label: 'Deposit', val: '₹' + r.securityDeposit });
      }
      if (r.maintenanceCharges !== undefined && r.maintenanceCharges !== null && r.maintenanceCharges !== '') {
        rentRows.push({ icon: 'bills', label: 'Maintenance', val: '₹' + r.maintenanceCharges + '/mo' });
      }
      const utilityLabel = mapDisplayLabel(r.utilityBilling, getUtilityBillingDisplayLabel);
      if (utilityLabel) rentRows.push({ icon: 'vibe', label: 'Electricity & water', val: utilityLabel });
      if (r.availableFrom) rentRows.push({ icon: 'calendar', label: 'Available from', val: r.availableFrom });
      if (typeof r.minimumStayMonths === 'number' && r.minimumStayMonths >= 1) {
        rentRows.push({ icon: 'calendar', label: 'Minimum stay', val: r.minimumStayMonths + ' month' + (r.minimumStayMonths === 1 ? '' : 's') });
      }
      const rentHtml = renderKvSectionHtml('Rent and terms', rentRows);
      if (rentHtml) sections.push(rentHtml);

      // 2. Occupancy
      const occRows = [];
      if (typeof r.maxOccupants === 'number' && Number.isInteger(r.maxOccupants) && r.maxOccupants >= 2) {
        occRows.push({ icon: 'users', label: 'Max occupants', val: String(r.maxOccupants) });
      }
      if (typeof r.bedsAvailable === 'number' && Number.isInteger(r.bedsAvailable) && r.bedsAvailable >= 1) {
        occRows.push({ icon: 'sleep', label: 'Beds available', val: String(r.bedsAvailable) });
      }
      const occHtml = renderKvSectionHtml('Occupancy', occRows);
      if (occHtml) sections.push(occHtml);

      // 3. Furnishing (chips grouped by category)
      const furnishings = Array.isArray(r.furnishings) ? r.furnishings.filter(Boolean) : [];
      if (furnishings.length > 0) {
        const selectedSet = new Set(furnishings);
        const groupedHtml = FURNISHING_CATEGORIES.map(cat => {
          const matched = cat.items.filter(item => selectedSet.has(item.id));
          if (matched.length === 0) return '';
          return '<div class="match-chips-group">' +
            '<div class="match-chips-sublabel">' + escapeHtml(cat.name) + '</div>' +
            '<div class="match-chips-wrap">' +
              matched.map(item => '<span class="match-chip">' + (item.emoji ? escapeHtml(item.emoji) + ' ' : '') + escapeHtml(item.name) + '</span>').join('') +
            '</div>' +
          '</div>';
        }).filter(Boolean).join('');

        const uncategorized = furnishings.filter(id => !FURNISHING_BY_ID[id]);
        const fallbackChipsHtml = uncategorized.length > 0
          ? '<div class="match-chips-group">' +
              '<div class="match-chips-wrap">' +
                uncategorized.map(id => '<span class="match-chip">' + escapeHtml(String(id).replace(/_/g, ' ')) + '</span>').join('') +
              '</div>' +
            '</div>'
          : '';

        if (groupedHtml || fallbackChipsHtml) {
          sections.push(renderInfoCardHtml({
            title: 'Furnishing',
            bodyHtml: groupedHtml + fallbackChipsHtml
          }));
        }
      }

      // 4. Parking
      const parkingLabel = mapDisplayLabel(r.parking, getParkingDisplayLabel);
      if (parkingLabel) {
        sections.push(renderKvSectionHtml('Parking', [{ icon: 'home', label: 'Parking availability', val: parkingLabel }]));
      }

      // 5. House rules (ParamBadge pills for pets, smoking/drinking, cooking, visitors + plain rows for curfew/notice)
      const ruleBadges = [];
      if (typeof r.petsAllowed === 'boolean') {
        ruleBadges.push({ parameter: 'roomPetsAllowed', option: r.petsAllowed ? 'YES' : 'NO' });
      }
      if (r.substancePolicy) {
        ruleBadges.push({ parameter: 'roomSubstancePolicy', option: r.substancePolicy });
      }
      if (typeof r.cookingAllowed === 'boolean') {
        ruleBadges.push({ parameter: 'roomCookingAllowed', option: r.cookingAllowed ? 'YES' : 'NO' });
      }
      if (r.visitorsPolicy) {
        ruleBadges.push({ parameter: 'roomVisitorsPolicy', option: r.visitorsPolicy });
      }
      const ruleBadgesHtml = ruleBadges.map(item => renderParamBadgeHtml(item)).filter(Boolean).join('');

      const extraRuleRows = [];
      if (r.entryTimeType === 'NONE') {
        extraRuleRows.push({ icon: 'sleep', label: 'Entry time', value: 'None' });
      } else if (r.entryTimeType === 'CURFEW') {
        extraRuleRows.push({ icon: 'sleep', label: 'Entry time', value: 'Curfew' + (r.entryCurfewTime ? ' (' + r.entryCurfewTime + ')' : '') });
      }
      if (typeof r.noticePeriodValue === 'number' && r.noticePeriodUnit) {
        extraRuleRows.push({ icon: 'calendar', label: 'Notice period', value: r.noticePeriodValue + ' ' + (r.noticePeriodUnit === 'DAYS' ? 'days' : 'months') });
      }
      const extraRulesHtml = extraRuleRows.map(row => renderPropertyRowHtml(row)).filter(Boolean).join('');

      if (ruleBadgesHtml || extraRulesHtml) {
        const rulesBodyHtml =
          (ruleBadgesHtml ? '<div class="param-badges-wrap">' + ruleBadgesHtml + '</div>' : '') +
          (extraRulesHtml ? '<div class="property-list">' + extraRulesHtml + '</div>' : '');
        sections.push(renderInfoCardHtml({ title: 'House rules', bodyHtml: rulesBodyHtml }));
      }

      return '<div class="match-sections-body">' + sections.join('') + '</div>';
    }

    let allLoadedConversations = [];
    let activeConversationId = null;
    let activeMessages = [];
    let chatSocket = null;
    let chatReconnectTimer = null;
    let chatReconnectAttempts = 0;
    let chatTypingTimer = null;
    let partnerModalUserId = null;
    let partnerModalViewMode = 'profile';
    let partnerModalPhotoIndex = 0;
    let partnerModalCandidate = null;
    let pendingBlockTarget = null;

    function formatChatTimestamp(isoStr) {
      if (!isoStr) return '';
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return '';
      const now = new Date();
      const sameDay = d.toDateString() === now.toDateString();
      if (sameDay) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    function sendSocketEvent(eventName, payload) {
      if (chatSocket && chatSocket.readyState === 1) {
        try {
          chatSocket.send(JSON.stringify({ event: eventName, payload: payload || {} }));
        } catch (e) {}
      }
    }

    function disconnectChatSocket() {
      if (chatReconnectTimer) {
        clearTimeout(chatReconnectTimer);
        chatReconnectTimer = null;
      }
      chatReconnectAttempts = 0;
      if (chatSocket) {
        try {
          chatSocket.onclose = null;
          chatSocket.close();
        } catch (e) {}
        chatSocket = null;
      }
    }

    function scheduleSocketReconnect() {
      if (!currentToken || chatReconnectTimer || typeof WebSocket === 'undefined') return;
      const delay = Math.min(15000, 1000 * Math.pow(2, chatReconnectAttempts));
      chatReconnectAttempts = Math.min(chatReconnectAttempts + 1, 5);
      chatReconnectTimer = setTimeout(() => {
        chatReconnectTimer = null;
        connectChatSocket();
      }, delay);
    }

    function connectChatSocket() {
      if (!currentToken || typeof WebSocket === 'undefined' || typeof window === 'undefined' || !window.location || !window.location.host) {
        return;
      }
      if (chatSocket && (chatSocket.readyState === 0 || chatSocket.readyState === 1)) {
        return;
      }
      try {
        const proto = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
        const url = proto + window.location.host + '/ws?token=' + encodeURIComponent(currentToken);
        const ws = new WebSocket(url);
        chatSocket = ws;

        ws.onopen = () => {
          const isReconnect = chatReconnectAttempts > 0;
          chatReconnectAttempts = 0;
          if (isReconnect) {
            loadConversations().catch(() => {});
            if (activeConversationId) {
              loadConversationMessages(activeConversationId).catch(() => {});
            }
          }
        };

        ws.onmessage = (evt) => {
          let parsed = null;
          try {
            parsed = JSON.parse(String(evt.data || ''));
          } catch (e) {}
          if (!parsed || !parsed.event) return;
          handleSocketEvent(parsed.event, parsed.payload || {});
        };

        ws.onclose = () => {
          if (chatSocket === ws) chatSocket = null;
          scheduleSocketReconnect();
        };

        ws.onerror = () => {
          // onclose handles reconnect
        };
      } catch (e) {}
    }

    function updateMessageStatusDom(msgId, status) {
      const el = document.querySelector('[data-msg-id="' + msgId + '"] .msg-status-label');
      if (!el) return;
      const label = status === 'READ' ? 'Read' : (status === 'DELIVERED' ? 'Delivered' : 'Sent');
      el.textContent = label;
      el.classList.toggle('is-read', status === 'READ');
    }

    function updateUnreadBadges() {
      const totalUnread = allLoadedConversations.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0);
      const badge = document.getElementById('headerChatsBadge');
      if (badge) {
        badge.textContent = String(totalUnread > 0 ? totalUnread : allLoadedConversations.length);
        badge.style.display = (totalUnread > 0 || allLoadedConversations.length > 0) ? 'inline-block' : 'none';
      }
      const pill = document.getElementById('chatsHeaderPill');
      if (pill) {
        pill.textContent = totalUnread > 0 ? (totalUnread + ' unread') : String(allLoadedConversations.length);
      }
    }

    function handleSocketEvent(eventName, payload) {
      if (eventName === 'NEW_MESSAGE') {
        const msg = payload;
        if (!msg || !msg.conversationId) return;

        const conv = allLoadedConversations.find((c) => c.id === msg.conversationId);
        const isCurrentlyViewing = activeTabName === 'chats' && activeConversationId === msg.conversationId && document.getElementById('activeChatContainer')?.style.display === 'flex';

        if (conv) {
          conv.lastMessage = msg;
          conv.lastMessageAt = msg.createdAt;
          if (currentUser && msg.senderUserId !== currentUser.id && !isCurrentlyViewing) {
            conv.unreadCount = (Number(conv.unreadCount) || 0) + 1;
          }
          allLoadedConversations.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
        } else {
          loadConversations().catch(() => {});
        }

        if (activeConversationId === msg.conversationId) {
          if (!activeMessages.some((m) => m.id === msg.id)) {
            activeMessages.push(msg);
            appendChatMessageBubble(msg);
          }
          if (currentUser && msg.senderUserId !== currentUser.id && isCurrentlyViewing) {
            sendSocketEvent('MARK_READ', { conversationId: msg.conversationId });
            if (conv) conv.unreadCount = 0;
          }
        }

        updateUnreadBadges();
        renderConversationsList();
        return;
      }

      if (eventName === 'MESSAGE_DELIVERED') {
        const ids = Array.isArray(payload.messageIds) ? payload.messageIds : [];
        if (activeConversationId === payload.conversationId) {
          for (const m of activeMessages) {
            if (ids.includes(m.id) && m.status === 'SENT') {
              m.status = 'DELIVERED';
              updateMessageStatusDom(m.id, 'DELIVERED');
            }
          }
        }
        return;
      }

      if (eventName === 'MESSAGE_READ') {
        const ids = Array.isArray(payload.messageIds) ? payload.messageIds : [];
        if (activeConversationId === payload.conversationId) {
          for (const m of activeMessages) {
            if (ids.includes(m.id)) {
              m.status = 'READ';
              m.readAt = payload.readAt;
              updateMessageStatusDom(m.id, 'READ');
            }
          }
        }
        return;
      }

      if (eventName === 'PRESENCE') {
        const nowIso = new Date().toISOString();
        const conv = allLoadedConversations.find((c) => c.participant && c.participant.id === payload.userId);
        if (conv && conv.participant) {
          conv.participant.isOnline = Boolean(payload.online);
          conv.participant.lastSeenAt = payload.lastSeenAt || nowIso;
        }
        if (activeChatPartner && activeChatPartner.userId === payload.userId) {
          updateChatHeaderPresence(Boolean(payload.online), payload.lastSeenAt || (conv && conv.participant && conv.participant.lastSeenAt) || nowIso);
        }
        renderConversationsList();
        return;
      }

      if (eventName === 'TYPING') {
        if (activeConversationId === payload.conversationId) {
          const conv = allLoadedConversations.find((c) => c.id === activeConversationId);
          const p = conv && conv.participant ? conv.participant : null;
          if (payload.isTyping) {
            const stEl = document.getElementById('chatStatus');
            if (stEl) {
              stEl.textContent = 'Typing...';
              stEl.style.display = 'block';
            }
          } else {
            updateChatHeaderPresence(Boolean(p && p.isOnline), p && p.lastSeenAt);
          }
        }
        return;
      }

      if (eventName === 'USER_BLOCKED') {
        const blockedIds = new Set([payload.blockerUserId, payload.blockedUserId].filter(Boolean));
        allLoadedConversations = allLoadedConversations.filter((c) => {
          if (payload.conversationId && c.id === payload.conversationId) return false;
          if (c.participant && currentUser && c.participant.id !== currentUser.id && blockedIds.has(c.participant.id)) {
            return false;
          }
          return true;
        });
        if (Array.isArray(candidates) && candidates.length > 0 && currentUser) {
          const otherId = payload.blockerUserId === currentUser.id ? payload.blockedUserId : payload.blockerUserId;
          if (otherId) {
            candidates = candidates.filter((c) => c.userId !== otherId);
            if (activeTabName === 'discover') renderDeck();
          }
        }
        if (activeConversationId && activeConversationId === payload.conversationId) {
          setChatInputEnabled(false, 'This conversation is unavailable because a user was blocked.');
          showToast('Conversation blocked');
          closeChatAndBackToList();
        }
        updateUnreadBadges();
        renderConversationsList();
        return;
      }

      if (eventName === 'USER_UNBLOCKED') {
        loadConversations().catch(() => {});
        loadBlockedUsers().catch(() => {});
      }
    }

    async function loadConversations() {
      if (!currentToken || getMissingBasicFields(currentUser).length > 0) {
        allLoadedConversations = [];
        const badge = document.getElementById('headerChatsBadge');
        if (badge) badge.style.display = 'none';
        renderConversationsList();
        return;
      }
      try {
        const convRes = await fetch('/api/v1/conversations', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        const convData = convRes.ok ? await convRes.json() : { conversations: [] };
        allLoadedConversations = Array.isArray(convData.conversations) ? convData.conversations : [];
        renderLocationPromptBanner(
          'chatsLocationBanner',
          convData.viewerHasLocation !== false,
          Boolean(convData.viewerNeedsLocationReselect)
        );
        updateUnreadBadges();
        renderConversationsList();
      } catch (e) {
        allLoadedConversations = [];
        renderConversationsList();
      }
    }

    let currentRenderedConversations = [];
    let activeChatFilter = 'all';
    let openChatRowMenuId = null;

    function setChatFilter(filter) {
      activeChatFilter = filter === 'unread' ? 'unread' : 'all';
      const allTab = document.getElementById('chatTabAll');
      const unreadTab = document.getElementById('chatTabUnread');
      if (allTab) {
        allTab.classList.toggle('active', activeChatFilter === 'all');
        allTab.setAttribute('aria-selected', activeChatFilter === 'all' ? 'true' : 'false');
      }
      if (unreadTab) {
        unreadTab.classList.toggle('active', activeChatFilter === 'unread');
        unreadTab.setAttribute('aria-selected', activeChatFilter === 'unread' ? 'true' : 'false');
      }
      renderConversationsList();
    }

    function updateChatHeaderPresence(isOnline, lastSeenAt) {
      const dotEl = document.getElementById('chatHeaderDot');
      if (dotEl) {
        dotEl.innerHTML = renderStatusDot(Boolean(isOnline));
      }
      const stEl = document.getElementById('chatStatus');
      if (stEl) {
        const text = formatLastOnline(Boolean(isOnline), lastSeenAt);
        stEl.textContent = text;
        stEl.style.display = text ? 'block' : 'none';
      }
    }

    function toggleChatRowMenu(evt, convId) {
      if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
      openChatRowMenuId = openChatRowMenuId === convId ? null : convId;
      document.querySelectorAll('.chat-row-menu').forEach((menuEl) => {
        menuEl.classList.toggle('active', menuEl.getAttribute('data-menu-conv-id') === openChatRowMenuId);
      });
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('click', () => {
        if (openChatRowMenuId) {
          openChatRowMenuId = null;
          document.querySelectorAll('.chat-row-menu.active').forEach((el) => el.classList.remove('active'));
        }
      });
    }

    async function removeChatFromList(evt, convId) {
      if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
      openChatRowMenuId = null;
      if (!convId || !currentToken) return;
      try {
        const res = await fetch('/api/v1/conversations/' + encodeURIComponent(convId) + '/remove', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          showToast(errData.detail || 'Could not remove chat');
          return;
        }
        allLoadedConversations = allLoadedConversations.filter((c) => c.id !== convId);
        if (activeConversationId === convId) {
          closeChatAndBackToList();
        }
        updateUnreadBadges();
        renderConversationsList();
        showToast('Removed from chat list');
        loadFeed().catch(() => {});
      } catch (e) {
        showToast('Error removing chat');
      }
    }

    function renderConversationsList() {
      currentRenderedConversations = activeChatFilter === 'unread'
        ? allLoadedConversations.filter((c) => (Number(c.unreadCount) || 0) > 0)
        : [...allLoadedConversations];
      renderDesktopConversations(currentRenderedConversations);
      renderMobileConversations(currentRenderedConversations);
    }

    function openChatByIndex(idx) {
      const item = currentRenderedConversations[idx];
      if (item) return openChatWithConversation(item);
      return Promise.resolve();
    }

    function openCandidateByIndex(idx) {
      const item = currentRenderedConversations[idx];
      if (item) {
        const partnerId = item.participant && item.participant.id;
        return viewPartnerProfileById(partnerId);
      }
      return Promise.resolve();
    }

    function renderChatListRowHtml(conv, idx) {
      const p = conv.participant || {
        id: '',
        displayName: 'Flatmate',
        avatarUrl: '',
        isOnline: false
      };
      const avatar = p.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80';
      const name = p.displayName || 'Flatmate';
      const lastMsg = conv.lastMessage;
      const snippet = lastMsg && lastMsg.content ? lastMsg.content : 'Say hello';
      const ts = formatChatTimestamp((lastMsg && lastMsg.createdAt) || conv.lastMessageAt);
      const unread = Number(conv.unreadCount) || 0;
      const presenceText = formatLastOnline(Boolean(p.isOnline), p.lastSeenAt);

      const distText = (typeof conv.distanceKm === 'number' && Number.isFinite(conv.distanceKm))
        ? (Math.max(1, Math.round(conv.distanceKm)) + ' km away')
        : '';
      const convIdEsc = escapeHtml(conv.id || '');

      return '<div class="chat-conv-row" data-conv-id="' + convIdEsc + '" data-user-id="' + escapeHtml(p.id || '') + '" onclick="openChatByIndex(' + idx + ')">' +
        '<button type="button" class="chat-conv-avatar-btn" onclick="event.stopPropagation(); openPhotoViewer(&apos;' + escapeHtml(avatar) + '&apos;, &apos;' + escapeHtml(name) + '&apos;)" aria-label="View ' + escapeHtml(name) + ' photo">' +
          '<img src="' + escapeHtml(avatar) + '" class="chat-conv-avatar" alt="' + escapeHtml(name) + '">' +
          renderStatusDot(Boolean(p.isOnline), 'status-dot-avatar') +
        '</button>' +
        '<div class="chat-conv-info">' +
          '<div class="chat-conv-top">' +
            '<span class="chat-conv-name">' + escapeHtml(name) + '</span>' +
            (ts ? '<span class="chat-conv-time">' + escapeHtml(ts) + '</span>' : '') +
          '</div>' +
          (presenceText ? '<div class="chat-conv-presence">' + escapeHtml(presenceText) + '</div>' : '') +
          '<div class="chat-conv-bottom">' +
            '<span class="chat-conv-snippet' + (unread > 0 ? ' unread' : '') + '">' + escapeHtml(snippet) + '</span>' +
            (unread > 0 ? '<span class="chat-unread-badge" aria-label="' + unread + ' unread messages">' + unread + '</span>' : '') +
          '</div>' +
          (distText ? '<div class="chat-conv-dist">' + escapeHtml(distText) + '</div>' : '') +
        '</div>' +
        '<div class="chat-row-actions">' +
          '<button type="button" class="chat-row-menu-btn" onclick="toggleChatRowMenu(event, &apos;' + convIdEsc + '&apos;)" aria-label="Chat actions for ' + escapeHtml(name) + '">⋯</button>' +
          '<div class="chat-row-menu' + (openChatRowMenuId === conv.id ? ' active' : '') + '" data-menu-conv-id="' + convIdEsc + '" role="menu">' +
            '<button type="button" class="chat-row-menu-item" role="menuitem" onclick="removeChatFromList(event, &apos;' + convIdEsc + '&apos;)">Remove</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    function renderDesktopConversations(conversations) {
      const grid = document.getElementById('desktopChatGrid');
      if (!grid) return;

      if (!currentToken) {
        grid.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 36px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px;">' +
            '<div style="font-size: 38px;">🔒</div>' +
            '<h3 style="font-size: 18px; font-weight: 800;">Sign In to View Chats</h3>' +
            '<p style="font-size: 13.5px; color: var(--text-muted); max-width: 340px; line-height: 1.5;">' +
              'Sign in to chat with flatmates nearby.' +
            '</p>' +
            '<button class="btn btn-primary" onclick="navigateTab(&apos;profile&apos;)" style="border-radius: 12px;">Sign In →</button>' +
          '</div>';
        return;
      }

      const missingBasics = getMissingBasicFields(currentUser);
      if (currentUser && missingBasics.length > 0) {
        grid.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 36px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px;">' +
            '<div style="font-size: 38px;">✨</div>' +
            '<h3 style="font-size: 18px; font-weight: 800; color: var(--text);">Complete your basic details to connect and chat.</h3>' +
            '<ul class="incomplete-missing-list" style="width: 100%; max-width: 320px; margin: 4px 0;">' +
              missingBasics.map((key) => {
                const meta = INTEREST_FIELD_META[key] || { key, label: key };
                return '<li class="incomplete-missing-item"><span>' + escapeHtml(meta.label) + '</span><span class="incomplete-missing-tag">Required</span></li>';
              }).join('') +
            '</ul>' +
            '<button class="btn btn-primary" onclick="goToMissingInterestFields()" style="border-radius: 12px;">Complete Missing Fields →</button>' +
          '</div>';
        return;
      }

      if (!conversations || conversations.length === 0) {
        if (activeChatFilter === 'unread') {
          grid.innerHTML =
            '<div style="background: var(--card-bg); border-radius: 14px; padding: 36px 20px; text-align: center; color: var(--text-muted); font-size: 14px;">' +
              'No unread chats.' +
            '</div>';
          return;
        }
        grid.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 36px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px;">' +
            '<div style="font-size: 38px;">💬</div>' +
            '<h3 style="font-size: 18px; font-weight: 800;">No conversations yet</h3>' +
            '<p style="font-size: 13.5px; color: var(--text-muted); max-width: 340px; line-height: 1.5;">' +
              'Like someone in Discover to start a chat right away.' +
            '</p>' +
            '<button class="btn btn-primary" onclick="navigateTab(&apos;discover&apos;)" style="border-radius: 12px;">Explore Discover →</button>' +
          '</div>';
        return;
      }

      grid.innerHTML = conversations.map((conv, idx) => renderChatListRowHtml(conv, idx)).join('');
    }

    function renderMobileConversations(conversations) {
      const list = document.getElementById('mobileConvList');
      if (!list) return;

      if (!currentToken) {
        list.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 32px 16px; text-align: center;">' +
            '<div style="font-size: 34px; margin-bottom: 8px;">🔒</div>' +
            '<p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 14px;">Sign in to view chats.</p>' +
            '<button class="btn btn-primary" onclick="navigateTab(&apos;profile&apos;)" style="border-radius: 12px; padding: 9px 18px; font-size: 13px;">Sign In →</button>' +
          '</div>';
        return;
      }

      const missingBasics = getMissingBasicFields(currentUser);
      if (currentUser && missingBasics.length > 0) {
        list.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 28px 16px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px;">' +
            '<div style="font-size: 32px;">✨</div>' +
            '<p style="font-size: 13.5px; font-weight: 700; color: var(--text);">Complete your basic details to connect and chat.</p>' +
            '<ul class="incomplete-missing-list" style="width: 100%; max-width: 300px; margin: 2px 0;">' +
              missingBasics.map((key) => {
                const meta = INTEREST_FIELD_META[key] || { key, label: key };
                return '<li class="incomplete-missing-item"><span>' + escapeHtml(meta.label) + '</span><span class="incomplete-missing-tag">Required</span></li>';
              }).join('') +
            '</ul>' +
            '<button class="btn btn-primary" onclick="goToMissingInterestFields()" style="border-radius: 12px; padding: 9px 18px; font-size: 13px;">Complete Missing Fields →</button>' +
          '</div>';
        return;
      }

      if (!conversations || conversations.length === 0) {
        list.innerHTML = 
          '<div style="background: var(--card-bg); border-radius: 14px; padding: 32px 16px; text-align: center; color: var(--text-muted); font-size: 13px;">' +
            (activeChatFilter === 'unread' ? 'No unread chats.' : 'No conversations yet.') +
          '</div>';
        return;
      }

      list.innerHTML = conversations.map((conv, idx) => renderChatListRowHtml(conv, idx)).join('');
    }

    function toggleChatMoreMenu(evt) {
      if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
      const menu = document.getElementById('chatMoreMenu');
      if (menu) menu.classList.toggle('active');
    }

    function openPhotoViewer(photoUrl, caption) {
      const modal = document.getElementById('photoViewerModal');
      const img = document.getElementById('photoViewerImg');
      const cap = document.getElementById('photoViewerCaption');
      if (img) img.src = photoUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80';
      if (cap) cap.textContent = caption || '';
      if (modal) modal.classList.add('active');
    }

    function closePhotoViewer() {
      const modal = document.getElementById('photoViewerModal');
      if (modal) modal.classList.remove('active');
    }

    function setChatInputEnabled(enabled, disabledMsg) {
      const input = document.getElementById('chatInputBox');
      const sendBtn = document.getElementById('chatSendBtn');
      const bar = document.getElementById('chatInputBar');
      const notice = document.getElementById('chatDisabledNotice');
      if (input) input.disabled = !enabled;
      if (sendBtn) sendBtn.disabled = !enabled;
      if (bar) bar.style.display = enabled ? 'flex' : 'none';
      if (notice) {
        notice.textContent = disabledMsg || 'This conversation is no longer active.';
        notice.style.display = enabled ? 'none' : 'block';
      }
    }

    function renderChatMessageHtml(msg) {
      const isMine = currentUser && msg.senderUserId === currentUser.id;
      const cls = isMine ? 'msg-out' : 'msg-in';
      const timeStr = formatChatTimestamp(msg.createdAt) || 'Now';
      const statusText = msg.status === 'READ' ? 'Read' : (msg.status === 'DELIVERED' ? 'Delivered' : 'Sent');
      const warnHtml = msg.warningNotice
        ? '<div class="msg-warning">🛡 ' + escapeHtml(msg.warningNotice) + '</div>'
        : '';

      return '<div class="msg-bubble ' + cls + '" data-msg-id="' + escapeHtml(msg.id) + '">' +
        '<div>' + escapeHtml(msg.content) + '</div>' +
        warnHtml +
        '<div class="msg-meta">' +
          '<span>' + escapeHtml(timeStr) + '</span>' +
          (isMine ? '<span class="msg-status-label' + (msg.status === 'READ' ? ' is-read' : '') + '">' + statusText + '</span>' : '') +
        '</div>' +
      '</div>';
    }

    function appendChatMessageBubble(msg) {
      const stream = document.getElementById('msgStream');
      if (!stream) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = renderChatMessageHtml(msg);
      const node = tmp.firstElementChild || tmp;
      stream.appendChild(node);
      stream.scrollTop = stream.scrollHeight;
    }

    async function loadConversationMessages(convId) {
      const stream = document.getElementById('msgStream');
      if (!convId || !currentToken || !stream) return;
      try {
        const res = await fetch('/api/v1/conversations/' + encodeURIComponent(convId) + '/messages?limit=100', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (!res.ok) {
          if (res.status === 403 || res.status === 404) {
            setChatInputEnabled(false, 'This conversation is no longer active.');
          }
          return;
        }
        const data = await res.json();
        activeMessages = Array.isArray(data.messages) ? data.messages : [];
        if (activeMessages.length === 0) {
          stream.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 13px; margin: auto 0;">Say hello to start the conversation.</div>';
        } else {
          stream.innerHTML = activeMessages.map(renderChatMessageHtml).join('');
          stream.scrollTop = stream.scrollHeight;
        }
        const conv = allLoadedConversations.find((c) => c.id === convId);
        if (conv) conv.unreadCount = 0;
        updateUnreadBadges();
        renderConversationsList();
      } catch (e) {}
    }

    async function openChatWithConversation(item) {
      const missingBasics = getMissingBasicFields(currentUser);
      if (missingBasics.length > 0) {
        const targetName = item && (item.participant?.displayName || item.candidate?.displayName);
        showIncompleteRegModal(targetName, missingBasics);
        return;
      }

      const part = item && item.participant;
      const partnerId = (part && part.id) || (item.candidate && item.candidate.userId);
      const partnerName = (part && part.displayName) || (item.candidate && item.candidate.displayName) || 'Flatmate';
      const partnerAvatar = (part && part.avatarUrl) || (item.candidate && item.candidate.photos && item.candidate.photos[0] ? item.candidate.photos[0].photoUrl : '') || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80';

      const cachedConv = allLoadedConversations.find((c) => c.id === item.id || (c.participant && c.participant.id === partnerId));
      activeChatPartner = (cachedConv && cachedConv.candidate) || item.candidate || {
        userId: partnerId,
        displayName: partnerName,
        photos: [{ photoUrl: partnerAvatar }]
      };
      activeConversationId = (part ? item.id : (item.conversationId || (cachedConv && cachedConv.id))) || '';
      activeMessages = [];

      const chatMenu = document.getElementById('chatMoreMenu');
      if (chatMenu) chatMenu.classList.remove('active');

      const chatCont = document.getElementById('activeChatContainer');
      const listCont = document.getElementById('chatsListingContainer');
      if (chatCont && listCont) {
        listCont.style.display = 'none';
        chatCont.style.display = 'flex';
      }

      document.getElementById('chatName').textContent = partnerName;
      document.getElementById('chatAvatar').src = partnerAvatar;
      updateChatHeaderPresence(Boolean(part && part.isOnline), part && part.lastSeenAt);
      setChatInputEnabled(true);

      const stream = document.getElementById('msgStream');
      if (stream) {
        stream.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 13px; margin: auto 0;">Loading messages...</div>';
      }

      if (!activeConversationId && partnerId && currentToken) {
        try {
          const createRes = await fetch('/api/v1/conversations', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + currentToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ targetUserId: partnerId })
          });
          if (createRes.ok) {
            const createData = await createRes.json();
            if (createData && createData.conversation && createData.conversation.id) {
              activeConversationId = createData.conversation.id;
              await loadConversations();
            }
          }
        } catch (e) {}
      }

      if (activeConversationId) {
        await loadConversationMessages(activeConversationId);
      } else if (stream) {
        stream.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 13px; margin: auto 0;">Say hello to start the conversation.</div>';
      }
    }

    function closeChatAndBackToList() {
      activeConversationId = null;
      activeMessages = [];
      const chatCont = document.getElementById('activeChatContainer');
      const listCont = document.getElementById('chatsListingContainer');
      if (chatCont && listCont) {
        chatCont.style.display = 'none';
        listCont.style.display = 'block';
      }
    }

    function renderPartnerProfileModalBody() {
      const body = document.getElementById('partnerProfileModalBody');
      if (!body || !partnerModalCandidate) return;
      const hasRoom = hasSavedRoom(partnerModalCandidate, null);
      const room = partnerModalCandidate.roomListing || null;
      const isRoomView = hasRoom && partnerModalViewMode === 'room';
      body.setAttribute('data-view-mode', (isRoomView && room) ? 'room' : 'profile');
      const cardHtml = (isRoomView && room)
        ? renderRoomCardContentHtml({
            userId: partnerModalCandidate.userId,
            room: room,
            photoIndex: partnerModalPhotoIndex,
            toggleFn: 'togglePartnerModalRoomView',
            stepPhotoFn: 'stepPartnerModalRoomPhoto',
            photoBoxClass: 'card-photo-box'
          })
        : renderProfileCardContentHtml({
            cand: partnerModalCandidate,
            hasRoom: hasRoom,
            toggleFn: 'togglePartnerModalRoomView',
            photoBoxClass: 'card-photo-box'
          });
      const blockFooter =
        '<div style="display: flex; justify-content: flex-end; margin-top: 12px;">' +
          '<button type="button" id="partnerModalBlockBtn" class="btn btn-outline" style="color: var(--danger); border-color: rgba(239, 68, 68, 0.35); border-radius: 10px; font-size: 13px;" onclick="openBlockConfirmModal(partnerModalCandidate.userId, partnerModalCandidate.displayName, activeConversationId)">Block user</button>' +
        '</div>';
      body.innerHTML = cardHtml + blockFooter;
    }

    function togglePartnerModalRoomView() {
      partnerModalViewMode = partnerModalViewMode === 'room' ? 'profile' : 'room';
      partnerModalPhotoIndex = 0;
      renderPartnerProfileModalBody();
    }

    function stepPartnerModalRoomPhoto(userId, delta, total) {
      if (!total || total <= 1) return;
      partnerModalPhotoIndex = (partnerModalPhotoIndex + delta + total) % total;
      renderPartnerProfileModalBody();
    }

    async function viewPartnerProfileById(partnerId) {
      if (!partnerId) return;
      const cachedConv = allLoadedConversations.find((c) => c.participant && c.participant.id === partnerId);
      let cand = (cachedConv && cachedConv.candidate) || activeChatPartner;
      if (!cand || !cand.modality) {
        try {
          const res = await fetch('/api/v1/profiles/' + encodeURIComponent(partnerId), {
            headers: { 'Authorization': 'Bearer ' + currentToken }
          });
          if (res.ok) {
            cand = await res.json();
          }
        } catch (e) {}
      }
      if (!cand) return;
      partnerModalUserId = partnerId;
      partnerModalCandidate = cand;
      partnerModalViewMode = 'profile';
      partnerModalPhotoIndex = 0;
      const titleEl = document.getElementById('partnerProfileModalTitle');
      if (titleEl) titleEl.textContent = cand.displayName || 'Profile';
      renderPartnerProfileModalBody();
      const modal = document.getElementById('partnerProfileModal');
      if (modal) modal.classList.add('active');
    }

    function viewPartnerProfileFromChat() {
      if (activeChatPartner && activeChatPartner.userId) {
        viewPartnerProfileById(activeChatPartner.userId);
      }
    }

    function closePartnerProfileModal() {
      const modal = document.getElementById('partnerProfileModal');
      if (modal) modal.classList.remove('active');
    }

    function selectConversation(cand) {
      openChatWithConversation({ candidate: cand, participant: { id: cand.userId, displayName: cand.displayName, avatarUrl: cand.avatarUrl } });
    }

    function handleChatTyping() {
      if (!activeConversationId) return;
      sendSocketEvent('TYPING', { conversationId: activeConversationId, isTyping: true });
      if (chatTypingTimer) clearTimeout(chatTypingTimer);
      chatTypingTimer = setTimeout(() => {
        sendSocketEvent('TYPING', { conversationId: activeConversationId, isTyping: false });
      }, 1500);
    }

    async function sendChatMessage() {
      const input = document.getElementById('chatInputBox');
      const text = input ? input.value.trim() : '';
      if (!text) return;

      if (!currentToken) {
        showGuestPromptModal('message');
        return;
      }
      const missingBasics = getMissingBasicFields(currentUser);
      if (missingBasics.length > 0) {
        showIncompleteRegModal(activeChatPartner && activeChatPartner.displayName, missingBasics);
        return;
      }
      if (!activeConversationId) {
        showToast('Open a conversation to send messages.');
        return;
      }

      if (chatTypingTimer) {
        clearTimeout(chatTypingTimer);
        sendSocketEvent('TYPING', { conversationId: activeConversationId, isTyping: false });
      }

      try {
        const res = await fetch('/api/v1/conversations/' + encodeURIComponent(activeConversationId) + '/messages', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ content: text })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 403 && Array.isArray(data.invalidParams) && data.invalidParams.length > 0) {
            showIncompleteRegModal(activeChatPartner && activeChatPartner.displayName, data.invalidParams.map((p) => p.name));
          } else if (res.status === 403 || res.status === 404) {
            setChatInputEnabled(false, data.detail || 'This conversation is no longer active.');
            showToast(data.detail || 'Conversation unavailable');
          } else {
            showToast(data.detail || data.title || 'Could not send message');
          }
          return;
        }

        if (input) input.value = '';
        if (!activeMessages.some((m) => m.id === data.id)) {
          activeMessages.push(data);
          const stream = document.getElementById('msgStream');
          if (stream && activeMessages.length === 1) stream.innerHTML = '';
          appendChatMessageBubble(data);
        }

        const conv = allLoadedConversations.find((c) => c.id === activeConversationId);
        if (conv) {
          conv.lastMessage = data;
          conv.lastMessageAt = data.createdAt;
          allLoadedConversations.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
        }
        renderConversationsList();
      } catch (e) {
        showToast('Network error while sending message');
      }
    }

    function openBlockConfirmModal(targetUserId, partnerName, conversationId) {
      const uid = targetUserId || (activeChatPartner && activeChatPartner.userId) || '';
      const name = partnerName || (activeChatPartner && activeChatPartner.displayName) || 'this user';
      const convId = conversationId !== undefined ? conversationId : activeConversationId;
      pendingBlockTarget = {
        userId: uid,
        conversationId: convId,
        partnerName: name
      };
      const nameEl = document.getElementById('blockPartnerName');
      if (nameEl) nameEl.textContent = pendingBlockTarget.partnerName;
      const modal = document.getElementById('blockConfirmModal');
      if (modal) modal.classList.add('active');
    }

    function closeBlockConfirmModal() {
      const modal = document.getElementById('blockConfirmModal');
      if (modal) modal.classList.remove('active');
      pendingBlockTarget = null;
    }

    async function confirmBlockUser() {
      const target = pendingBlockTarget;
      closeBlockConfirmModal();
      if (!target || !target.userId || !currentToken) return;

      try {
        const res = await fetch('/api/v1/safety/blocks', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + currentToken,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ targetUserId: target.userId, reason: 'Blocked by user' })
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          showToast(err.detail || err.title || 'Could not block user');
          return;
        }
        allLoadedConversations = allLoadedConversations.filter(
          (c) => c.id !== target.conversationId && (!c.participant || c.participant.id !== target.userId)
        );
        if (Array.isArray(candidates) && candidates.length > 0) {
          candidates = candidates.filter((c) => c.userId !== target.userId);
          if (activeTabName === 'discover') renderDeck();
        }
        closePartnerProfileModal();
        setChatInputEnabled(false, 'You blocked this user.');
        closeChatAndBackToList();
        updateUnreadBadges();
        renderConversationsList();
        loadBlockedUsers().catch(() => {});
        showToast('Blocked ' + target.partnerName);
      } catch (e) {
        showToast('Network error while blocking user');
      }
    }

    function renderBlockedUsersListHtml() {
      if (!Array.isArray(blockedUsersList) || blockedUsersList.length === 0) {
        return '<p style="font-size: 13px; color: var(--text-muted); margin: 0;">You haven&apos;t blocked anyone.</p>';
      }
      return blockedUsersList.map((b) => {
        const avatar = b.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80';
        const name = b.displayName || 'Buddy User';
        return '<div class="blocked-user-row" data-blocked-user-id="' + escapeHtml(b.userId) + '" style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border);">' +
          '<div style="display: flex; align-items: center; gap: 10px; min-width: 0;">' +
            '<img src="' + escapeHtml(avatar) + '" alt="' + escapeHtml(name) + '" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; flex-shrink: 0;">' +
            '<span style="font-size: 13.5px; font-weight: 700; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">' + escapeHtml(name) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-outline unblock-user-btn" style="padding: 6px 12px; font-size: 12px; border-radius: 10px; min-height: 36px; flex-shrink: 0;" onclick="unblockUserById(&apos;' + escapeHtml(b.userId) + '&apos;, &apos;' + escapeHtml(name) + '&apos;)">Unblock</button>' +
        '</div>';
      }).join('');
    }

    function updateBlockedUsersDom() {
      const el = document.getElementById('blockedUsersListBody');
      if (el) el.innerHTML = renderBlockedUsersListHtml();
    }

    async function loadBlockedUsers() {
      if (!currentToken) {
        blockedUsersList = [];
        updateBlockedUsersDom();
        return;
      }
      try {
        const res = await fetch('/api/v1/safety/blocks', {
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (res.ok) {
          const data = await res.json();
          blockedUsersList = Array.isArray(data.blocks) ? data.blocks : [];
        }
      } catch (e) {}
      updateBlockedUsersDom();
    }

    async function unblockUserById(userId, displayName) {
      if (!userId || !currentToken) return;
      try {
        const res = await fetch('/api/v1/safety/blocks/' + encodeURIComponent(userId), {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + currentToken }
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          showToast(err.detail || err.title || 'Could not unblock user');
          return;
        }
        blockedUsersList = blockedUsersList.filter((b) => b.userId !== userId);
        updateBlockedUsersDom();
        await loadConversations().catch(() => {});
        loadFeed().catch(() => {});
        showToast('Unblocked ' + (displayName || 'user'));
      } catch (e) {
        showToast('Network error while unblocking user');
      }
    }

    // Start App
    init();

    (function setupMatchTooltips() {
      if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
      let lastInteractionWasTouch = false;
      const setBubbleVisible = (wrap, className, visible) => {
        if (!wrap || !wrap.classList) return;
        const bubble = typeof wrap.querySelector === 'function' ? wrap.querySelector('.match-tip-bubble') : null;
        if (visible) {
          closeAllMatchTooltips(wrap);
          wrap.classList.add(className);
          if (bubble && typeof bubble.setAttribute === 'function') bubble.setAttribute('aria-hidden', 'false');
          positionMatchTooltip(wrap);
        } else {
          wrap.classList.remove(className);
          if (!wrap.classList.contains('is-open') && !wrap.classList.contains('is-hover-open') && !wrap.classList.contains('is-focus-open')) {
            if (bubble && typeof bubble.setAttribute === 'function') bubble.setAttribute('aria-hidden', 'true');
          }
        }
      };
      const handleOutsideDismiss = (e) => {
        if (e && e.type === 'pointerdown') {
          lastInteractionWasTouch = e.pointerType === 'touch';
        }
        const t = e && e.target;
        if (t && typeof t.closest === 'function' && t.closest('.match-tip-wrap')) return;
        closeAllMatchTooltips();
      };
      document.addEventListener('pointerdown', handleOutsideDismiss, true);
      document.addEventListener('click', handleOutsideDismiss, true);
      document.addEventListener('pointerover', (e) => {
        if (!e || e.pointerType === 'touch') return;
        const t = e.target;
        const wrap = t && typeof t.closest === 'function' ? t.closest('.match-tip-wrap') : null;
        if (!wrap) return;
        setBubbleVisible(wrap, 'is-hover-open', true);
      });
      document.addEventListener('pointerout', (e) => {
        if (!e || e.pointerType === 'touch') return;
        const t = e.target;
        const wrap = t && typeof t.closest === 'function' ? t.closest('.match-tip-wrap') : null;
        if (!wrap) return;
        const related = e.relatedTarget;
        if (related && typeof wrap.contains === 'function' && wrap.contains(related)) return;
        setBubbleVisible(wrap, 'is-hover-open', false);
      });
      document.addEventListener('focusin', (e) => {
        if (lastInteractionWasTouch) return;
        const t = e && e.target;
        const wrap = t && typeof t.closest === 'function' ? t.closest('.match-tip-wrap') : null;
        if (!wrap) return;
        setBubbleVisible(wrap, 'is-focus-open', true);
      });
      document.addEventListener('focusout', (e) => {
        const t = e && e.target;
        const wrap = t && typeof t.closest === 'function' ? t.closest('.match-tip-wrap') : null;
        if (!wrap) return;
        const related = e.relatedTarget;
        if (related && typeof wrap.contains === 'function' && wrap.contains(related)) return;
        setBubbleVisible(wrap, 'is-focus-open', false);
      });
      document.addEventListener('keydown', (e) => {
        lastInteractionWasTouch = false;
        if (e && e.key === 'Escape') {
          closeAllMatchTooltips();
        }
      });
    })();

    // =========================================================
    // PWA SERVICE WORKER & STANDALONE BACK NAV
    // =========================================================
    (function setupPwa() {
      if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
        });
      }

      // Browser Back/Forward routing & unsaved-changes guards
      window.addEventListener('popstate', () => {
        if (document.body.classList.contains('furnishing-overlay-open') && typeof cancelFurnishingSelection === 'function') {
          cancelFurnishingSelection();
          return;
        }
        if (document.body.classList.contains('interests-overlay-open') && typeof cancelInterestsSelection === 'function') {
          cancelInterestsSelection();
          return;
        }
        const selectionOverlay = document.getElementById('selectionPageOverlay');
        if (selectionOverlay && selectionOverlay.style.display !== 'none' && typeof closeSelectionPage === 'function') {
          closeSelectionPage();
          return;
        }
        const activeModals = document.querySelectorAll('.modal-overlay.active, .modal.active');
        if (activeModals.length > 0) {
          activeModals.forEach((m) => m.classList.remove('active'));
          return;
        }
        if (typeof resolveRouteViewFromLocation === 'function') {
          const nextView = resolveRouteViewFromLocation();
          if (activeTabName === 'preferences' && nextView !== 'preferences' && hasUnsavedPreferencesChanges()) {
            if (window.history && window.history.pushState) {
              window.history.pushState({ view: 'preferences' }, '', '/preferences');
            }
            openDiscardPreferencesModal(() => navigateTab(nextView, { skipDirtyCheck: true }));
            return;
          }
          navigateTab(nextView, { fromPopState: true, skipDirtyCheck: true });
        }
      });

      window.addEventListener('pagehide', () => {
        if (typeof flushAllAutoSaves === 'function') {
          flushAllAutoSaves({ keepalive: true });
        }
      });

      window.addEventListener('beforeunload', (e) => {
        if (typeof flushAllAutoSaves === 'function') {
          flushAllAutoSaves({ keepalive: true });
        }
        if (typeof hasUnsavedPreferencesChanges === 'function' && hasUnsavedPreferencesChanges()) {
          e.preventDefault();
          e.returnValue = '';
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        closeAllMatchTooltips();
        const photoModal = document.getElementById('photoViewerModal');
        if (photoModal && photoModal.classList.contains('active')) {
          closePhotoViewer();
          return;
        }
        const blockModal = document.getElementById('blockConfirmModal');
        if (blockModal && blockModal.classList.contains('active')) {
          closeBlockConfirmModal();
          return;
        }
        const partnerModal = document.getElementById('partnerProfileModal');
        if (partnerModal && partnerModal.classList.contains('active')) {
          closePartnerProfileModal();
          return;
        }
        const discardModal = document.getElementById('discardPreferencesModal');
        if (discardModal && discardModal.classList.contains('active')) {
          cancelDiscardPreferences();
          return;
        }
        const selectionOverlay = document.getElementById('selectionPageOverlay');
        if (selectionOverlay && selectionOverlay.style.display !== 'none') {
          closeSelectionPage();
        }
      });
    })();
  </script>
</body>
</html>`;
}
