const PATHS = {
  food: "M5 3v8a3 3 0 0 0 3 3v7M8 3v6M11 3v8a3 3 0 0 1-3 3M17 21V3c-2 1.5-3 4-3 7v3h3",
  groceries: "M4 9h16l-1.6 9.2a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8L4 9zM8 9l3-5M16 9l-3-5M9 13v3M15 13v3",
  transport: "M5 16V11l2-5h10l2 5v5M5 16h14M5 16v2.5M19 16v2.5M5 11h14M8 13.5h.01M16 13.5h.01",
  shopping: "M6 8h12l-1 12H7L6 8zM9 8V6a3 3 0 0 1 6 0v2",
  utilities: "M13 2 5 13h6l-1 9 8-11h-6l1-9z",
  health: "M9 4h6v5h5v6h-5v5H9v-5H4V9h5V4z",
  entertainment: "M4 6h16v12H4zM4 10h16M8 6v4M12 6v4M16 6v4",
  education: "M4 5.5C6 4.5 9 4.5 12 6c3-1.5 6-1.5 8-.5V19c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5V5.5zM12 6v13.5",
  beauty: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z",
  transfers: "M4 8h14l-3-3M20 16H6l3 3",
  cash: "M3 7h18v10H3zM12 12m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M6.5 10v4M17.5 10v4",
  other: "M5 12h.01M12 12h.01M19 12h.01",
  salary: "M4 8h16v11H4zM9 8V5.5h6V8M4 13h16",
  transfer_in: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14",
  cashback: "M4 10h16v4H4zM5.5 14v6h13v-6M12 10v10M12 10c-1.5-3-5-3.5-5-1.5S10 10 12 10zm0 0c1.5-3 5-3.5 5-1.5S14 10 12 10z",
  other_income: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 7.5v9M14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.9 2.5 2-1 2-2.5 2c-1.2 0-2.1-.5-2.6-1.5",
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  import: "M14 3H6v18h12V7l-4-4zM14 3v4h4M12 11v6M9 14l3 3 3-3",
  transactions: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  analytics: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  forecast: "M3 17l6-6 4 4 7-8M15 7h5v5",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  sun: "M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6 6 18",
  shield: "M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3zM8.5 12l2.5 2.5 4.5-5",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z",
  target: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 12h.01",
  file: "M14 3H6v18h12V7l-4-4zM14 3v4h4M9 12h6M9 16h6",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  download: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  pin: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
};

function Icon({ name, size = 18, className = "", title }) {
  const d = PATHS[name] || PATHS.pin;
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      <path d={d} />
    </svg>
  );
}

export default Icon;
