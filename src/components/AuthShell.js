import Logo from "./Logo";

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <Logo light />
        <figure className="auth-quote">
          <blockquote>
            В ноябре ты потратил на 12% меньше, чем в октябре. До MacBook осталось 214 000 ₸ — при таком темпе успеешь к 15 января.
          </blockquote>
          <figcaption>Так FlowTrack подводит итог месяца</figcaption>
        </figure>
        <ul className="auth-points">
          <li>Выписки Kaspi и Halyk без ручного ввода</li>
          <li>Категории расставляются сами</li>
          <li>Файл выписки не сохраняется</li>
        </ul>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}

export default AuthShell;
