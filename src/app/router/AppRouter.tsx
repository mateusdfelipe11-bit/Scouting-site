import { DashboardPage } from '@/features/dashboard/DashboardPage.tsx';
import { DepartmentPage } from '@/features/department/DepartmentPage.tsx';
import { EventCenterPage } from '@/features/event-center/EventCenterPage.tsx';
import { LiveScoutingPage } from '@/features/live-scouting/LiveScoutingPage.tsx';
import { MatchBriefingPage } from '@/features/match-briefing/MatchBriefingPage.tsx';
import { PitScoutingPage } from '@/features/pit-scouting/PitScoutingPage.tsx';
import { SettingsPage } from '@/features/settings/SettingsPage.tsx';
import { TeamIntelligencePage } from '@/features/team-intelligence/TeamIntelligencePage.tsx';
import { useHashRoute } from '@/shared/lib/useHashRoute.ts';

export function AppRouter() {
  const [slug, ...segments] = useHashRoute().split('/');
  const [first, second, third] = segments;
  switch (slug) {
    case 'event-center':
      return <EventCenterPage eventId={first} view={second} matchId={third} />;
    case 'team-intelligence':
      return <TeamIntelligencePage teamId={first} tab={second} eventId={third} />;
    case 'match-scouting':
      return <LiveScoutingPage segments={segments} />;
    case 'pit-scouting':
      return <PitScoutingPage eventId={first} teamId={second} />;
    case 'match-briefing':
      return <MatchBriefingPage eventId={first} matchId={second} side={third} />;
    case 'department':
      return <DepartmentPage />;
    case 'configuracoes':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}
