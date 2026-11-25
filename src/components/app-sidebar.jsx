import { NavLink } from "react-router-dom";

import NavMain from "./nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import { CirclesFourIcon } from "@phosphor-icons/react/dist/csr/CirclesFour";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { PackageIcon } from "@phosphor-icons/react/dist/csr/Package";
import { BookIcon } from "@phosphor-icons/react/dist/csr/Book";
import { LaptopIcon } from "@phosphor-icons/react/dist/csr/Laptop";
import { UserGearIcon } from "@phosphor-icons/react/dist/csr/UserGear";
import { StudentIcon } from "@phosphor-icons/react/dist/csr/Student";
import { HandHeartIcon } from "@phosphor-icons/react/dist/csr/HandHeart";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/csr/ArrowsLeftRight";
import LogoBlue from "../assets/brand/casdventario-blue-logo.svg";
import { usuarioEhMestre } from "@/lib/api";

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/",
      icon: CirclesFourIcon,
    },
    {
      title: "Administradores",
      url: "/usermanagement",
      icon: UserGearIcon,
      apenasMestre: true,
    },
    {
      title: "Alunos",
      url: "/alunos",
      icon: StudentIcon,
    },
    {
      title: "Remessas",
      url: "/remessas",
      icon: PackageIcon,
    },
    {
      title: "Estoque",
      url: "/estoque",
      icon: BookIcon,
    },
    {
      title: "Entregas",
      url: "/entregas",
      icon: HandHeartIcon,
    },
    {
      title: "Notebooks",
      url: "/notebooks",
      icon: LaptopIcon,
    },
    {
      title: "Empréstimos",
      url: "/emprestimos",
      icon: ArrowsLeftRightIcon,
    },
  ],
  navSecondary: [
    {
      title: "Perfil",
      url: "/",
      icon: UserIcon,
    },
  ],
};

export function AppSidebar() {
  // Itens marcados com apenasMestre só aparecem para Administrador Mestre.
  const mestre = usuarioEhMestre();
  const itensMenu = data.navMain.filter((item) => !item.apenasMestre || mestre);

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<NavLink to={"/"} />}
              size="lg"
              className="data-[slot=sidebar-menu-button]:p-0.5! hover:bg-transparent"
            >
              <img src={LogoBlue} alt="Logo CASDventário" className="w-8" />
              <span className="text-lg font-bold text-primary">CASDventário</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={itensMenu} />
      </SidebarContent>
    </Sidebar>
  );
}
