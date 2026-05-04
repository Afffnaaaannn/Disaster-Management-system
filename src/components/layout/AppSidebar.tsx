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
    <Sidebar collapsible="icon" className="border-r border-white/[0.07]">
      <SidebarContent>
        {/* Logo / Brand */}
        <div className={`flex items-center gap-2.5 px-3 py-4 border-b border-white/[0.07] ${collapsed ? "justify-center" : ""}`}>
          <div className="relative shrink-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-red-600 to-rose-700 grid place-items-center shadow-lg shadow-red-600/30">
              <ShieldAlert className="h-4 w-4 text-white" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-red-500 shadow shadow-red-500/50">
              <span className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-75" />
            </span>
          </div>
          {!collapsed && (
            <div className="leading-tight min-w-0">
              <div className="text-sm font-bold tracking-tight text-foreground">Alert Center</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground/70">Command v1.0</div>
            </div>
          )}
        </div>

        <SidebarGroup className="pt-2">
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3 mb-1">
            {!collapsed && (role ? ROLE_LABELS[role] : "No role")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={collapsed ? item.title : undefined}>
                    <NavLink
                      href={item.url}
                      end={item.url === "/dashboard"}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-muted-foreground hover:bg-white/[0.06] hover:text-foreground transition-colors duration-150 text-sm"
                      activeClassName="bg-white/[0.08] text-foreground font-medium border-l-2 border-primary pl-[10px]"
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
