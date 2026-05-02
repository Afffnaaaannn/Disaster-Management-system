import { useApp, ROLE_LABELS } from "@/context/AppContext";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavLink } from "@/components/NavLink";
import {
  LayoutDashboard,
  Siren,
  ClipboardList,
  Boxes,
  Wallet,
  Users,
  Map,
  ShieldAlert,
  Bed,
  CheckSquare,
  BarChart3,
} from "lucide-react";

type NavItem = { title: string; url: string; icon: typeof LayoutDashboard };

// Route list — visibility is enforced by canAccess() from AppContext (ROLE_PERMISSIONS).
// The "Finance" and "Users & Audit" entries are only shown to roles that include
// their path in ROLE_PERMISSIONS (finance + admin, and admin-only respectively).
const NAV: NavItem[] = [
  { title: "Command Center", url: "/dashboard",   icon: LayoutDashboard },
  { title: "Incidents",      url: "/incidents",   icon: Siren           },
  { title: "Field Tasks",    url: "/field",       icon: Map             },
  { title: "Hospital Coord.",url: "/hospital",    icon: Bed             },
  { title: "Deployments",    url: "/deployments", icon: CheckSquare     },
  { title: "Resources",      url: "/resources",   icon: Boxes           },
  { title: "Finance",        url: "/finance",     icon: Wallet          },
  { title: "Analytics",      url: "/analytics",   icon: BarChart3       },
  { title: "Approvals",      url: "/approvals",   icon: ClipboardList   },
  { title: "Users & Audit",  url: "/admin",       icon: Users           },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { role, canAccess } = useApp();
  const items = NAV.filter((n) => canAccess(n.url));

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarContent>
        <div className="flex items-center gap-2 px-3 py-4 border-b border-sidebar-border">
          <div className="relative">
            <div className="h-8 w-8 rounded-md gradient-primary grid place-items-center">
              <ShieldAlert className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-critical animate-ping-soft" />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-critical" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-sm font-semibold text-sidebar-accent-foreground">SENTINEL</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Command v1.0</div>
            </div>
          )}
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest">
            {role ? ROLE_LABELS[role] : "No role"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      href={item.url}
                      end={item.url === "/dashboard"}
                      className="hover:bg-sidebar-accent text-sidebar-foreground"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-primary"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
