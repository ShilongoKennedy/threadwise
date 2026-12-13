import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";

export const Route = createFileRoute("/exchange")({
  head: () => ({
    meta: [
      { title: "Exchange — learn how trade moves" },
      { name: "description", content: "A three-dimensional learning instrument for international trade, economic models and political economy." },
      { name: "robots", content: "noindex" },
      { name: "theme-color", content: "#173bff" },
    ],
    links: [
      { rel: "preload", href: "/fonts/meridian-archivo-normal-700.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
      { rel: "preload", href: "/fonts/meridian-literata-normal-400.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
    ],
  }),
  component: ExchangeLayout,
});

function ExchangeLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <div className="exchange-page">
      <header className="exchange-header">
        <Link to="/exchange" className="exchange-mark">Exchange</Link>
        <nav aria-label="Exchange">
          <Link to="/exchange" className={pathname === "/exchange" ? "is-active" : ""} aria-current={pathname === "/exchange" ? "page" : undefined}>Today</Link>
          <Link to="/exchange/read" className={pathname.startsWith("/exchange/read") ? "is-active" : ""} aria-current={pathname.startsWith("/exchange/read") ? "page" : undefined}>Document desk</Link>
          <Link to="/exchange/atlas" className={pathname.startsWith("/exchange/atlas") ? "is-active" : ""} aria-current={pathname.startsWith("/exchange/atlas") ? "page" : undefined}>Concepts</Link>
        </nav>
        <p>A world for learning how trade moves.</p>
      </header>
      <Outlet />
      <footer className="exchange-footer">
        <span>Exchange / a learning instrument</span>
        <span>Drag the scene to look around. Move the distance. Keep the question.</span>
      </footer>
    </div>
  );
}
