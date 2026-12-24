import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./ui/App";
import type { Cloud } from "./lib/cloud";
import { DemoCloud } from "./lib/demoCloud";
import { SupabaseCloud } from "./lib/supabaseCloud";
import "./ui/style.css";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;
const cloud: Cloud = url && key ? new SupabaseCloud(url, key) : new DemoCloud();

registerSW({ immediate: true });
createRoot(document.getElementById("root")!).render(<StrictMode><App cloud={cloud} /></StrictMode>);
