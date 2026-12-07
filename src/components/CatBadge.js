import Icon from "./Icon";

function CatBadge({ info, size = 36 }) {
  return (
    <span
      className="cat-badge"
      style={{ width: size, height: size, color: info.color, background: `${info.color}1f`, borderColor: `${info.color}40` }}
    >
      <Icon name={info.icon} size={Math.round(size * 0.5)} />
    </span>
  );
}

export default CatBadge;
