import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./ui/App";
import type { Cloud } from "./lib/cloud";
import { DemoCloud } from "./lib/demoCloud";
import { SupabaseCloud } from "./lib/supabaseCloud";
import "./ui/style.css";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;
/** The public site opens on the real sign-in. ?demo switches to two made-up people. */
const query = new URLSearchParams(location.search);
if (query.has("demo")) localStorage.setItem("mode", "demo");
if (query.has("signin")) localStorage.removeItem("mode");
const demo = !url || !key || localStorage.getItem("mode") === "demo";
const cloud: Cloud = demo ? new DemoCloud() : new SupabaseCloud(url, key);

registerSW({ immediate: true });
createRoot(document.getElementById("root")!).render(<StrictMode><App cloud={cloud} hasLogins={Boolean(url && key)} /></StrictMode>);
