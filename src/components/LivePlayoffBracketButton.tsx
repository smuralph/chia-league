import Link from "next/link";

type LivePlayoffBracketButtonProps = {
  className?: string;
};

export function LivePlayoffBracketButton({ className = "" }: LivePlayoffBracketButtonProps) {
  return (
    <Link
      href="/playoffs"
      className={[
        "inline-flex items-center justify-center rounded-full border border-blue-700 bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-800",
        className,
      ].join(" ")}
      aria-label="View the live playoff bracket"
    >
      Live Playoff Bracket
    </Link>
  );
}
