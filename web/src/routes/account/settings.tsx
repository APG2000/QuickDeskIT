import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import UserProfile from '@/components/settings/userProfile';
import Notifications from '@/components/settings/Notifications';
import SettingsContainer from '@/components/settings/SettingsContainer';
import TermsSettings from '@/components/settings/TermsSettings';
import useAuthStore from '@/Store/auth.store';
import Appearance from '@/components/settings/Appearance';
import { User, Settings, Bell, Palette, ScrollText } from 'lucide-react';

import { Navbar } from '@/components/navbar';
import { useIsMobile } from '@/hooks/use-mobile';
import { USER_ROLES } from '@/consts/userRolesConsts';
import { SidebarProvider } from '@/components/ui/sidebar';
import { StaffSidebar } from '@/components/staff-sidebar';
import { AdminSidebar } from '@/components/admin-sidebar';

export const Route = createFileRoute('/account/settings')({
  component: SettingsPage,
});

type TabType = 'account' | 'notifications' | 'settings' | 'appearance' | 'terms';

const MobileMenu = ({
  activeTab,
  setActiveTab,
}: {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}) => (
  <div className="grid w-full grid-cols-5 gap-3 px-2 justify-around">
    <button
      type="button"
      onClick={() => setActiveTab('account')}
      className={`pb-2 pt-1 font-medium cursor-pointer ${
        activeTab === 'account'
          ? 'border-b-2 border-chart-1 text-sm text-chart-1 dark:border-orange-500 dark:text-orange-500'
          : 'border-b-2 border-transparent text-xs text-muted-foreground'
      }`}
    >
      Account
    </button>
    <button
      type="button"
      onClick={() => setActiveTab('notifications')}
      className={`pb-2 pt-1 font-medium cursor-pointer ${
        activeTab === 'notifications'
          ? 'border-b-2 border-chart-1 text-sm text-chart-1 dark:border-orange-500 dark:text-orange-500'
          : 'border-b-2 border-transparent text-xs text-muted-foreground'
      }`}
    >
      Notifications
    </button>
    <button
      type="button"
      onClick={() => setActiveTab('appearance')}
      className={`pb-2 pt-1 font-medium cursor-pointer ${
        activeTab === 'appearance'
          ? 'border-b-2 border-chart-1 text-sm text-chart-1 dark:border-orange-500 dark:text-orange-500'
          : 'border-b-2 border-transparent text-xs text-muted-foreground'
      }`}
    >
      Appearance
    </button>
    <button
      type="button"
      onClick={() => setActiveTab('settings')}
      className={`pb-2 pt-1 font-medium cursor-pointer ${
        activeTab === 'settings'
          ? 'border-b-2 border-chart-1 text-sm text-chart-1 dark:border-orange-500 dark:text-orange-500'
          : 'border-b-2 border-transparent text-xs text-muted-foreground'
      }`}
    >
      Settings
    </button>
    <button
      type="button"
      onClick={() => setActiveTab('terms')}
      className={`pb-2 pt-1 font-medium cursor-pointer ${
        activeTab === 'terms'
          ? 'border-b-2 border-chart-1 text-sm text-chart-1 dark:border-orange-500 dark:text-orange-500'
          : 'border-b-2 border-transparent text-xs text-muted-foreground'
      }`}
    >
      Terms
    </button>
  </div>
);

function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('account');
  const [collapsed, setCollapsed] = useState(false);

  const { user } = useAuthStore();
  const isMobile = useIsMobile();
  const isRegularUser = user?.role === USER_ROLES.USER;

  const isOrgUser =
    user?.role === USER_ROLES.ORG_WORKER ||
    user?.role === USER_ROLES.ORG_ADMIN;

  const OrgSidebar =
    user?.role === USER_ROLES.ORG_WORKER ? StaffSidebar : AdminSidebar;

  const renderContent = () => {
    switch (activeTab) {
      case 'account': return <UserProfile />;
      case 'notifications': return <Notifications />;
      case 'appearance': return <Appearance />;
      case 'settings': return <SettingsContainer />;
      case 'terms': return <TermsSettings />;
      default: return <UserProfile />;
    }
  };

  return (
    <div>
      {isRegularUser && (
        <div className="flex flex-col md:flex-row min-h-screen w-full py-30 gap-6 p-6">
          <Navbar />

          {!isMobile ? (
            <aside className="flex flex-col gap-2 w-full md:w-64 shrink-0">
              <nav className="flex flex-col gap-2">
                <h2 className="text-lg font-semibold mb-2 px-4">My Account</h2>

                <Button
                  variant={activeTab === 'account' ? 'default' : 'ghost'}
                  className="justify-start cursor-pointer items-center"
                  onClick={() => setActiveTab('account')}
                >
                  <User className="mr-2 text-chart-1 dark:text-orange-500" />
                  Account
                </Button>

                <Button
                  variant={activeTab === 'notifications' ? 'default' : 'ghost'}
                  className="justify-start cursor-pointer items-center"
                  onClick={() => setActiveTab('notifications')}
                >
                  <Bell className="mr-2 text-chart-1 dark:text-orange-500" />
                  Notifications
                </Button>

                <Button
                  variant={activeTab === 'appearance' ? 'default' : 'ghost'}
                  className="justify-start cursor-pointer items-center"
                  onClick={() => setActiveTab('appearance')}
                >
                  <Palette className="mr-2 text-chart-1 dark:text-orange-500" />
                  Appearance
                </Button>

                <Button
                  variant={activeTab === 'settings' ? 'default' : 'ghost'}
                  className="justify-start cursor-pointer items-center"
                  onClick={() => setActiveTab('settings')}
                >
                  <Settings className="mr-2 text-chart-1 dark:text-orange-500" />
                  Settings
                </Button>

                <Button
                  variant={activeTab === 'terms' ? 'default' : 'ghost'}
                  className="justify-start cursor-pointer items-center"
                  onClick={() => setActiveTab('terms')}
                >
                  <ScrollText className="mr-2 text-chart-1 dark:text-orange-500" />
                  Terms
                </Button>
              </nav>
            </aside>
          ) : (
            <MobileMenu activeTab={activeTab} setActiveTab={setActiveTab} />
          )}

          <main className="flex-1 border-t-1 md:border-l-1 md:border-t-0 md:p-6 pt-3 md:pt-0">
            {renderContent()}
          </main>
        </div>
      )}

      {isOrgUser && (
        <SidebarProvider>
          <div className="flex h-screen w-screen overflow-hidden">
            <div
              className={`transition-all duration-300 ${
                collapsed ? 'w-[88px]' : 'w-[260px]'
              }`}
            >
              <OrgSidebar collapsed={collapsed} setCollapsed={setCollapsed} />
            </div>

            <main className="flex-1 overflow-y-auto transition-all duration-300">
              <UserProfile />
            </main>
          </div>
        </SidebarProvider>
      )}
    </div>
  );
}