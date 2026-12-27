import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { refreshRooms } from "../service/api";
import Home from "./index";
import Settings from "./settings/[id]";
import History from "./history/[id]";
import Commands from "./commands/[id]";

const titles: Record<string, string> = {settings: "Room settings", history: "History", commands: "Commands"};
export default function App() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const title = isHome ? "WebTermostat" : titles[pathname.split("/")[1]] ?? "WebTermostat";
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await refreshRooms();
      if (!stopped) timer = setTimeout(poll, 2000);
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);
  useEffect(() => {
    document.title = title === "WebTermostat" ? title : title + " · WebTermostat";
    window.scrollTo(0, 0);
  }, [pathname, title]);
  return <>
    <header className="app-header">
      {!isHome && <Link className="nav-button" to="/" replace>← Rooms</Link>}
      <span>{title}</span>
    </header>
    <main>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/settings/:id" element={<Settings key={pathname} />} />
        <Route path="/history/:id" element={<History key={pathname} />} />
        <Route path="/commands/:id" element={<Commands key={pathname} />} />
        <Route path="*" element={<div className="page narrow"><h1>Page not found</h1><Link to="/">Return to rooms</Link></div>} />
      </Routes>
    </main>
  </>;
}
