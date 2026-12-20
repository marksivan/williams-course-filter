interface HeaderProps {
  updatedAt: string | null;
}

function formatUpdatedAt(value: string | null): string {
  if (!value) {
    return "Data update time unavailable";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return `Last updated ${value}`;
  }
  return `Last updated ${date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  })} ET`;
}

export function Header({ updatedAt }: HeaderProps) {
  return (
    <header className="border-b border-purple-100 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium tracking-wide text-[#4f0083]">Williams College</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Course Finder</h1>
        </div>
        <p className="text-sm text-slate-600">{formatUpdatedAt(updatedAt)}</p>
      </div>
    </header>
  );
}
