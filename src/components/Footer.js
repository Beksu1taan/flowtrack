import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="footer">
      <span>© 2026 FlowTrack</span>
      <Link to="/privacy">Политика конфиденциальности</Link>
    </footer>
  );
}

export default Footer;
