/* Stats for nerds. */
import { fileUrl, BASE } from "../../lib/pages.js";
import "../pwa.js";
import "../terminal-screen.js";
import "../debug.js";
if (!import.meta.env.DEV) window.PWA.start({ sw: fileUrl("sw.js"), scope: BASE });
