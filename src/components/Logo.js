import { Link } from "react-router-dom";

function Logo({ to = "/", light = false }) {
  return (
    <Link to={to} className={`logo ${light ? "logo-light" : ""}`} aria-label="FlowTrack">
      <svg className="logo-mark" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M8 20c3-6 6-9 8-9s3 4 5 4 2.5-1.5 3-2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="24" cy="12.5" r="1.6" fill="currentColor" />
      </svg>
      <span>FlowTrack</span>
    </Link>
  );
}

export default Logo;
