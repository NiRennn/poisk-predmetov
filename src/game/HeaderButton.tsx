import { t } from "../brands/config";
import d from "./Dialog.module.css";
const paths = {
  back: "M15 5l-7 7 7 7",
  home: "M2 11l10-8 10 8M5 10v11h5v-7h4v7h5V10",
  restart: "M4 4v7h7M4 11a8 8 0 1 1 1.5 6",
  settings:
    "M10 2h4l.7 2.4 2.5 1.4 2.4-.5 2 3.4-1.6 1.9v2.8l1.6 1.9-2 3.4-2.4-.5-2.5 1.4L14 22h-4l-.7-2.4-2.5-1.4-2.4.5-2-3.4L4 13.4v-2.8L2.4 8.7l2-3.4 2.4.5 2.5-1.4ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  scores: "M7 4h10v5a5 5 0 0 1-10 0ZM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 2v6m-4 0h8",
};
export function HeaderButton({
  name,
  onClick,
  disabled = false,
}: {
  name: keyof typeof paths;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className={d.icon}
      aria-label={t[name]}
      title={t[name]}
      disabled={disabled}
      onClick={onClick}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      >
        <path d={paths[name]} />
      </svg>
    </button>
  );
}
