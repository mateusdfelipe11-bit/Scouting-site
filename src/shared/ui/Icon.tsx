/** Ícones de traço, todos na mesma grade (24×24) e espessura. */
const PATHS: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  panel: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  'event-center': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  'team-intelligence': 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19a5.5 5.5 0 0 1 11 0M16 5.3a3 3 0 0 1 0 5.4M17 13.6a5.5 5.5 0 0 1 3.5 5.4',
  'match-scouting': 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3',
  'pit-scouting': 'M14.5 6a4 4 0 0 0-5 5L4 16.5V20h3.5L13 14.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  'match-briefing': 'M8 4h8v3H8zM6 5.5H5v15h14v-15h-1M9 12h6M9 16h6',
  department: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  settings: 'M5 7h9M18 7h1M5 17h1M10 17h9M16 4v6M8 14v6',
};

export function Icon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={PATHS[name] ?? PATHS['panel']!} />
    </svg>
  );
}
