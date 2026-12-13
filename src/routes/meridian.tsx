import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";

export const Route = createFileRoute("/meridian")({
  head: () => ({
    meta: [
      { title: "Meridian — a daily seminar in trade and power" },
      { name: "description", content: "A daily learning instrument for international trade, economic models, political economy and research craft." },
      { name: "robots", content: "noindex" },
      { name: "theme-color", content: "#E9EEF1" },
    ],
    links: [
      { rel: "preload", href: "/fonts/meridian-literata-normal-400.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
      { rel: "preload", href: "/fonts/meridian-archivo-normal-400.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
    ],
  }),
  component: MeridianLayout,
});

const NAV = [
  { to: "/meridian" as const, label: "Today", exact: true },
  { to: "/meridian/read" as const, label: "Document desk", exact: false },
  { to: "/meridian/concepts" as const, label: "Concepts", exact: false },
];

function MeridianLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <div className="meridian-shell">
      <header className="meridian-header">
        <Link to="/meridian" className="meridian-mark" aria-label="Meridian home">
          Meridian
        </Link>
        <nav aria-label="Meridian">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link key={item.to} to={item.to} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="meridian-header__note">A daily seminar in trade and power.</p>
      </header>

      <Outlet />

      <footer className="meridian-footer">
        <p>Meridian. A research instrument for learning, not for shortcuts.</p>
        <p>No citations, no claim.</p>
      </footer>
    </div>
  );
}
