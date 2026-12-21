import { useEffect } from "react";

// The portal UI is the original script (public/legacy/app.js): it renders into #app and decides
// between the candidate screens and the hiring-manager dashboard from the URL. React only mounts
// the container and loads the script once after hydration.
const LOADING =
  '<main class="wrap"><section class="card"><h1>Loading the assessment portal…</h1><p class="help">Connecting to the assessment service.</p></section></main>';

declare global {
  interface Window {
    __nsolPortalLoaded?: boolean;
  }
}

function portalError(title: string, message: string) {
  const root = document.getElementById("app");
  if (!root) return;
  root.innerHTML =
    '<main class="wrap"><section class="card"><h1></h1><p class="help"></p><button class="btn" onclick="location.reload()">Reload</button></section></main>';
  const h1 = root.querySelector("h1");
  const p = root.querySelector("p");
  if (h1) h1.textContent = title;
  if (p) p.textContent = message;
}

export function AssessmentPortal() {
  useEffect(() => {
    if (window.__nsolPortalLoaded) return;
    window.__nsolPortalLoaded = true;
    window.addEventListener("error", (e) => {
      if (!e.message) return;
      portalError("The portal could not start", `${e.message} (line ${e.lineno})`);
    });
    window.addEventListener("unhandledrejection", (e) => {
      const reason: unknown = e.reason;
      portalError(
        "The portal could not connect",
        String((reason instanceof Error && reason.message) || reason || "Request failed"),
      );
    });
    const script = document.createElement("script");
    script.src = "/legacy/app.js?v=25";
    document.body.appendChild(script);
  }, []);

  return <div id="app" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LOADING }} />;
}
